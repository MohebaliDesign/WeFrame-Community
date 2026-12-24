"""Cuts, trims and compresses the renders into public/tex. Usage: python pack.py IN PUBLIC"""
import sys
import numpy as np
from PIL import Image, ImageFilter

IN, OUT = sys.argv[1], sys.argv[2]
load = lambda n: Image.open(f"{IN}/{n}.png")


def save(im, name, q=86, **k):
    im.save(f"{OUT}/{name}.webp", quality=q, method=6, **k)
    print(name, im.size)


def spread(im):
    """Carry colour out into the clear pixels so scaled-down edges never turn dark."""
    a = np.asarray(im.convert("RGBA")).astype(np.float32)
    rgb, al = a[..., :3], a[..., 3:] / 255
    acc, w = rgb * al, al.copy()
    for r in (2, 6, 18):
        b = [np.asarray(Image.fromarray(np.clip(acc[..., k], 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))) for k in range(3)]
        bw = np.asarray(Image.fromarray((np.clip(w[..., 0], 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
        fill = np.stack(b, -1) / np.maximum(bw, 0.004)[..., None]
        miss = np.clip(1 - w, 0, 1)
        acc, w = acc + fill * miss * (bw[..., None] > 0.01), np.clip(w + miss * (bw[..., None] > 0.01), 0, 1)
    return Image.fromarray(np.dstack([np.clip(acc / np.maximum(w, 1e-3), 0, 255), a[..., 3]]).astype(np.uint8), "RGBA")


def on_wall(name, size):
    """Objects rendered with their shadow: drop the faint grey veil and let the shadow end before the picture does."""
    a = np.asarray(load(name).convert("RGBA")).astype(np.float32)
    al = a[..., 3] / 255
    solid = np.clip((al - 0.80) / 0.18, 0, 1)
    h, w = al.shape
    y, x = np.mgrid[0:h, 0:w]
    edge = np.minimum(np.minimum(x, w - 1 - x) / (0.07 * w), np.minimum(y, h - 1 - y) / (0.07 * h)).clip(0, 1)
    edge = edge * edge * (3 - 2 * edge)
    sh = np.clip((al - 0.10) / 0.90, 0, 1) * edge * 0.92
    out = np.maximum(sh, np.where(solid > 0, al * solid, 0))
    warm = np.array([52, 33, 18], np.float32)
    k = np.clip(1 - al, 0, 1)[..., None]
    rgb = a[..., :3] * (1 - k) + warm * k
    im = Image.fromarray(np.dstack([rgb, out * 255]).clip(0, 255).astype(np.uint8), "RGBA")
    save(im.resize(size, Image.LANCZOS), name, 88)


def twine():
    # 50 px = 1 rope radius, one strand crosses every 83.33 px: a tile of 12 crossings closes on itself
    a = np.asarray(load("twine").convert("RGBA")).astype(np.float32)
    n, f, s = 1000, 166, 120
    t = a[:, s:s + n].copy()
    k = np.linspace(0, 1, f)[None, :, None]
    k = k * k * (3 - 2 * k)
    t[:, :f] = a[:, s + n:s + n + f] * (1 - k) + a[:, s:s + f] * k
    im = spread(Image.fromarray(t.astype(np.uint8), "RGBA")).resize((1024, 128), Image.LANCZOS)
    save(im, "twine", 90)


save(load("wall").convert("RGB"), "wall", 82)
save(load("crumple").convert("RGB"), "crumple", 90)
save(load("letter").convert("RGB").resize((1000, 1333), Image.LANCZOS), "letter", 82)
save(load("kraft").convert("RGB"), "kraft", 80)
for n, q in (("leather", 82), ("leather-n", 84), ("walnut", 84), ("walnut-n", 80)):
    save(load(n).convert("RGB"), n, q)
twine()
save(load("paper").convert("RGB"), "paper", 80)
for n in [f"peg-{i}" for i in range(6)] + [f"clip-{i}" for i in range(11)]:
    save(spread(load(n)).resize((176, 504), Image.LANCZOS), n, 90)
save(spread(load("turnbutton")), "turnbutton", 88)

def melt(im, units, lo, hi, both=False, only_below=None):
    """Fade the piece of line that continues on the wall, so the live string can take over."""
    a = np.asarray(im.convert("RGBA")).copy()
    h, w = a.shape[:2]
    x = (np.arange(w) - w / 2) * units / w
    k = np.clip((hi - (np.abs(x) if both else x)) / (hi - lo), 0, 1)
    a[..., 3] = (a[..., 3] * k[None, :]).astype(np.uint8)
    return Image.fromarray(a, "RGBA")


save(spread(melt(load("nail"), 4.4, 0.85, 1.1)), "nail", 90)
save(spread(melt(load("knot"), 5.2, 1.25, 1.5, True)), "knot", 90)
for i in range(1, 6):
    save(spread(melt(load(f"knot-{i}"), 5.2, 1.30, 1.55, True)), f"knot-{i}", 90)
f = np.asarray(load("fray").convert("RGBA")).copy()
f[..., 3] = (f[..., 3] * np.clip((np.arange(f.shape[1]) / f.shape[1] - 0.45) / 0.1, 0, 1)[None, :]).astype(np.uint8)
save(spread(Image.fromarray(f, "RGBA")), "fray", 90)
on_wall("album", (960, 864))
on_wall("shelf", (960, 864))
on_wall("frame", (960, 785))
on_wall("frame-nail", (960, 785))
front = np.asarray(load("frame-front").convert("RGBA")).copy()
front[505:865, 300:1020, 3] = 0  # the backing's own knob must not show in the empty window
save(spread(Image.fromarray(front, "RGBA")), "frame-front", 88)
save(spread(load("frame-back")), "frame-back", 88)
try:
    save(load("radio-light").convert("RGB"), "radio-light", 84)
    save(load("cassette-ao").convert("L").convert("RGB"), "cassette-ao", 80)
except FileNotFoundError as e:
    print("skipped", e)
