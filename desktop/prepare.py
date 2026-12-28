"""Build the portable engine from verified upstream inputs. No video input here."""
from pathlib import Path
import argparse
import hashlib
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile


def patch_source(folder):
    def edit(name, before, after):
        path = folder / "scripts" / name
        source = path.read_text(encoding="utf-8")
        if source.count(before) != 1:
            raise RuntimeError(f"Unexpected source in {name}")
        path.write_text(source.replace(before, after), encoding="utf-8")

    # Load the prebuilt library even when many workers rasterize at once.
    core = (folder/"scripts/lib/core.py").read_text(encoding="utf-8")
    edit("lib/core.py", core[core.index("def _raster_lib"):core.index("def raster(")], """def _raster_lib():
    global _lib
    if _lib is None:
        _lib = ctypes.CDLL(os.path.join(CACHE, 'raster.dll' if sys.platform == 'win32' else 'raster.so'))
    return _lib


""")
    edit("steps/cameras.py", "for limit, line in ((.8, 6), (gate, 3), (gate, 3), (gate, 3), (gate, 3)):",
         "for limit, line in ((.8, 6), (gate, 3), (gate, 3), (gate, 3), (gate, 3))[:P.tune('cameras', 'rounds', 5)]:")
    # Windows cannot reopen a delete-on-close file from FFmpeg. Python 3.12+.
    edit("lib/media.py", "suffix='.txt'", "suffix='.txt', delete_on_close=False")
    edit("lib/media.py", "for hardware in ([['-hwaccel', 'videotoolbox'], []] if sys.platform == 'darwin' else [[]]):", "for hardware in [[]]:")
    for marker in ("'-select_streams'", "'-nostdin'"):
        edit("lib/media.py", marker, "'-protocol_whitelist', 'file', '-format_whitelist', 'mov,matroska,webm', " + marker)
    ingest = (folder/"scripts/steps/ingest.py").read_text(encoding="utf-8")
    edit("steps/ingest.py", ingest[ingest.index("        clone ="):ingest.index("        P.j['clips'][name] =")],
         "        shutil.copyfile(f, target)\n")
    # Reject misleading container durations before a long decode fills the disk.
    edit("lib/media.py", "waiting.append((next(order),", """index = next(order)
                    if index >= 3300:
                        raise Stop('Video is longer than declared.')
                    waiting.append((index,""")


ENGINE = "f2d8aeb45880bd6db8da3d07c8a6f8607aa48f6a"
ICT = "da5f95a607f5e6b37755b38d3385d7f2853732e5"
SOURCE_HASH = "f3a605a521520b023d3fee435b8af39e94801213dc189bf0e8af451795b0c622"
ICT_HASH = "bce2a54660ecc95f747dd40ae4230171c37a317816c7bc7ab2e2cf1da8428e33"
MODELS = {
    "face_landmarker.task": ("face_landmarker/face_landmarker/float16/1/",
        "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"),
    "selfie_multiclass_256x256.tflite": ("image_segmenter/selfie_multiclass_256x256/float32/1/",
        "c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0"),
}


def fetch(url, dest, limit):
    with urllib.request.urlopen(url, timeout=120) as response, dest.open("xb") as f:
        for chunk in iter(lambda: response.read(1024**2), b""):
            limit -= len(chunk)
            if limit < 0:
                raise ValueError("Unexpected download size")
            f.write(chunk)


def extract(repo, commit, dest, allowed, budget):
    dest.parent.mkdir(parents=True, exist_ok=True)
    archive = dest.parent / (commit + ".zip")
    fetch(f"https://codeload.github.com/{repo}/zip/{commit}", archive, 250_000_000)
    with zipfile.ZipFile(archive) as z:
        for info in z.infolist():
            name = info.filename.partition("/")[2]
            if info.is_dir() or not allowed(name):
                continue
            budget -= info.file_size
            path = (dest / name).resolve()
            if budget < 0 or not path.is_relative_to(dest) or ":" in name or "\\" in name:
                raise ValueError("Unexpected archive entry")
            path.parent.mkdir(parents=True, exist_ok=True)
            with z.open(info) as inp, path.open("xb") as out:
                shutil.copyfileobj(inp, out)
    archive.unlink()


def source_file(name):
    return name.startswith(("assets/", "scripts/")) and not name.startswith(
        ("scripts/swift/", "assets/readme/")) and "__pycache__" not in name


def install(target, source=None, cache=None):
    if target.exists():
        raise FileExistsError("Use a new folder for the runtime")
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        base = Path(tmp).resolve()
        result = base / "runtime"
        vendor = result / "vendor"
        if source:
            for file in source.rglob("*"):
                name = file.relative_to(source).as_posix()
                if file.is_file() and source_file(name):
                    (vendor/name).parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(file, vendor/name)
        else:
            extract("f/face-3d-skill", ENGINE, vendor, source_file, 14_000_000)
        digest = hashlib.sha256()
        for file in sorted(vendor.rglob("*"), key=lambda f: f.relative_to(vendor).as_posix()):
            if file.is_file():
                name = file.relative_to(vendor).as_posix()
                digest.update(name.encode()+b"\0"+hashlib.sha256(file.read_bytes()).digest())
        if digest.hexdigest() != SOURCE_HASH:
            raise ValueError("Engine source does not match the reviewed revision")
        patch_source(vendor)
        for name, (path, expected) in MODELS.items():
            dest = result/name
            if cache:
                shutil.copyfile(cache/name, dest)
            else:
                fetch("https://storage.googleapis.com/mediapipe-models/"+path+name, dest, 20_000_000)
            if hashlib.sha256(dest.read_bytes()).hexdigest() != expected:
                raise ValueError("Unexpected model data")
        neutral = result/"ict.npz"
        if cache:
            shutil.copyfile(cache/"ict.npz", neutral)
        else:
            extract("USC-ICT/ICT-FaceKit", ICT, base/"ict",
                    lambda n: n.startswith("FaceXModel/") and n.endswith((".obj", ".json")), 600_000_000)
            sys.path.insert(0, str(vendor/"scripts/lib"))
            import setup_env
            if setup_env.convert(str(base/"ict/FaceXModel"), str(neutral)):
                raise ValueError("ICT conversion failed")
        import numpy as np
        digest = hashlib.sha256()
        with np.load(neutral) as data:
            for key in sorted(data.files):
                digest.update(key.encode()+data[key].tobytes())
        if digest.hexdigest() != ICT_HASH:
            raise ValueError("Unexpected ICT model")
        src = vendor/"scripts/lib/raster.c"
        out = result/"raster"
        if sys.platform == "win32":
            subprocess.run(["gcc", "-O3", "-shared", str(src), "-o", str(out)+".dll"], check=True)
        else:
            subprocess.run(["cc", "-O3", "-shared", "-fPIC", str(src), "-lm", "-o", str(out)+".so"], check=True)
        result.rename(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--target", type=Path, default=Path(__file__).resolve().parents[1]/"dist/desktop")
    opts = parser.parse_args()
    install(opts.target.resolve(), opts.source, opts.cache)
