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
async function load(hair = false) {
  const lib = url(await unpack('vision'), 'text/javascript')
  const loader = url(await unpack('loader'), 'text/javascript')
  const binary = url(await unpack('wasm'), 'application/wasm')
  try {
    const { FaceLandmarker, ImageSegmenter } = await import(lib)
    if (hair)
      return await ImageSegmenter.createFromOptions(
        { wasmLoaderPath: loader, wasmBinaryPath: binary },
        {
          baseOptions: { modelAssetBuffer: await unpack('segment'), delegate: 'CPU' },
          runningMode: 'IMAGE',
          outputCategoryMask: true,
          outputConfidenceMasks: false,
        },
      )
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
async function scan(file, mirror, high) {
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
  let detector, segmenter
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
      scale = Math.min(1, (high ? 1920 : 1280) / Math.max(w, h))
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
    const samples = [],
      count = high ? 144 : 60
    const stride = count / 12
    const order = Array.from({ length: count }, (_, i) => (i % 12) * stride + Math.floor(i / 12))
    for (let i = 0; i < count; i++) {
      if (i === 12 && samples.length < 3)
        throw Error('Yüz yeterince görünmüyor. Daha yakından ve önden ışıkla çek.')
      progress('Yüz açıları taranıyor', 5 + Math.round((i * 55) / count))
      const time = ((order[i] + 0.5) * duration) / count
      await frame(time)
      const found = detector.detect(canvas).faceLandmarks
      if (found.length > 1) throw Error('Birden fazla yüz göründü. Yalnız olduğun bir video çek.')
      if (found.length === 0) continue
      const obs = found[0].map((q) => [(q.x - 0.5) * W, (0.5 - q.y) * H])
      const view = fit(template.landmarks, obs, Math.max(W, H) * 0.89)
      if (view) {
        const span = Math.max(1, Math.abs(obs[33][0] - obs[263][0]))
        const open = (obs[159][1] - obs[145][1] + obs[386][1] - obs[374][1]) / (2 * span)
        const penalty = clamp((0.078 - open) * 2, 0, 0.2)
        samples.push({ ...view, time, w: W, h: H, penalty })
      }
    }
    if (samples.length < 12) throw Error('Yüz yeterince izlenemedi. Yumuşak ışıkta, yakından ve yavaşça çek.')
    const views = select(samples, high)
    detector.close()
    detector = null
    progress('Saç çizgisi ve rengi ölçülüyor', 61)
    segmenter = await load(true)
    for (const v of views) {
      await frame(v.time)
      v.data = ctx.getImageData(0, 0, W, H).data
      // Profile views also contribute to the temples in the exported texture.
      const result = segmenter.segment(canvas)
      try {
        const mask = result.categoryMask
        if (mask.width !== W || mask.height !== H) throw Error('Saç ölçüsü okunamadı.')
        v.mask = mask.getAsUint8Array().slice()
      } finally {
        result.close()
      }
    }
    const shape = await identity(template, views, await unpack('identity'), high, async (ratio) => {
      progress('Yüz biçimi ve kamera açıları düzeltiliyor', 70 + Math.round(ratio * 15))
      await pause()
    })
    progress('Açılar birleştiriliyor', 87)
    await pause()
    const base = paint(shape, views, high)
    progress('Kaş, sakal ve gözler hazırlanıyor', 96)
    await pause()
    return { base, details: features(base, views, shape), count: views.length }
  } finally {
    el.removeAttribute('src')
    el.load()
    URL.revokeObjectURL(src)
    detector?.close()
    segmenter?.close()
  }
}
function pause() {
  return new Promise((ok) => setTimeout(ok, 35))
}
function progress(text, n) {
  $('status').textContent = text + ' · %' + n
  $('progress').value = n
}
let source
function appearance(layered) {
  const rgb = (id) => $(id)
    .value.slice(1)
    .match(/../g)
    .map((s) => parseInt(s, 16))
  return groom(source.base, source.details, +$('style').value, rgb('hair'), [
    +$('brow').value / 100,
    +$('beard').value / 100,
  ], rgb('beardColor'), layered)
}
function display() {
  preview(appearance(false))
}
const controls = ['style', 'hair', 'brow', 'beard', 'beardColor']
for (const id of controls) $(id).onchange = display
$('preset').onclick = () => {
  const values = Object.fromEntries(controls.map((k) => [k, $(k).value]))
  download(JSON.stringify({ format: 'KLOOK-LITE1', ...values }), 'Korner-Lite.klook', 'application/json')
}
$('open').onclick = () => $('settings').click()
$('settings').onchange = async (e) => {
  const f = e.target.files[0]
  e.target.value = ''
  if (!f) return
  try {
    if (f.size > 2048) throw Error()
    const o = JSON.parse(await f.text())
    const color = (s) => /^#[0-9a-f]{6}$/.test(s)
    const level = (s) => /^[0-9]{1,3}$/.test(s) && Number(s) <= 170
    if (o?.format !== 'KLOOK-LITE1' || !controls.every((k) => typeof o[k] === 'string') ||
        !/^[0-4]$/.test(o.style) || !color(o.hair) || !color(o.beardColor) || !level(o.brow) || !level(o.beard))
      throw Error()
    for (const k of controls) $(k).value = o[k]
    display()
    $('feedback').textContent = 'Ayarlar açıldı.'
  } catch {
    $('feedback').textContent = 'Geçersiz ayar dosyası. Korner Lite ayarlarını seç.'
  }
}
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
    const high = $('high').checked
    source = await scan($('file').files[0], $('mirror').checked, high)
    $('style').value = source.details.style
    $('beardColor').value = '#' + source.details.accents[1].color.map((c) => c.toString(16).padStart(2, '0')).join('')
    $('hair').value = '#' + source.details.hair.map((c) => c.toString(16).padStart(2, '0')).join('')
    display()
    $('ready').hidden = false
    $('working').hidden = true
    $('info').textContent =
      (high ? 'Yüksek kalite' : 'Standart') +
      ' · ' +
      source.count +
      ' açı · ' +
      ((performance.now() - t) / 1000).toFixed(1) +
      ' saniye'
  } catch (err) {
    $('status').textContent = err.message
    $('status').className = 'error'
    $('progress').hidden = true
  }
  $('file').value = ''
  $('chosen').textContent = ''
}
$('save').onclick = async () => {
  const bytes = await encode(appearance(true))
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
