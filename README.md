# Korner Face Studio

| Seçenek | Ne yapar? | Kurulum |
| --- | --- | --- |
| [Ayrıntılı masaüstü önizlemesini indir](https://github.com/hikmettuysuz/korner-face-studio/raw/refs/heads/codex/offline-studio/download/Korner-Detay.zip) | Çok açılı kamera çözümü, 3B yüz, 4K yüz dokusu ve düzenlenebilir yerel model | Önce [gereksinimleri ve adımları](DESKTOP.md) oku. İlk kurulum internet ister. |
| [Hafif tarayıcı uygulamasını indir](https://github.com/hikmettuysuz/korner-face-studio/raw/refs/heads/codex/offline-studio/download/Korner-Face-Studio.zip) | Daha kısa sürede yaklaşık bir yüz ve forma önizlemesi | Chrome veya Edge ile açılır. |

İki seçenek de tek bir yerel video kullanır ve aynı Korner dosya biçimine aktarır. **Tarayıcıdaki yüksek kalite** ve **ayrıntılı masaüstü** ayrı yöntemlerdir. Masaüstü sürümünde hesaplama bilgisayarında yapılır. Windows ve macOS karşılaştırmasını [yapay videoyla kontrol ediyoruz](https://github.com/hikmettuysuz/korner-face-studio/actions/workflows/desktop.yml). Gerçek kişi benzerliği garanti edilmez.

## Hafif tarayıcı uygulaması

**[Deneysel sürümü indir · ZIP](https://github.com/hikmettuysuz/korner-face-studio/raw/refs/heads/codex/offline-studio/download/Korner-Face-Studio.zip)**

Telefonla çektiğin tek bir videodan, kendi bilgisayarında döndürülebilir bir 3B baş oluştur. Videoyu bir siteye yüklemen gerekmez. Uygulama indirildikten sonra çevrimdışı çalışır. Taslak Korner istemcisiyle uyumludur. Yayımlanmış oyunda içe aktarma henüz yok.

### Kullanım

1. ZIP dosyasını çıkar. İçindeki **Korner-Face-Studio.html** dosyasını güncel Chrome veya Edge ile aç. İnternet bağlantısını keserek de kullanabilirsin. Python kurulumu ve hesap gerekmez.
2. Telefonunda tek başına, filtresiz ve önden aydınlatmayla 25–30 saniyelik bir video çek. Sağ elini bir saniye kaldır. Başını sabit tutup telefonu bir kulağından öbürüne, sonra biraz aşağıdan geriye götür.
3. Özel görüntüleri buluta göndermek istemiyorsan çekimden önce telefondaki otomatik yedekleme ayarlarını kontrol et. Dosyayı kabloyla bilgisayara, eşitlenmeyen bir klasöre aktar.
4. **Video seç** ile yerel dosyayı aç. Oynatılan videoda sağ elin ekranın sağındaysa çevirme kutusunu işaretle. Yalnız kendi yetişkin yüzünle kullan.
5. **Standart** veya **Yüksek kalite** seç. Formayla önizlemeyi döndür, saç modelini, saç ve sakal renklerini, kaş ve sakal vurgusunu kontrol et. **Ayarları kaydet** ile bu seçimleri sakla. Başka bir önizlemede **Ayarları aç** ile tekrar kullan. Bu küçük dosya yüz veya video içermez. Sonucu beğenirsen **Onayla ve .kface kaydet** düğmesine bas. Bu dosya yüzünü tanınabilir şekilde içerir. Paylaşma.
6. Destekleyen Korner sürümünde **Karakter → Yüz → Yüz dosyası seç**. Görünüm yalnız o cihazda, o oturumda kullanılır. Oyunda her zaman karakterinin saçı ve rengi kullanılır. Bunları **Karakter → Saç** bölümünde değiştir. **Oyun sakalını kullan** ile dosyadaki sakaldan oyun sakalına geçebilirsin. **Yerel yüzü kaldır** ile geri dön. İndirilen dosya otomatik silinmez.

ZIP SHA-256 `263a2e406d6134dd2a705708c510830182a041f2f12e63942d3c0cabc88eadb4`

### Kalite seçimi

| Mod | Hedef süre | Kare | Açı üst sınırı | Biçim bileşeni | Uyum turu | Doku | Dosya |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| Standart | 3–5 dk | 60 | 9 | 24 | 2 | 1024 × 768 | 2.679.623 bayt |
| Yüksek kalite | 10–15 dk | 144 | 19 | 100 | 5 | 2048 × 1536 | 9.757.511 bayt |

Bu süreler cihaz garantisi değildir. Hazır olduğunda beklemeden sonucu gösterir. İki seçenek de aynı 3B ağ düzenini kullanır. Yüksek kalite ayrıca kamera odak uzaklığını farklı açılardan sınar. Daha ayrıntılı dokunun benzerliği artıracağı garanti edilemez.

### Uyumluluk ve sınırlar

- Windows ve macOS için tek tarayıcı uygulaması. macOS Apple Silicon üzerinde Chrome'da test edildi. Windows’ta gerçek videoyla baştan sona kullanım ve Edge doğrulaması bekliyor. WebGL 2, WebAssembly ve yerel video kod çözücüsü gerekli. Safari ve telefon tarayıcısı test edilmedi.
- H.264 MP4 önerilir. MOV, M4V, WebM ve HEVC desteği tarayıcıya bağlı. 12–55 saniye, en fazla 500 MiB ve 4096 × 2304 piksel veya dikey eşdeğeri.
- Seçilen moda bağlı olarak 60 veya 144 kare örneklenir. Birden çok yüz görülürse, yeterli ön ve yan açı bulunamazsa veya kamera çözümü tutmazsa işlem durur. Örnekler kayıt boyunca kimliği, yaşı, izni ya da canlılığı kanıtlamaz.
- Başın arka tarafı genel bir şablondur. Saç çizgisi ve rengi birkaç açıdan tahmin edilir. Saçsız veya dört hazır kesimden birini seçebilirsin. Bu saç ve renk seçimi yalnızca önizleme ve ayar dosyasına aittir. Yeni .kface dosyasına aktarılmaz. Eski dosyaların ten dokusunda saç izi kalmış olabilir. Göz hareketi doku üzerinde küçük bir görsel efekttir. Mimik kaydı yoktur. Sakal maskesi koyu alanlardan tahmin edilir. Özellikle yoğun sakalın altında ten rengi ve gölge hataları kalabilir. Kaş, sakal, burun profili, ışık ve boyun geçişlerinde bozulma olabilir.
- Üç yapay videoda önizleme standartta 5,6–7,8 saniye, yüksek kalitede 10,5–17,0 saniye sürdü (M4 Pro, Chrome, 15–30 sn kayıtlar). Çekim, bilgisayara kopyalama, kaydetme ve oyun bu sürelere dahil değil. Bir standart denemede uygulama kısa saçı algılayamadı. Böyle bir durumda listeden elle seç. Gerçek kişi benzerliği ve uçtan uca süre doğrulanmadı.

## Build and contribute

This is a portable browser application. No server, extension, account, Apple Vision, Object Capture or WSL is required. The player runs the downloaded HTML from disk. For development, use Node 22+ and npm in a separate clean checkout.

```sh
npm ci --ignore-scripts
npm test
npm run build
```

Open `dist/Korner-Face-Studio.html` locally. The build downloads two pinned Google models and checks their SHA-256 hashes. Set `FACE_MODEL` and `FACE_SEGMENT` to matching local files for an offline build. No model downloads at runtime. The npm private flag prevents accidental package publication. Source is public.

With Chrome installed, run `node tools/smoke.mjs synthetic.mp4 output-directory high` (or `standard`) with a synthetic multi-angle video and an existing empty directory outside Git. Set `BROWSER=msedge` to use Edge. The test runs offline, rejects a bad file, exercises preview, save and reset, and checks for outgoing HTTP requests. It writes local screenshots and a synthetic face file. Use only artificial data.

Issues and pull requests welcome. Include OS, browser version, codec and reproduction steps. Never attach personal video, stills, face files, real screenshots or private paths. Read [SECURITY.md](SECURITY.md) and [FORMAT.md](FORMAT.md).

## Method and credits

The neutral surface, 100 quantized identity modes and 468 landmark bindings are generated with [f/face-3d-skill](https://github.com/f/face-3d-skill/tree/f2d8aeb45880bd6db8da3d07c8a6f8607aa48f6a) and [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit). To regenerate, run `python tools/template.py /path/to/face-3d-skill` in the upstream setup environment with its neutral data cache. No individual project is used. See [MIT credits](licenses/).

The browser uses [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js) with its float16 v1 model and the multiclass selfie image segmenter with its float32 v1 model. The distribution includes the SDK's Apache 2.0 license and third-party notices. A local camera fit, regularized multi-view triangulation and texture projection replace the full desktop reconstruction pipeline. This faster experimental algorithm does not reproduce the original pipeline's quality or hair simulation.

Studio source is MIT. Third-party components retain their own licenses.
