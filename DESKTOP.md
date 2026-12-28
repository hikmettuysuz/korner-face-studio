# Korner Detay · masaüstü önizlemesi

Tek telefon videosundan ayrıntılı bir 3B baş oluşturur. Çıktı, tarayıcıda çalışan özel bir düzenleyici. Karakterin saçını oyunda seçersin. Kaş, sakal, yüz biçimi ve ışık ayarlarını düzenleyicide deneyebilirsin.

**Deneysel.** Windows x64 ve Apple Silicon Mac için aynı hesaplama yolu kullanılır. Cihazlar arasında birebir benzerlik ya da 10–15 dakika garanti edilmez. Özellikle 4K videolarda ve düşük işlemci gücünde süre uzayabilir. Bu paket imzalı, bağımsız bir yükleyici değildir.

## İlk kurulum

- Python 3.12 (Windows'ta Python başlatıcısı ve Tk ile), FFmpeg ve FFprobe, C derleyicisi (Windows'ta MinGW-w64 GCC, Mac'te cc) gerekir. Bu araçlar komut satırında erişilebilir olmalı.
- ZIP'i kullanıcı klasöründe yazılabilir, eşitlenmeyen bir yere çıkar. Windows'ta **Korner-Detay.cmd**, Mac'te **Korner-Detay.command** ile başlat. Kaynağı kontrol etmeden indirdiğin betikleri çalıştırma.
- İlk açılışta Python paketleri, sabit sürümde face-3d kaynakları, ICT baş modeli ve iki MediaPipe modeli indirilir. Çizim kütüphanesi yerelde bir kez derlenir. Bu aşamada video seçilmez. Kurulum bitince internet bağlantını kesebilirsin. Model hazırlama için birkaç GB boş alan gerekir.
- Sonraki açılışlarda kurulu klasörü kullan. Klasörü taşıdıysan temiz bir kopyada yeniden kur.

## Kullanım

1. Yalnız kendi yetişkin yüzünü kullan. Yumuşak önden ışıkta, ağzın kapalı, başın sabit olsun. Sağ elini bir saniye kaldır. Telefonu 25–30 saniyede bir kulağından öbürüne ve biraz aşağıdan geriye götür.
2. Kaydı bilgisayarına kabloyla al. 12–55 saniye, en fazla 500 MB ve 4K, 12–60 FPS MOV, MP4 veya M4V seç. Kayıtta elinin hangi tarafta göründüğünü belirt. Sakalsızsan 0, kısa sakal için örneğin 2,5 mm gir.
3. Özel bir çıktı klasörü ve kamera çözümünü seç. **120 kare** dengeli seçim için, **144 kare** daha yoğun eşleştirme için kullanılır. İki seçenek de donanıma ve videoya göre 15 dakikayı aşabilir. 144 karede kamera eşleştirmesi 256 satırlık parçalar halinde yapılır. Her iki ayarda da yalnızca önizleme için üretilen kafa saçı seyreltilir. İki seçenek de 4096 × 4096 yüz dokusu ve ayrı sakal katmanı hazırlar. Konsolda aşamaları izle. Pencereyi zorla kapatma. İş bitince **Korner-Detay.html** açılır. Chrome veya Edge, WebGL 2 ve yeterli grafik belleği gerekir.
4. Yüzü önden ve yandan incele. **Korner · Kaydet ve aktar** panelinde **Ayarları kaydet** ile görünümü .klook dosyasına kaydet. Aynı HTML'de yeniden açabilirsin. Bu ayarlar hafif tarayıcı sürümünün ayarlarından farklıdır.
5. Beğendiğinde **Korner için .kface indir** düğmesini kullan. Taslak oyun istemcisinde **Karakter → Yüz → Yüz dosyası seç**. Bu özellik yayımlanmış oyuna dahil değil.

## Gizlilik ve sınırlar

Video ve ara kareler işlem sırasında bilgisayarındaki geçici klasöre yazılır. Normal kapanışta bu klasör temizlenir. Çökme veya zorla kapatma sonrasında sistemin geçici dizininde korner- ile başlayan çalışma dosyaları kalabilir. Orijinal video yerinde kalır. HTML ve .kface yüzünü içerir. Bunları buluta, Git'e, sorun bildirimlerine veya mesajlara ekleme. Düzenleyici, oyun ve tarayıcı ayarları farklı görünebilir. Kayıt mimik içermediği için ifadeler tahminidir. Arka saç ve sakalın altında kalan ten de tahmin edilir. Tek başına yüz kontrolü kimliği veya izni kanıtlamaz.

## Development

Use Python 3.12 and a dedicated environment in an extracted source checkout.

```sh
python -m pip install -r desktop/requirements.txt
python desktop/prepare.py
python test/desktop_test.py
python desktop/studio.py /private/video.mp4 /private/Korner.html --self --beard 2.5
```

Add `--frames 144` for the 144-frame experiment. Add `--mirror` only if the raised right hand is on the right of the saved video. Input and output must be outside Git. Run one reconstruction per process. The build downloads and checks the sources, numeric model and segmentation assets before use. To build from an existing clean checkout and matching cache use `--source DIR --cache DIR` with prepare.py. Never put personal recordings in the runtime cache.

Desktop parity CI creates an invented multi-angle video. Pushes test the 144-frame setting. Manual runs can select 120 frames by clearing the dense checkbox. The Windows and macOS jobs receive the same bytes, compute their own 3D models, open the editor offline, and export KFACE3 in Chromium. A final job compares corresponding front vertices without alignment and a central texture crop. Experimental limits are 1 mm mean distance, 2 mm at the 95th percentile and 10 levels per RGB channel on average. Agreement on a synthetic input cannot establish likeness or performance for real players.

The reconstruction uses [face-3d-skill](https://github.com/f/face-3d-skill/tree/f2d8aeb45880bd6db8da3d07c8a6f8607aa48f6a), [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit), MediaPipe, NumPy, SciPy and OpenCV. The editor includes Three.js and its license. See [upstream third-party notices](https://github.com/f/face-3d-skill/blob/f2d8aeb45880bd6db8da3d07c8a6f8607aa48f6a/THIRD_PARTY.md) and licenses/. External dependencies keep their respective licenses.
