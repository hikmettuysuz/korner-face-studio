export async function encode({ mesh, texture, skin }) {
  if (mesh.length !== 161 * 128 || texture.length !== 1024 * 768 * 3) throw Error('Boyut hatası.')
  const out = new Uint8Array(12 + mesh.length * 6 + texture.length + 32)
  out.set([75, 70, 65, 67, 69, 1, 0, 0, ...skin, 0])
  const bytes = new DataView(out.buffer)
  let p = 12
  for (const vertex of mesh)
    for (const value of vertex) {
      if (!Number.isFinite(value) || Math.abs(value) > 25) throw Error('Geçersiz yüz ölçüsü.')
      bytes.setInt16(p, Math.round(value * 100), true)
      p += 2
    }
  out.set(texture, p)
  const hash = await crypto.subtle.digest('SHA-256', out.subarray(0, -32))
  out.set(new Uint8Array(hash), out.length - 32)
  return out
}
