# Korner Face Studio

**[Deneysel sürümü indir · ZIP](https://github.com/hikmettuysuz/korner-face-studio/raw/refs/heads/codex/offline-studio/download/Korner-Face-Studio.zip)**

Telefonla çektiğin tek bir videodan, kendi bilgisayarında döndürülebilir bir 3B baş oluştur. Videoyu bir siteye yüklemen gerekmez. Uygulama indirildikten sonra çevrimdışı çalışır. Taslak Korner istemcisiyle uyumludur. Yayımlanmış oyunda içe aktarma henüz yok.

## Kullanım

1. ZIP dosyasını çıkar. İçindeki **Korner-Face-Studio.html** dosyasını güncel Chrome veya Edge ile aç. İnternet bağlantısını keserek de kullanabilirsin. Python kurulumu ve hesap gerekmez.
2. Telefonunda tek başına, filtresiz ve önden aydınlatmayla 25–30 saniyelik bir video çek. Sağ elini bir saniye kaldır. Başını sabit tutup telefonu bir kulağından öbürüne, sonra biraz aşağıdan geriye götür.
3. Özel görüntüleri buluta göndermek istemiyorsan çekimden önce telefondaki otomatik yedekleme ayarlarını kontrol et. Dosyayı kabloyla bilgisayara, eşitlenmeyen bir klasöre aktar.
4. **Video seç** ile yerel dosyayı aç. Oynatılan videoda sağ elin ekranın sağındaysa çevirme kutusunu işaretle. Yalnız kendi yetişkin yüzünle kullan.
5. Modeli döndür, saç tonunu seç, sonucu beğenirsen **Onayla ve .kface kaydet** düğmesine bas. Bu dosya yüzünü tanınabilir şekilde içerir. Paylaşma.
6. Destekleyen Korner sürümünde **Karakter → Yüz → Yüz dosyası seç**. Görünüm yalnız o cihazda, o oturumda kullanılır. **Yerel yüzü kaldır** ile geri dön. İndirilen dosya otomatik silinmez.

ZIP SHA-256 `9045dac288346832be152bf9584abdbc95e6f2c55e65c587a94819e670705976`

## Uyumluluk ve sınırlar

- Windows ve macOS için tek tarayıcı uygulaması. macOS Apple Silicon üzerinde Chrome'da test edildi. Windows ve Edge doğrulaması bekliyor. WebGL 2, WebAssembly ve yerel video kod çözücüsü gerekli. Safari ve telefon tarayıcısı test edilmedi.
- H.264 MP4 önerilir. MOV, M4V, WebM ve HEVC desteği tarayıcıya bağlı. 12–55 saniye, en fazla 500 MiB ve 4096 × 2304 piksel veya dikey eşdeğeri.
- 42 kare örneklenir. Birden çok yüz görülürse, yeterli ön ve yan açı bulunamazsa veya kamera çözümü tutmazsa işlem durur. Örnekler kayıt boyunca kimliği, yaşı, izni ya da canlılığı kanıtlamaz.
- Başın arka tarafı genel bir şablondur. Saç yaklaşık bir renk bölgesidir. Bakış ve ifade sabittir. Kaş, sakal, burun profili, ışık ve boyun geçişlerinde bozulma olabilir.
- Üç yapay videoda önizleme 2,0–3,8 saniye sürdü (M4 Pro, Chrome, 15–30 sn kayıtlar). Çekim, bilgisayara kopyalama, kaydetme ve oyun bu sürelere dahil değil. Gerçek kişi benzerliği ve uçtan uca süre doğrulanmadı.

## Build and contribute

This is a portable browser application. No server, extension, account, Apple Vision, Object Capture or WSL is required. The player runs the downloaded HTML from disk. For development, use Node 22+ and npm in a separate clean checkout.

```sh
npm ci --ignore-scripts
npm test
npm run build
```

Open `dist/Korner-Face-Studio.html` locally. The build downloads a pinned Google model and checks SHA-256. Set `FACE_MODEL` to an existing matching file to build without that request. No model downloads at runtime. The npm private flag prevents accidental package publication. Source is public.

With Chrome installed, run `node tools/smoke.mjs synthetic.mp4 output-directory` with a synthetic multi-angle video and an existing empty directory outside Git. Set `BROWSER=msedge` to use Edge. The test runs offline, rejects a bad file, exercises preview, save and reset, and checks for outgoing HTTP requests. It writes local screenshots and a synthetic face file. Use only artificial data.

Issues and pull requests welcome. Include OS, browser version, codec and reproduction steps. Never attach personal video, stills, face files, real screenshots or private paths. Read [SECURITY.md](SECURITY.md) and [FORMAT.md](FORMAT.md).

## Method and credits

The neutral surface and 468 landmark bindings are generated with [f/face-3d-skill](https://github.com/f/face-3d-skill/tree/f2d8aeb45880bd6db8da3d07c8a6f8607aa48f6a) and [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit). To regenerate, run `python tools/template.py /path/to/face-3d-skill` in the upstream setup environment with its neutral data cache. No individual project is used. See [MIT credits](licenses/).

The browser uses [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js) and its unmodified float16 v1 model. The distribution includes the SDK's Apache 2.0 license and third-party notices. A local camera fit, regularized multi-view triangulation and texture projection replace the full desktop reconstruction pipeline. This faster experimental algorithm does not reproduce the original pipeline's quality or hair simulation.

Studio source is MIT. Third-party components retain their own licenses.
