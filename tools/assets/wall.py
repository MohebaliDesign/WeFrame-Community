"""Roughcast plaster, painted warm white. Intact, clean, only bumpy. Light comes from the upper left."""
import sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from common import noise, blur, light, smooth

N = 2048
out = sys.argv[1]

# Rounded grains of plaster of three sizes that pile up in some places and thin out in others,
# with the tops knocked flat by the float and a slight sideways drag.
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
wx, wy = 2.6 * noise(N, 9, 40, 11), 2.2 * noise(N, 9, 40, 12)


def grains(cell, seed, keep=1.0):
    rng = np.random.default_rng(seed)
    m = int((N / cell) ** 2)
    p = rng.random((m, 2)) * N
    size = 0.65 + 0.7 * rng.random(m)
    q = np.stack([(yy + wy) % N, ((xx + wx) * 0.8) % (N * 0.8)], -1).reshape(-1, 2)
    p[:, 1] *= 0.8
    d, i = cKDTree(p, boxsize=[N, N * 0.8]).query(q, k=3, workers=-1)
    top = np.clip(1 - (d / (cell * 0.78 * size[i])) ** 2, 0, None) * (0.55 + 0.45 * size[i])
    if keep < 1:
        top *= rng.random(m)[i] < keep
    return (top**3).sum(-1).reshape(N, N) ** (1 / 3)


pile = smooth(-1.3, 1.2, noise(N, 50, 240, 5))
h = 4.6 * grains(26, 21, 0.75) * (0.35 + 0.65 * pile) + 4.6 * grains(15, 22, 0.85) * (0.45 + 0.55 * pile) + 1.7 * grains(9, 23, 0.6)
h = np.where(h > 6.4, 6.4 + (h - 6.4) * 0.45, h)
h = 1.28 * blur(h, 1.1) + 0.13 * noise(N, 1.5, 6, 7) + 0.8 * noise(N, 90, 420, 8)

lam, shade = light(h, (-0.48, -0.66, 0.86))
occ = np.clip((blur(h, 6) - h) / 5.0, 0, 1)
v = 0.62 + 0.38 * np.clip(lam, 0, 1.6)
v *= 1 - 0.30 * blur(shade, 0.8)
v *= 1 - 0.26 * occ
v = v / v.mean()
v = np.where(v > 1, 1 + (v - 1) * 0.55, v)

lit = np.array([0.890, 0.858, 0.800], np.float32)
low = np.array([0.560, 0.490, 0.405], np.float32)  # shadows in plaster pick up warm bounce light
t = np.clip((1.0 - v) / 0.62, 0, 1)[..., None]
c = (lit * (1 - t) + low * t) * np.clip(v, 1, 1.16)[..., None]
c *= (1 + 0.012 * noise(N, 120, 700, 9))[..., None]
Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{out}/wall.png")
print("wall", c.mean((0, 1)), v.min(), v.max())
