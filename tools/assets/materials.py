"""Tileable leather, walnut and speaker cloth, each as colour plus a normal map."""
import sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from common import noise, blur, slopes, smooth

out = sys.argv[1]
N = 1024
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)


def save(name, c):
    Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f"{out}/{name}.png")


def normal(name, h, k):
    gx, gy = slopes(h * k)
    m = np.sqrt(gx**2 + gy**2 + 1)
    save(name, np.stack([0.5 - 0.5 * gx / m, 0.5 + 0.5 * gy / m, 0.5 + 0.5 / m], -1))


def ramp(t, *stops):
    x = [s[0] for s in stops]
    return np.stack([np.interp(t, x, [s[1][k] for s in stops]) for k in range(3)], -1)


def leather():
    rng = np.random.default_rng(3)
    wx, wy = 3 * noise(N, 10, 60, 1), 3 * noise(N, 10, 60, 2)
    p = rng.random((9000, 2)) * N
    d, _ = cKDTree(p, boxsize=[N, N]).query(np.stack([(yy + wy) % N, (xx + wx) % N], -1).reshape(-1, 2), k=2, workers=-1)
    pore = smooth(0.0, 4.5, (d[:, 1] - d[:, 0]).reshape(N, N))
    fold = np.exp(-((noise(N, 40, 190, 5, (1.6, 1)) / 0.05) ** 2)) * smooth(0.2, 1.4, noise(N, 80, 400, 6))
    h = 2.0 * blur(pore, 1.0) + 0.5 * noise(N, 14, 60, 7) - 1.2 * blur(fold, 1.4)
    normal("leather-n", h, 0.55)
    rub = smooth(0.3, 2.2, noise(N, 30, 300, 8) + 0.4 * noise(N, 4, 20, 9)) * (0.4 + 0.6 * pore)
    c = ramp(0.45 + 0.13 * noise(N, 50, 400, 10), (0, (0.13, 0.055, 0.030)), (0.5, (0.255, 0.120, 0.062)), (1, (0.36, 0.185, 0.10)))
    c = c * (0.62 + 0.38 * pore)[..., None] * (1 - 0.35 * blur(fold, 1))[..., None]
    c = c * (1 - 0.35 * rub[..., None]) + np.array([0.50, 0.31, 0.185]) * 0.35 * rub[..., None]
    save("leather", c)


def walnut():
    # grain runs along x; an integer number of rings per tile keeps the seam closed
    drift = 60 * noise(N, 260, 1400, 21, (2.6, 1.0)) + 5 * noise(N, 40, 200, 22, (7, 1.0))
    ring = (yy / N * 15 + drift / 68) % 1
    late = smooth(0.35, 0.93, ring) * (1 - smooth(0.95, 1.0, ring))
    pore = smooth(1.5, 2.6, noise(N, 1.2, 5, 23, (24, 1.0)))
    fibre = noise(N, 1.1, 6, 24, (40, 1.0))
    t = 0.38 + 0.17 * late + 0.10 * noise(N, 90, 600, 25, (3, 1)) + 0.05 * fibre + 0.28 * pore
    c = ramp(t, (0, (0.56, 0.35, 0.20)), (0.35, (0.415, 0.235, 0.125)), (0.7, (0.255, 0.13, 0.068)), (1, (0.13, 0.062, 0.033)))
    save("walnut", c)
    normal("walnut-n", 0.25 * fibre - 1.1 * pore - 0.2 * late, 0.5)


def cloth():
    """Radio speaker cloth: thick flat threads, two over two, with a gold thread every eighth."""
    t = 64
    p = N / t
    u, v = xx / p, yy / p
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = u - iu - 0.5, v - iv - 0.5
    over = ((iu + iv) % 4) < 2
    rng = np.random.default_rng(4)
    tone_u, tone_v = 0.86 + 0.28 * rng.random(t), 0.86 + 0.28 * rng.random(t)
    warp = np.sqrt(np.clip(1 - (fu / 0.47) ** 2, 0, 1)) * (0.62 + 0.38 * np.cos(fv * np.pi) * over)
    weft = np.sqrt(np.clip(1 - (fv / 0.47) ** 2, 0, 1)) * (0.62 + 0.38 * np.cos(fu * np.pi) * ~over)
    top = warp > weft
    h = np.maximum(warp, weft)
    twist = 0.05 * np.sin(2 * np.pi * (np.where(top, v, u) * 3 + np.where(top, fu, fv) * 1.5))
    base = np.where(top[..., None], np.array([0.70, 0.575, 0.385]), np.array([0.50, 0.375, 0.225]))
    gold = (np.where(top, iu, iv) % 8) == 0
    base = np.where(gold[..., None], np.array([0.735, 0.60, 0.375]), base)
    tone = np.where(top, tone_u[iu % t], tone_v[iv % t])
    c = base * (tone * (0.30 + 0.78 * h + twist) * (1 + 0.03 * noise(N, 40, 300, 31)))[..., None]
    save("cloth", c)
    normal("cloth-n", 5.0 * blur(h, 0.8) + 3 * twist, 0.4)


for f in sys.argv[2:] or ("leather", "walnut", "cloth"):
    globals()[f]()
