import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fit, project, select, reconstruct, cols, rows, width, height } from '../src/fit.js'
import { encode } from '../src/format.js'

const neutral = JSON.parse(readFileSync('src/template.json', 'utf8'))
function view(yaw, points = neutral.landmarks) {
  const cam = project([yaw, -0.04, 0.02, 0, -1, 35, 1024])
  return { ...fit(neutral.landmarks, points.map(cam), 1024), w: 720, h: 1152 }
}
test('Reject a single view, duplicates and one-sided scans', () => {
  const front = view(0)
  assert.throws(() => select([front]))
  assert.throws(() => select([front, front, front]))
  assert.throws(() => select([front, view(0.54), view(0.7)]))
})
test('Recover camera yaw from projected neutral landmarks', () => {
  for (const angle of [0, 0.38, -0.55, 0.8, -1]) assert(Math.abs(view(angle).p[0] - angle) < 0.01)
})
test('Three synthetic shapes produce different geometry, closed seams and fixed texture dimensions', async () => {
  const hashes = new Set()
  for (const s of [0.95, 1, 1.05]) {
    const lm = neutral.landmarks.map(([x, y, z]) => [x * s, y, z])
    const selected = select([-0.8, -0.4, 0, 0.4, 0.8].map((a) => view(a, lm)))
    const { mesh } = reconstruct(neutral, selected)
    assert.equal(mesh.length, rows * cols)
    for (let i = 0; i < rows; i++) assert.deepEqual(mesh[i * cols], mesh[i * cols + cols - 1])
    const bytes = await encode({ mesh, texture: new Uint8Array(width * height * 3), skin: [96, 86, 74] })
    assert.equal(bytes.length, 2482988)
    const hash = createHash('sha256').update(bytes.subarray(0, -32)).digest()
    assert(hash.equals(bytes.subarray(-32)))
    hashes.add(hash.toString('hex'))
  }
  assert.equal(hashes.size, 3)
})
test('Do not serialize non-finite geometry', async () => {
  const mesh = neutral.points.slice()
  mesh[2] = [0, NaN, 0]
  await assert.rejects(encode({ mesh, texture: new Uint8Array(width * height * 3), skin: [100, 100, 100] }))
})

test('KFACE 2 validates both sizes, metadata and compact eye coordinates', async () => {
  const appearance = {
    mesh: neutral.points,
    skin: [110, 78, 56],
    style: 3,
    hair: [53, 43, 41],
    line: 91,
    iris: [39, 25, 20],
    eyes: [
      [0.42, 0.45, 0.031, 0.011],
      [0.58, 0.45, 0.031, 0.011],
    ],
  }
  for (const high of [false, true]) {
    const face = { ...appearance, high, texture: new Uint8Array(width * height * 3 * (high ? 4 : 1)) }
    const out = await encode(face)
    assert.equal(out.length, high ? 9560900 : 2483012)
    assert.deepEqual([...out.slice(5, 8)], [2, +high, 3])
    assert.equal(new DataView(out.buffer).getUint16(28, true), 5800)
    assert(createHash('sha256').update(out.subarray(0, -32)).digest().equals(out.subarray(-32)))
    const beard = { color: [35, 29, 21], mask: new Uint8Array(512 * 384).fill(84) }
    const layered = await encode({ ...face, beard })
    assert.equal(layered[5], 3)
    assert.equal(layered[7], 0)
    assert.deepEqual([...layered.slice(12, 16)], [0, 0, 0, 88])
    const alternate = await encode({ ...face, beard, style: 1, line: 95, hair: [250, 1, 90] })
    assert.deepEqual(layered, alternate)
    assert.equal(layered.length, out.length + 196611)
    assert.equal(layered.at(-33), 84)
    assert.deepEqual([...layered.slice(out.length - 32, out.length - 29)], beard.color)
    assert(createHash('sha256').update(layered.subarray(0, -32)).digest().equals(layered.subarray(-32)))
    await assert.rejects(encode({ ...face, beard: { ...beard, mask: new Uint8Array(1) } }))
    await assert.rejects(encode({ ...face, beard: { ...beard, color: [0, -1, 1] } }))
    for (const bad of [{ style: 5 }, { line: 0 }, { eyes: [] }, { high: !high }, { iris: [2, 3, 259] }])
      await assert.rejects(encode({ ...face, ...bad }))
  }
})
test('Both identity fits preserve the crown, front, seam and finite geometry', async () => {
  const { identity } = await import('../src/fit.js')
  const basis = readFileSync('src/identity.dat')
  const hashes = new Set()
  for (const high of [false, true]) {
    const lm = neutral.landmarks.map(([x, y, z]) => [x * 1.03, y * 0.97, z + 0.17 * Math.sin(y)])
    const views = select(
      Array.from({ length: 17 }, (_, i) => view((i - 8) * 0.14, lm)),
      high,
    )
    assert(views.length >= (high ? 15 : 7))
    let passes = 0
    const { mesh } = await identity(neutral, views, basis, high, () => passes++)
    assert.equal(passes, high ? 5 : 2)
    hashes.add(createHash('sha256').update(JSON.stringify(mesh)).digest('hex'))
    mesh.forEach(([x, y, z], i) => {
      assert([x, y, z].every(Number.isFinite))
      if (i < cols) assert.deepEqual(mesh[i], mesh[0])
      if (i % cols === 0) assert.deepEqual(mesh[i], mesh[i + cols - 1])
      if (i >= cols && Math.abs(x) < 6 && z > 6 && y > -4 && y < 10) assert(y < mesh[i - cols][1])
    })
  }
  assert.equal(hashes.size, 2)
})
