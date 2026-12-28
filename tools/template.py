"""Rebuild only the neutral mesh from a clean f/face-3d-skill f2d8aeb setup."""

import json
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage as nd

sys.path.insert(0, str(Path(sys.argv[1]) / "scripts/lib"))
import bind
import core
from anatomy import Anatomy

ict = dict(np.load(Path(core.CACHE) / "ict.npz", allow_pickle=False))
tri, bary = bind.load(ict)
v = ict["v"].astype(float)
landmarks = (v[tri] * bary[:, :, None]).sum(axis=1)
a = Anatomy(ict)
x, y, z = v.T
radius = np.hypot(x, z)


def ease(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


# Unwrap around Y, with a spherical crown and sloped underside of the jaw.
width, height = 640, 512
top, bottom = 7 + 4 * np.pi, -16.0
u = np.arctan2(x, z) / (2 * np.pi) + 0.5
t = np.where(
    y > 7, 7 + 8 * np.arctan2(y - 7, radius), y + ease(-3, -8, y) * 0.62 * (radius - 8)
)
pix = np.c_[u * width, (top - t) / (top - bottom) * height, 32 - radius]
faces = a.vis[
    (a.vis_mat <= 1) & ~((y[a.vis].mean(1) < -9.5) & (radius[a.vis].mean(1) > 8.95))
]
seam = np.ptp(u[faces], 1) > 0.5
s = pix[faces[seam].ravel()].copy()
s[:, 0] += np.where(s[:, 0] < width * 0.5, width, 0)
ids = np.arange(len(s)).reshape(-1, 3) + len(v)
idx, _, d = core.raster(
    np.vstack([pix, s, s - [width, 0, 0]]),
    np.vstack([faces[~seam], ids, ids + len(s)]),
    width,
    height,
)
r = (32 - d)[
    tuple(
        nd.distance_transform_edt(idx < 0, return_indices=True, return_distances=False)
    )
]
r = nd.gaussian_filter(r, 1.55, mode=["nearest", "wrap"])
b = np.linspace(-np.pi, np.pi, 161)
ang, t = np.meshgrid(b - 0.42 * np.sin(b), np.linspace(top, bottom, 128))
coord = np.stack(
    (
        np.clip((top - t) / (top - bottom) * height - 0.5, 0, height - 1),
        (ang / (2 * np.pi) + 0.5) * width - 0.5,
    )
)
r = nd.map_coordinates(r, coord, order=1, mode="grid-wrap")
phi = np.maximum(0, (t - 7) / 8)
rho = r / np.maximum(np.cos(phi), 0.065)
rho = rho + (7.65 - rho) * ease(15, 19, t)
rho = np.clip(rho, 4, 11.8)
rr = np.where(t > 7, rho * np.cos(phi), r)
low = t - 0.62 * (rr - 8)
for _ in range(10):
    low = 0.55 * low + 0.45 * (t - 0.62 * (rr - 8) * ease(-3, -8, low))
y = np.where(t > 7, 7 + rho * np.sin(phi), low)
blend = ease(-8.1, -13, t)
rr = rr * (1 - blend) + (5.8 + 1.25 * ease(-12, -16, t)) * blend
points = np.stack(
    (
        rr * np.sin(ang),
        y * (1 - blend) + (t - 0.75 * (-t - 9)) * blend,
        rr * np.cos(ang) + 0.9 * blend,
    ),
    axis=2,
)
# The visible surface has open eyelids. Interpolate the eyes instead of
# projecting the texture onto the back of the socket.
x, y, z = points.transpose(2, 0, 1)
mask = ease(2.4, 1.3, abs(abs(x) - 3.1)) * ease(1.7, 0.55, abs(y - 3.5)) * ease(5, 7, z)
points[:, :, 2] = z + mask * (np.maximum(z, 10.36 - 0.16 * (abs(x) - 2) ** 2) - z)
points = nd.gaussian_filter(points, (0.66, 0.61, 0), mode="nearest")
points[0] = [0, 14.65, 0]
points[:, -1] = points[:, 0]
Path("src/template.json").write_text(
    json.dumps(
        dict(
            points=points.reshape(-1, 3).round(4).tolist(),
            landmarks=landmarks.round(4).tolist(),
        ),
        separators=(",", ":"),
    )
    + "\n"
)

# Quantize the generic ICT identity modes on the same grid and landmarks.
# Keep the neck fixed where it meets the jersey.
from scipy.spatial import cKDTree

grid = points.reshape(-1, 3)
dist, ids = cKDTree(v[:11248]).query(grid, 4)
weights = 1 / (0.01 + dist**2)
weights /= weights.sum(1, keepdims=True)
weights *= (ease(-11, -5, grid[:, 1]) * ease(5, 1, dist[:, 0]))[:, None]
with Path("src/identity.dat").open("wb") as stream:
    for mode in ict["I"]:
        delta = np.vstack(
            [
                (mode[tri] * bary[:, :, None]).sum(axis=1),
                (mode[ids] * weights[:, :, None]).sum(axis=1),
            ]
        )
        scale = np.abs(delta).max() / 127
        stream.write(np.asarray(scale, dtype="<f4").tobytes())
        stream.write(np.rint(delta / scale).astype("i1").tobytes())
