"""Reproducible, source-only installer archive. Never walk the runtime directory."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "DESKTOP.md", "LICENSE", "Korner-Detay.cmd", "Korner-Detay.command",
    "desktop/engine.py", "desktop/prepare.py", "desktop/panel.py", "desktop/panel.js",
    "desktop/quality.py", "desktop/studio.py", "desktop/requirements.txt",
    "src/format.js", "src/template.json", "tools/desktop.py", "test/desktop_test.py",
    "licenses/face-3d-skill.txt", "licenses/ICT-FaceKit.txt",
)


def build():
    dest = ROOT / "download/Korner-Detay.zip"
    dest.parent.mkdir(exist_ok=True)
    with ZipFile(dest, "w") as archive:
        for name in FILES:
            file = ROOT / name
            if file.is_symlink() or not file.resolve().is_relative_to(ROOT):
                raise ValueError(name)
            item = ZipInfo("Korner-Detay/" + name)
            item.create_system = 3
            item.external_attr = (0o100755 if name.endswith(".command") else 0o100644) << 16
            data = file.read_bytes().replace(b"\r\n", b"\n")
            if name.endswith(".cmd"):
                data = data.replace(b"\n", b"\r\n")
            archive.writestr(item, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    print(sha256(dest.read_bytes()).hexdigest())


if __name__ == "__main__":
    build()
