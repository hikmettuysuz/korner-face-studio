"""One private video -> portable face-3d reconstruction -> standalone Korner editor."""
import json
from pathlib import Path
import shutil
import sys
import time

from quality import engel, kas_alani, multiple_faces
from panel import render


def activate(folder, frames=120):
    scripts = folder / "scripts"
    sys.path[:0] = [str(scripts / sub) for sub in ("lib", "steps", "")]
    import cv2
    import detect
    import facehair
    import ingest
    import cameras
    import ba
    from functools import partial

    cv2.setNumThreads(1)
    detect.swift_tool = lambda name: None
    facehair.Crop = kas_alani(facehair.Crop)
    # Keep angle coverage while bounding the expensive feature search.
    original = ingest.shape_frames

    def select(project, clip, limit):
        return original(project, clip, min(frames, limit))

    ingest.shape_frames = select
    if frames == 96:
        ba.features = partial(ba.features, count=5600)
    if frames == 144:
        # Keep every descriptor. Bound the scratch matrix per worker to 256 rows.
        ba.match = partial(ba.match, part=256)
    cameras.TRUST = 42 if frames == 96 else 32
    cameras.bridges = list


def validate(facts):
    w, h, n, fps = (facts[k] for k in ("w", "h", "n", "fps"))
    if not (min(w, h) >= 480 and max(w, h) <= 4096 and w*h <= 4096*2304
            and 12 <= fps <= 61 and 12 <= n/fps <= 55 and n <= 3300):
        raise ValueError("12–55 saniyelik, en fazla 4K ve 60 FPS bir video seç.")


def process(root, video, mirror, beard, report=print, *, frames=120):
    import face3d
    import media
    from project import Project

    start = time.monotonic()

    def step(name, *args):
        report(name)
        t = time.monotonic()
        result = face3d.run_step(Project(str(root)), name, list(args))
        report(f"{name} {time.monotonic()-t:.1f} s")
        if result and not (name == "check" and result == 3):
            raise ValueError(f"{name} adımı tamamlanamadı.")
        return result

    if face3d.new(["Korner", "--project", str(root), "--consent", "self"]):
        raise ValueError("Yeni bir çalışma klasörü gerekli.")
    # Only a fixed local filename reaches FFmpeg.
    src = root / ("input" + video.suffix.lower())
    shutil.copyfile(video, src)
    from project import Stop
    try:
        facts = media.probe(str(src))
    except (Stop, ValueError, KeyError, TypeError) as error:
        raise ValueError("Video açılamadı. Telefonundan H.264 MP4 olarak aktar.") from error
    validate(facts)
    step("add", str(src))
    src.unlink()
    p = Project(str(root))
    p.j["clips"]["c1"]["mirror"] = mirror
    p.j["tune"] = {"skin": {"views": 24}, "cameras": {"rounds": 3 if frames == 120 else 5}}
    p.save()
    code = step("check")
    p = Project(str(root))
    reason = engel(json.loads((root / "work/check.json").read_text(encoding="utf-8")), code)
    if reason:
        raise ValueError(reason)
    if multiple_faces(p):
        raise ValueError("Birden fazla yüz bulundu. Videoyu yalnızken çek.")
    for name in ("frames", "cameras", "head", "skin", "eyes"):
        step(name)
    # The game replaces scalp strands. Keep brows, lashes and beard at full detail.
    if frames in (120, 144):
        step("hair", "--fast")
    else:
        step("hair")
    Project(str(root)).set_look("korner", beard=beard)
    step("moods")
    step("pack", "--no-test")
    result = render(Project(str(root)), root)
    report(f"Toplam {time.monotonic()-start:.1f} s")
    return result
