"""Compare the two exports of the identical synthetic clip, in the game coordinate system."""
from pathlib import Path
import sys

import numpy as np


def read(file):
    buf = file.read_bytes()
    if len(buf) != 9757511 or buf[:8] != b"KFACE\x03\x01\x00":
        raise ValueError("Expected a high-quality layered face")
    grid = np.frombuffer(buf, "<i2", count=128*161*3, offset=36).reshape(128,161,3)
    tex = np.frombuffer(buf, "u1", count=2048*1536*3, offset=36+grid.nbytes).reshape(1536,2048,3)
    return grid.astype(float)*.1, tex.astype(float)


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
