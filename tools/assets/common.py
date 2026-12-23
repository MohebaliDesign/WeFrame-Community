"""Shared helpers for the texture scripts. Everything is periodic, so every tile repeats without a seam."""
import numpy as np
from numpy.fft import fft2, ifft2, fftfreq


def noise(n, lo, hi, seed, aniso=(1.0, 1.0)):
    """Band-limited periodic noise. lo and hi are feature sizes in pixels."""
    rng = np.random.default_rng(seed)
    f = fft2(rng.standard_normal((n, n)).astype(np.float32))
    fy, fx = np.meshgrid(fftfreq(n), fftfreq(n), indexing="ij")
    r = np.hypot(fx * aniso[0], fy * aniso[1]) + 1e-9
    band = np.exp(-((r * lo) ** 2)) * (1 - np.exp(-((r * hi) ** 2)))
    v = np.real(ifft2(f * band)).astype(np.float32)
    return v / v.std()


def blur(a, s):
    n, m = a.shape
    fy, fx = np.meshgrid(fftfreq(n), fftfreq(m), indexing="ij")
    return np.real(ifft2(fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (fx**2 + fy**2)))).astype(np.float32)


def slopes(h):
    return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2


def light(h, direction, steps=26):
    """Lambert shading plus the shadow each bump throws on its neighbours. direction = (x right, y down, z out)."""
    d = np.array(direction, np.float32)
    d /= np.linalg.norm(d)
    gx, gy = slopes(h)
    lam = np.clip((-gx * d[0] - gy * d[1] + d[2]) / np.sqrt(gx**2 + gy**2 + 1), 0, None) / d[2]
    flat = np.hypot(d[0], d[1])
    ux, uy, rise = d[0] / flat, d[1] / flat, d[2] / flat
    shade = np.zeros_like(h)
    for k in range(1, steps):
        s = k * 1.3
        over = np.roll(h, (-int(round(uy * s)), -int(round(ux * s))), (0, 1)) - h - s * rise
        shade = np.maximum(shade, np.clip(over / (0.6 + 0.12 * s), 0, 1))
    return lam, shade


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
