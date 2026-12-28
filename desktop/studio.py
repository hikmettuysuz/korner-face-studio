"""Offline desktop entry point. The installer runs separately, before video selection."""
import argparse
import contextlib
import os
from pathlib import Path
import shutil
import sys
import tempfile
import time

from engine import activate, process

RUNTIME = Path(__file__).resolve().parents[1] / "dist/desktop"


def local(path):
    if str(path).startswith(("//", "\\\\")):
        raise ValueError("Yerel bir klasör seç.")
    path = path.resolve()
    if any((parent / ".git").exists() for parent in path.parents):
        raise ValueError("Git dışında, özel bir klasör seç.")
    return path


STAGES = {
    "add": "Video okunuyor",
    "check": "Kayıt ve açılar kontrol ediliyor",
    "frames": "Net kareler seçiliyor",
    "cameras": "Kamera konumları bulunuyor",
    "head": "Yüz şekli çıkarılıyor",
    "skin": "Ten ayrıntıları birleştiriliyor",
    "eyes": "Gözler hazırlanıyor",
    "hair": "Kaşlar, sakal ve önizleme saçı hazırlanıyor",
    "moods": "İfade ayarları ekleniyor",
    "pack": "Özel 3B düzenleyici kaydediliyor",
}


def run(video, output, mirror, beard, report=print, *, frames=120):
    started = time.monotonic()
    video, output = local(video), local(output)
    if not video.is_file() or video.suffix.lower() not in {".mp4", ".mov", ".m4v"}:
        raise ValueError("Telefonundan bir MOV, MP4 veya M4V seç.")
    if not 0 < video.stat().st_size <= 500 * 1024**2:
        raise ValueError("En fazla 500 MB video seç.")
    with video.open("rb") as f:
        if f.read(12)[4:8] != b"ftyp":
            raise ValueError("Video başlığı geçersiz.")
    if frames not in (96, 120, 144):
        raise ValueError("Kare sayısı geçersiz.")
    if not 0 <= beard <= 10:
        raise ValueError("Sakal için 0–10 mm arası bir değer seç.")
    if not output.parent.is_dir() or output.suffix.lower() != ".html" or output.exists():
        raise ValueError("Çıktı için kullanılmamış bir .html adı seç.")
    if not all(shutil.which(x) for x in ("ffmpeg", "ffprobe")) or not (RUNTIME / "ict.npz").exists():
        raise ValueError("Önce masaüstü kurulumunu tamamla.")
    os.environ["FACE3D_CACHE"] = str(RUNTIME)
    activate(RUNTIME / "vendor", frames)

    def progress(line):
        key, _, elapsed = line.partition(" ")
        if key in STAGES:
            index = list(STAGES).index(key) + 1
            if not elapsed:
                report(f"{index}/{len(STAGES)} · {STAGES[key]}")
            else:
                report(f"  {elapsed}")
        else:
            report(line)

    # Keep raw data out of both the installation and the persistent editor.
    with tempfile.TemporaryDirectory(prefix="korner-") as tmp:
        with open(os.devnull, "w") as quiet, contextlib.redirect_stdout(quiet), contextlib.redirect_stderr(quiet):
            result = process(Path(tmp), video, mirror, beard, progress, frames=frames)
        with output.open("x", encoding="utf-8", newline="\n") as dest:
            dest.write(result)
    report(f"Hazır · {time.monotonic()-started:.1f} s")


def main():
    os.umask(0o077)
    for name in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "VECLIB_MAXIMUM_THREADS"):
        os.environ[name] = "1"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--mirror", action="store_true")
    parser.add_argument("--beard", type=float, default=0)
    parser.add_argument("--frames", type=int, choices=(96, 120, 144), default=120)
    parser.add_argument("--self", action="store_true", required=True, help="Yalnız kendi yetişkin yüzüm")
    args = parser.parse_args()
    stream = sys.stdout
    try:
        run(args.video, args.output, args.mirror, args.beard,
            lambda line: print(line, file=stream, flush=True), frames=args.frames)
    except ValueError as exc:
        sys.exit(str(exc))


if __name__ == "__main__":
    main()
