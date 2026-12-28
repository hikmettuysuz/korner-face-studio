// Block non-blob fetches before loading third party code, including SDK metrics.
// A separate CSP also blocks external connections, scripts, frames and images.
const localFetch = window.fetch.bind(window)
window.fetch = (input, init) => {
  const path = input instanceof Request ? input.url : String(input)
  if (!path.startsWith('blob:')) return Promise.reject(new TypeError('Offline only'))
  return localFetch(input, init)
}
const $ = (id) => document.getElementById(id)
async function unpack(name) {
  const bytes = Uint8Array.from(atob(assets[name]), (x) => x.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
function url(data, type) {
  return URL.createObjectURL(new Blob([data], { type }))
}
async function load() {
  const lib = url(await unpack('vision'), 'text/javascript')
  const loader = url(await unpack('loader'), 'text/javascript')
  const binary = url(await unpack('wasm'), 'application/wasm')
  try {
    const { FaceLandmarker } = await import(lib)
    return await FaceLandmarker.createFromOptions(
      { wasmLoaderPath: loader, wasmBinaryPath: binary },
      {
        baseOptions: { modelAssetBuffer: await unpack('model'), delegate: 'CPU' },
        numFaces: 2,
        runningMode: 'IMAGE',
      },
    )
  } finally {
    URL.revokeObjectURL(lib)
    URL.revokeObjectURL(loader)
    URL.revokeObjectURL(binary)
  }
}
function eventOnce(el, name) {
  return new Promise((ok, bad) => {
    const done = (err) => {
      clearTimeout(timer)
      el.removeEventListener(name, success)
      el.removeEventListener('error', failure)
      if (err) bad(Error('Video açılamadı. Telefonundan H.264 MP4 olarak aktar.'))
      else ok()
    }
    const timer = setTimeout(() => done(true), 15000)
    const success = () => done(false),
      failure = () => done(true)
    el.addEventListener(name, success)
    el.addEventListener('error', failure)
  })
}
async function scan(file, mirror) {
  if (!file || !/\.(mov|mp4|m4v|webm)$/i.test(file.name) || !file.size || file.size > 524288000)
    throw Error('En fazla 500 MB MOV, MP4 veya WebM video seç.')
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (String.fromCharCode(...header.slice(4, 8)) !== 'ftyp' && header.slice(0, 4).join() !== '26,69,223,163')
    throw Error('Bu dosya desteklenen bir video değil.')
  const el = document.createElement('video')
  el.muted = true
  el.playsInline = true
  el.preload = 'auto'
  const src = URL.createObjectURL(file)
  let detector
  try {
    const ready = eventOnce(el, 'loadedmetadata')
    el.src = src
    await ready
    const { videoWidth: w, videoHeight: h, duration } = el
    if (
      !(duration >= 12 && duration <= 55 && w > 0 && h > 0 && w * h <= 4096 * 2304 && Math.max(w, h) <= 4096)
    )
      throw Error('12–55 saniye arası, en fazla 4K bir video seç.')
    const canvas = document.createElement('canvas'),
      scale = Math.min(1, 1152 / Math.max(w, h))
    const W = (canvas.width = Math.round(w * scale)),
      H = (canvas.height = Math.round(h * scale))
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (mirror) ctx.setTransform(-1, 0, 0, 1, W, 0)
    const frame = async (t) => {
      const wait = eventOnce(el, 'seeked')
      el.currentTime = t
      await wait
      ctx.drawImage(el, 0, 0, W, H)
    }
    const template = JSON.parse(new TextDecoder().decode(await unpack('template')))
    detector = await load()
    const samples = []
    for (let i = 0; i < 42; i++) {
      progress('Yüz açıları taranıyor', 5 + Math.round(i * 1.7))
      const time = ((i + 0.5) * duration) / 42
      await frame(time)
      const found = detector.detect(canvas).faceLandmarks
      if (found.length > 1) throw Error('Birden fazla yüz göründü. Yalnız olduğun bir video çek.')
      if (found.length === 0) continue
      const obs = found[0].slice(0, 468).map((q) => [(q.x - 0.5) * W, (0.5 - q.y) * H])
      const view = fit(template.landmarks, obs, Math.max(W, H) * 0.89)
      if (view) samples.push({ ...view, time, w: W, h: H })
    }
    if (samples.length < 12) throw Error('Yüz yeterince izlenemedi. Yumuşak ışıkta, yakından ve yavaşça çek.')
    const views = select(samples)
    for (const v of views) {
      await frame(v.time)
      v.data = ctx.getImageData(0, 0, W, H).data
    }
    progress('3B şekil hesaplanıyor', 81)
    await pause()
    const shape = reconstruct(template, views)
    progress('Renkler birleştiriliyor', 93)
    await pause()
    return { shape, views }
  } finally {
    el.removeAttribute('src')
    el.load()
    URL.revokeObjectURL(src)
    detector?.close()
  }
}
function pause() {
  return new Promise((ok) => setTimeout(ok, 35))
}
function progress(text, n) {
  $('status').textContent = text + ' · %' + n
  $('progress').value = n
}
let output, source
function display() {
  const color = $('hair').value
  output = paint(
    source.shape,
    source.views,
    color === 'none' ? null : color.match(/../g).map((s) => parseInt(s, 16)),
  )
  preview(output)
}
$('hair').onchange = display
$('file').onchange = () => {
  const f = $('file').files[0]
  $('chosen').textContent = f ? f.name : 'MOV · MP4 · WebM'
  $('start').disabled = !f
}
$('form').onsubmit = async (e) => {
  e.preventDefault()
  const t = performance.now()
  $('form').hidden = true
  $('working').hidden = false
  $('status').className = ''
  $('progress').hidden = false
  progress('Yerel model açılıyor', 1)
  try {
    source = await scan($('file').files[0], $('mirror').checked)
    display()
    $('ready').hidden = false
    $('working').hidden = true
    $('info').textContent =
      source.views.length + ' açı · ' + ((performance.now() - t) / 1000).toFixed(1) + ' saniye'
  } catch (err) {
    $('status').textContent = err.message
    $('status').className = 'error'
    $('progress').hidden = true
  }
  $('file').value = ''
  $('chosen').textContent = ''
}
$('save').onclick = async () => {
  const bytes = await encode(output)
  download(bytes, 'Korner.kface', 'application/octet-stream')
}
function download(data, name, type) {
  const a = document.createElement('a')
  a.href = url(data, type)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
$('notices').onclick = async () => download(await unpack('notices'), 'LICENSES.txt', 'text/plain')
for (const btn of document.querySelectorAll('.reset')) btn.onclick = () => location.reload()
if (location.protocol !== 'file:' || !window.DecompressionStream || !window.crypto?.subtle) {
  $('form').hidden = true
  $('warning').hidden = false
}
