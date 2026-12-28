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
