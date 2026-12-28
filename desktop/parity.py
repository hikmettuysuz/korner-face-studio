"""Compare the two exports of the identical synthetic clip, in the game coordinate system."""
from pathlib import Path
import sys
from hashlib import sha256

import numpy as np


def read(file):
    buf = file.read_bytes()
    if len(buf) != 9757511 or buf[:8] != b"KFACE\x03\x01\x00":
        raise ValueError("Expected a high-quality layered face")
    if sha256(buf[:-32]).digest() != buf[-32:]:
        raise ValueError("Invalid checksum")
    grid = np.frombuffer(buf, "<i2", count=128*161*3, offset=36).reshape(128,161,3)
    tex = np.frombuffer(buf, "u1", count=2048*1536*3, offset=36+grid.nbytes).reshape(1536,2048,3)
    xyz = grid.astype(float) * .1
    if (np.any(xyz[0] != xyz[0,0]) or np.any(xyz[:,0] != xyz[:,-1]) or
            np.any(xyz < [-115,-220,-110]) or np.any(xyz > [115,165,148]) or
            xyz[0,0,1] < 130 or xyz[-1,:,1].max() > -180 or
            any(np.linalg.norm(np.diff(xyz,axis=d),axis=2).max() > 40 for d in (0,1))):
        raise ValueError("Invalid game surface")
    if tex[264:1092,688:1360].std(axis=(0,1)).max() < 5:
        raise ValueError("Texture missing")
    return xyz, tex.astype(float)


def compare(a, b):
    # No alignment or averaging with the generic back of the head.
    x, p = read(a)
    y, q = read(b)
    errors = np.linalg.norm((x-y)[22:91,54:107], axis=2)
    color = np.abs((p-q)[264:1092,688:1360])
    return float(errors.mean()), float(np.percentile(errors, 95)), float(color.mean())


if __name__ == "__main__":
    mean, p95, rgb = compare(*map(Path,sys.argv[1:]))
    print(f"Front geometry mean {mean:.3f} mm, p95 {p95:.3f} mm, mean RGB delta {rgb:.2f}/255")
    if not (mean <= 1 and p95 <= 2 and rgb <= 10):
        sys.exit("Synthetic platform agreement outside experimental tolerances")
