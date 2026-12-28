import { readFileSync as file, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const root = 'node_modules/@mediapipe/tasks-vision/'
const model = process.env.FACE_MODEL
  ? file(process.env.FACE_MODEL)
  : new Uint8Array(
      await (
        await fetch(
          'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
        )
      ).arrayBuffer(),
    )
const hash = (x) => createHash('sha256').update(x).digest('hex')
if (hash(model) !== '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff')
  throw Error('Unexpected face model')
const segment = process.env.FACE_SEGMENT
  ? file(process.env.FACE_SEGMENT)
  : new Uint8Array(
      await (
        await fetch(
          'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite',
        )
      ).arrayBuffer(),
    )
if (hash(segment) !== 'c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0')
  throw Error('Unexpected hair model')
const data = {
  segment,
  identity: file('src/identity.dat'),
  model,
  vision: file(root + 'vision_bundle.mjs'),
  loader: file(root + 'wasm/vision_wasm_internal.js'),
  wasm: file(root + 'wasm/vision_wasm_internal.wasm'),
  template: file('src/template.json'),
  notices:
    ['LICENSE', 'NOTICE'].map((n) => file(root + n)).join('\n') +
    '\n' +
    ['LICENSE', 'licenses/ICT-FaceKit.txt', 'licenses/face-3d-skill.txt'].map((n) => file(n)).join('\n'),
}
const assets = Object.fromEntries(
  Object.entries(data).map(([k, v]) => [k, gzipSync(v, { level: 9 }).toString('base64')]),
)
const js = ['fit', 'features', 'format', 'view', 'app']
  .map((n) => file('src/' + n + '.js', 'utf8').replace(/^export /gm, ''))
  .join('\n')
const page = file('src/index.html', 'utf8')
  .replace('/*STYLE*/', () => file('src/style.css', 'utf8'))
  .replace('/*APP*/', () => 'const assets=' + JSON.stringify(assets) + ';\n' + js)
mkdirSync('dist', { recursive: true })
writeFileSync('dist/Korner-Face-Studio.html', page)
console.log(hash(page), Buffer.byteLength(page))
