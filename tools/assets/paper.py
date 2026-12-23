"""Paper: a crumple map for the prints, the letter sheet, and the kraft page of the old album."""
import sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from common import noise, blur, slopes, smooth

out = sys.argv[1]


def save(name, c):
    Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{out}/{name}.png")


def facets(n, count, seed, stretch=1.0):
    """Paper that was squeezed and opened again is a set of flat facets with a hard fold between each two."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    wx, wy = n / 260 * noise(n, n / 30, n / 5, seed + 1), n / 260 * noise(n, n / 30, n / 5, seed + 2)
    p = rng.random((count, 2)) * n
    q = np.stack([(yy + wy) % n, (xx + wx) % n], -1).reshape(-1, 2)
    d, i = cKDTree(p, boxsize=[n, n]).query(q, k=2, workers=-1)
    tilt = rng.normal(0, 1, (count, 2))[i[:, 0]].reshape(n, n, 2)
    fold = (d[:, 1] - d[:, 0]).reshape(n, n)
    pair = np.sort(i, 1)
    strength = np.random.default_rng(seed + 3).random(count * 4)[(pair[:, 0] * 31 + pair[:, 1] * 17) % (count * 4)].reshape(n, n)
    return tilt.astype(np.float32), fold.astype(np.float32), strength.astype(np.float32)


def crumple(n=1024):
    tx = np.zeros((n, n), np.float32)
    ty = tx.copy()
    crack = tx.copy()
    for count, amp, seed, wide in ((16, 0.55, 5, 2.2), (70, 0.62, 15, 1.5), (300, 0.34, 25, 1.0)):
        t, fold, s = facets(n, count, seed)
        soft = 1 + 2.5 * wide
        tx += amp * blur(t[..., 0], soft)
        ty += amp * blur(t[..., 1], soft)
        ragged = 0.6 + 0.5 * noise(n, 2, 9, seed + 7)
        line = np.exp(-((fold / (1.6 * wide * np.clip(ragged, 0.25, 2))) ** 2))
        crack = np.maximum(crack, line * smooth(0.25, 1.0, s) * (1.0 if count < 100 else 0.7))
    gx, gy = slopes(2.2 * noise(n, 2, 8, 90) * 0.12)
    m = np.stack([0.5 + 0.17 * tx + 0.25 * gx, 0.5 + 0.17 * ty + 0.25 * gy, crack], -1)
    save("crumple", m)
    return tx, ty, crack


def fibres(n, seed, k):
    rng = np.random.default_rng(seed)
    a = np.zeros((n, n), np.float32)
    for _ in range(k):
        x, y, t = rng.random() * n, rng.random() * n, rng.random() * 7
        for _ in range(int(rng.integers(12, 46))):
            t += rng.normal(0, 0.12)
            x += np.cos(t)
            y += np.sin(t)
            a[int(y) % n, int(x) % n] = 1
    return blur(a, 0.7)


def letter(w=1200, h=1600):
    """A sheet of old writing paper that was folded in three to fit an envelope."""
    n = 1600
    tx, ty, _ = [np.asarray(Image.fromarray(v).resize((n, n), Image.BICUBIC)) for v in crumple()]
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    shade = -0.55 * tx - 0.75 * ty
    v = 1 + 0.014 * shade + 0.010 * noise(n, 1.2, 5, 41) + 0.006 * noise(n, 120, 900, 42)
    c = np.array([0.957, 0.925, 0.852], np.float32) * v[..., None]
    c -= fibres(n, 3, 900)[..., None] * np.array([0.10, 0.14, 0.20]) * 0.55
    for f in (0.335, 0.668):
        d = (yy - f * n - 1.1 * noise(n, 90, 500, int(f * 1000))) / 1.0
        c *= (1 - 0.055 * np.exp(-((d + 4) ** 2) / 90) + 0.030 * np.exp(-((d - 5) ** 2) / 60))[..., None]
        c = c + (np.exp(-(d**2) / 2.2) * np.clip(0.5 + 0.5 * noise(n, 2, 12, 77), 0, 1))[..., None] * 0.05
        c *= (1 + 0.012 * np.tanh(d / 260))[..., None]
    c = c[:h, :w]
    e = np.minimum(np.minimum(xx[:h, :w], w - 1 - xx[:h, :w]), np.minimum(yy[:h, :w], h - 1 - yy[:h, :w]))
    age = np.exp(-e / (60 + 16 * noise(n, 160, 900, 44)[:h, :w]).clip(25))[..., None]
    c *= 1 - age * np.array([0.10, 0.17, 0.30])
    save("letter", c)


def kraft(n=1024):
    v = 1 + 0.030 * noise(n, 1.1, 4, 51) + 0.020 * noise(n, 3, 30, 52) + 0.025 * noise(n, 120, 700, 53)
    c = np.array([0.655, 0.545, 0.405], np.float32) * v[..., None]
    f, g = fibres(n, 8, 700), fibres(n, 9, 420)
    c += f[..., None] * np.array([0.20, 0.18, 0.15]) * 0.6 - g[..., None] * np.array([0.20, 0.20, 0.18]) * 0.6
    save("kraft", c)


letter()
kraft()
