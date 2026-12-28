"""One-time installation and local file pickers. No video is accepted during setup."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import venv

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "desktop"
RUNTIME = ROOT / "dist/desktop"
ENV = ROOT / "dist/python"
PYTHON = ENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def install():
    if RUNTIME.is_dir() and PYTHON.is_file():
        return
    print("İlk kurulum · Program ve modeller indirilecek. Henüz video seçilmiyor.", flush=True)
    for name in ("ffmpeg", "ffprobe", "gcc" if os.name == "nt" else "cc"):
        if not shutil.which(name):
            raise SystemExit(f"{name} bulunamadı. Masaüstü kurulum notlarını kontrol et.")
    if sys.version_info[:2] != (3, 12):
        raise SystemExit("Bu önizleme için Python 3.12 gerekli.")
    venv.create(ENV, with_pip=True)
    subprocess.run([PYTHON, "-m", "pip", "install", "--only-binary=:all:", "-r", APP/"requirements.txt"], check=True)
    if not RUNTIME.is_dir():
        subprocess.run([PYTHON, "-X", "utf8", APP/"prepare.py"], check=True)


def choose():
    if sys.platform == "darwin":
        # macOS also ships Python builds without Tcl/Tk.
        result = subprocess.run(["osascript", "-e", """
        display dialog "Korner • Ayrıntılı model" & return & return & "Yalnız kendi yetişkin yüzünü kullan. Video bu bilgisayarda işlenir. Çıkan HTML ve .kface dosyaları yüzünü içerir. Bulutla eşitlenmeyen bir klasör kullan." buttons {"Vazgeç", "Kendi videomu seç"} default button 2 cancel button 1
        set movieFile to choose file of type {"public.movie"}
        set outDir to choose folder with prompt "Özel modelinin kaydedileceği klasörü seç"
        set side to button returned of (display dialog "Kayıtta sağ elin ekranın hangi tarafında?" buttons {"Vazgeç", "Solda", "Sağda"} cancel button 1)
        set beard to text returned of (display dialog "Sakal uzunluğu (0–10 mm)" default answer "0")
        set density to button returned of (display dialog "Kamera çözümü" & return & "120 kare · yaklaşık 10–15 dakika" & return & "144 kare · daha uzun sürer, sonuç videoya göre değişir" buttons {"Vazgeç", "144", "120"} default button 3 cancel button 1)
        return (POSIX path of movieFile) & linefeed & (POSIX path of outDir) & linefeed & side & linefeed & beard & linefeed & density
        """], capture_output=True, text=True)
        if result.returncode:
            return
        path, dest, side, beard, density = result.stdout.splitlines()
        return Path(path), Path(dest), side == "Sağda", float(beard.replace(",", ".")), density == "144"
    import tkinter as tk
    from tkinter import filedialog, messagebox, simpledialog
    root = tk.Tk()
    root.withdraw()
    try:
        if not messagebox.askokcancel("Korner • Ayrıntılı model",
            "Yetişkinim ve kendi videomu kullanıyorum.\n\n"
            "Video bu cihazda işlenir. HTML ve .kface dosyaları yüzünü içerir. "
            "Bulutla eşitlenmeyen bir klasör seç."):
            return
        path = filedialog.askopenfilename(title="Yüz videosunu seç", filetypes=[("Video", "*.mov *.mp4 *.m4v")])
        if not path:
            return
        dest = filedialog.askdirectory(title="Özel modelini nereye kaydedelim?")
        if not dest:
            return
        side = messagebox.askyesnocancel("Ayna yönü", "Kayıtta sağ elin ekranın sağında mı?")
        if side is None:
            return
        beard = simpledialog.askfloat("Sakal", "Uzunluk (0–10 mm)", minvalue=0, maxvalue=10, initialvalue=0)
        if beard is not None:
            dense = messagebox.askyesnocancel("Kamera çözümü",
                "144 kareyle yoğun eşleştirme yapılsın mı?\n"
                "Evet · daha uzun sürer, sonuç videoya göre değişir.\nHayır · 120 kare, yaklaşık 10–15 dakika.",
                default=messagebox.NO)
            if dense is not None:
                return Path(path), Path(dest), side, beard, dense
    finally:
        root.destroy()


def start():
    install()
    data = choose()
    if not data:
        return
    video, folder, mirror, beard, dense = data
    output = folder / "Korner-Detay.html"
    n = 1
    while output.exists():
        n += 1
        output = folder / f"Korner-Detay-{n}.html"
    print("Ayrıntılı model hazırlanıyor ·", 144 if dense else 120, "kare", flush=True)
    cmd = [PYTHON, "-X", "utf8", "-B", APP/"studio.py", video, output, "--beard", str(beard), "--self"]
    cmd.extend(["--frames", "144" if dense else "120"])
    if mirror:
        cmd.append("--mirror")
    if subprocess.run(cmd).returncode:
        raise SystemExit("Model oluşturulamadı. Önceki dosyalar korundu.")
    print("Özel klasörde hazır ·", output.name)
    if sys.platform == "darwin":
        subprocess.run(["open", output], check=True)
    elif os.name == "nt":
        os.startfile(output)


if __name__ == "__main__":
    os.umask(0o077)
    os.chdir(ROOT)
    start()
