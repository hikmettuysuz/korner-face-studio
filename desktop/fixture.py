"""Generate one invented multi-angle video in CI, without input files."""
import os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import math
import sys

from studio import RUNTIME


def main():
    os.environ["FACE3D_CACHE"] = str(RUNTIME)
    sys.path.insert(0, str(RUNTIME / "vendor/scripts/lib"))
    import standin
    frames = []
    for k in range(900):
        t = 2 * math.pi * k / 900
        frames.append(("calm", 0, 78 * math.sin(t), -20 * math.sin(2*t), 34))
    with ProcessPoolExecutor(3) as pool:
        standin.film(str(Path(sys.argv[1])/"synthetic.mp4"), pool.map(standin._picture, frames))


if __name__ == "__main__":
    main()
