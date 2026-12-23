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


def scratches(n, seed, k):
    """Thin pale lines where the surface of old paper has cracked and shows its white core."""
    rng = np.random.default_rng(seed)
    a = np.zeros((n, n), np.float32)
    for _ in range(k):
        x, y, t, w = rng.random() * n, rng.random() * n, rng.random() * 7, rng.uniform(0.25, 1)
        for _ in range(int(rng.integers(40, 420))):
            t += rng.normal(0, 0.05) + (rng.normal(0, 0.9) if rng.random() < 0.02 else 0)
            x += np.cos(t)
            y += np.sin(t)
            if rng.random() < 0.82:
                a[int(y) % n, int(x) % n] = w
    return blur(a, 0.6)


def tooth(n, seed):
    """The grain of uncoated paper: fine, even, with a little cloud in it."""
    return 0.016 * noise(n, 1.0, 3.2, seed) + 0.008 * noise(n, 3, 14, seed + 1) + 0.005 * noise(n, 60, 500, seed + 2)


def paper(n=1024):
    """Tile for prints and index cards. Bright and warm; its age is in the surface, not in the colour."""
    tx, ty, crack = crumple()
    v = 1 + tooth(n, 61) - 0.010 * tx - 0.014 * ty
    c = np.array([0.968, 0.950, 0.915], np.float32) * v[..., None]
    c += scratches(n, 62, 70)[..., None] * 0.07
    c -= fibres(n, 63, 420)[..., None] * np.array([0.07, 0.09, 0.12]) * 0.8
    save("paper", c)


def letter(w=1200, h=1600):
    """A clean sheet of old writing paper: bright in the middle, worn and a touch tan along the edges."""
    n = 1600
    tx, ty, crack = [np.asarray(Image.fromarray(v).resize((n, n), Image.BICUBIC)) for v in crumple()]
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    v = 1 + tooth(n, 41) - 0.007 * tx - 0.010 * ty
    c = np.array([0.978, 0.964, 0.935], np.float32) * v[..., None]
    c -= fibres(n, 3, 700)[..., None] * np.array([0.06, 0.08, 0.11]) * 0.8
    c = c[:h, :w]
    e = np.minimum(np.minimum(xx[:h, :w], w - 1 - xx[:h, :w]), np.minimum(yy[:h, :w], h - 1 - yy[:h, :w]))
    ragged = (noise(n, 5, 60, 44) + 0.7 * noise(n, 60, 400, 45))[:h, :w]
    age = np.exp(-e / (20 + 13 * ragged).clip(5))
    patch = smooth(0.4, 2.0, noise(n, 14, 120, 46)[:h, :w]) * np.exp(-e / 90)
    k = np.clip(0.85 * age + 0.35 * patch, 0, 1)[..., None]
    c *= 1 - k * np.array([0.12, 0.19, 0.31])
    c += scratches(n, 47, 110)[:h, :w, None] * (0.03 + 0.10 * np.exp(-e / 160))[..., None]
    save("letter", c)


def kraft(n=1024):
    v = 1 + 0.030 * noise(n, 1.1, 4, 51) + 0.020 * noise(n, 3, 30, 52) + 0.025 * noise(n, 120, 700, 53)
    c = np.array([0.735, 0.610, 0.450], np.float32) * v[..., None]
    f, g = fibres(n, 8, 700), fibres(n, 9, 420)
    c += f[..., None] * np.array([0.20, 0.18, 0.15]) * 0.6 - g[..., None] * np.array([0.20, 0.20, 0.18]) * 0.6
    save("kraft", c)


paper()
letter()
kraft()
