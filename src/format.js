export async function encode({ mesh, texture, skin, high = false, style, hair, line, eyes, iris, beard }) {
  // Version 3 keeps these bytes for earlier readers. The game owns the haircut.
  if (beard !== undefined) {
    style = 0
    hair = [0, 0, 0]
    line = 88
  }
  const modern = style !== undefined,
    head = modern ? 36 : 12
  const rgb = (c) => c?.length === 3 && c.every((x) => Number.isInteger(x) && x >= 0 && x <= 255)
  if (
    mesh.length !== 161 * 128 ||
    texture.length !== 1024 * 768 * 3 * (high ? 4 : 1) ||
    !rgb(skin) ||
    (!modern && high)
  )
    throw Error('Boyut hatası.')
  const layers = beard !== undefined
  if (layers && (!modern || !rgb(beard?.color) ||
      !(beard.mask instanceof Uint8Array) || beard.mask.length !== 512 * 384))
    throw Error('Geçersiz sakal katmanı.')
  const out = new Uint8Array(head + mesh.length * 6 + texture.length + (layers ? 3 + 512 * 384 : 0) + 32)
  out.set([75, 70, 65, 67, 69, layers ? 3 : modern ? 2 : 1, Number(high), style ?? 0, ...skin, 0])
  const bytes = new DataView(out.buffer)
  if (modern) {
    if (
      !Number.isInteger(style) ||
      style < 0 ||
      style > 4 ||
      !rgb(hair) ||
      !rgb(iris) ||
      !Number.isInteger(line) ||
      line < 72 ||
      line > 109 ||
      eyes?.length !== 2
    )
      throw Error('Geçersiz görünüm.')
    out.set([...hair, line, ...iris, 0], 12)
    eyes.forEach((eye, i) => {
      const lo = [i ? 0.52 : 0.37, 0.38, 0.017, 0.006],
        hi = [i ? 0.63 : 0.48, 0.53, 0.05, 0.023]
      if (eye.length !== 4 || !eye.every((v, k) => Number.isFinite(v) && v >= lo[k] && v <= hi[k]))
        throw Error('Geçersiz göz ölçüsü.')
      eye.forEach((x, k) => bytes.setUint16(20 + i * 8 + k * 2, Math.round(x * 10000), true))
    })
  }
  let p = head
  for (const vertex of mesh) {
    if (vertex.length !== 3) throw Error('Boyut hatası.')
    for (const value of vertex) {
      if (!Number.isFinite(value) || Math.abs(value) > 25) throw Error('Geçersiz yüz ölçüsü.')
      bytes.setInt16(p, Math.round(value * 100), true)
      p += 2
    }
  }
  out.set(texture, p)
  if (layers) {
    out.set(beard.color, p + texture.length)
    out.set(beard.mask, p + texture.length + 3)
  }
  const hash = await crypto.subtle.digest('SHA-256', out.subarray(0, -32))
  out.set(new Uint8Array(hash), out.length - 32)
  return out
}
