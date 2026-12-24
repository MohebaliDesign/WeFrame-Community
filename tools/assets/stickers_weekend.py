"""One small cut-out for every way to spend a weekend, in the same print as stickers.py: halftone, one flat colour, torn white edge.
Usage: python stickers_weekend.py OUT PUBLIC FONT [--skip] [name...]"""
import math
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
from kit import *
from stickers import CREAM, O, OUT, RED, YELLOW, cut, field, gray, halftone, over, poly, save, sheet, star

TEAL = (58, 120, 122)
ORANGE = (240, 142, 96)
METAL = lambda: plain("me", (0.75,) * 3, 0.32, 1)
# Parts that carry the flat colour are modelled in this pure green and swapped when the picture is printed.
SPOT = lambda r=0.5: plain("spot", (0.02, 0.75, 0.02), r)


def tube(ctrl, r, m, n=60, closed=False):
    return wire(spline(ctrl, n, closed), r, m, closed)


def ring(x, y, r, t, m, z=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=t, location=(x, y, z), rotation=rot, major_segments=96, minor_segments=16)
    o = bpy.context.object
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def bicycle():
    reset(860, 600, 9.4, 36, sky=0.6)
    dark, metal, paint = gray(0.03, 0.6), METAL(), SPOT(0.3)
    for x in (-2.55, 2.55):
        ring(x, -0.9, 1.62, 0.13, dark)
        ring(x, -0.9, 1.45, 0.05, metal)
        turned([(0.17, -0.12), (0.17, 0.12)], metal, (x, -0.9, 0))
        for i in range(14):
            a = i * math.pi / 7
            wire([(x, -0.9, 0), (x + 1.44 * math.cos(a), -0.9 + 1.44 * math.sin(a), 0)], 0.018, metal)
    b, s, h, r, f = (-0.35, -0.95), (-1.0, 1.05), (1.75, 1.15), (-2.55, -0.9), (2.55, -0.9)
    for p, q, w in ((b, s, 0.12), (s, h, 0.12), (b, (1.86, 0.82), 0.13), (r, s, 0.08), (r, b, 0.08)):
        wire([(*p, 0.1), (*q, 0.1)], w, paint)
    tube([(1.62, 1.55, 0.1), (1.86, 0.82, 0.1), (2.2, -0.2, 0.1), (*f, 0.1)], 0.1, paint)
    wire([(*s, 0.1), (-1.14, 1.55, 0.1)], 0.07, metal)
    tube([(-1.75, 1.72, 0.12), (-1.3, 1.68, 0.14), (-0.75, 1.62, 0.12), (-0.45, 1.6, 0.1)], 0.17, dark)
    tube([(1.62, 1.55, 0.1), (1.56, 1.85, 0.1), (1.9, 2.05, 0.15), (2.35, 1.95, 0.2), (2.4, 1.6, 0.25), (2.05, 1.45, 0.25)], 0.075, metal)
    ring(-0.35, -0.95, 0.42, 0.06, metal, 0.25)
    wire([(-0.35, -0.95, 0.3), (0.12, -1.6, 0.3)], 0.06, metal)
    slab(0.14, -1.66, 0.25, 0.7, 0.16, 0.2, dark, 0.04, 0.03)
    # a basket for the bread
    for i in range(6):
        wire([(2.45 + i * 0.27, 1.75, 0.3), (2.55 + i * 0.21, 0.95, 0.3)], 0.04, gray(0.5))
    for y, w in ((1.75, 0.74), (1.35, 0.68), (0.95, 0.60)):
        wire([(3.1 - w, y, 0.32), (3.1 + w, y, 0.32)], 0.05, gray(0.5))
    shot(f"{OUT}/st-bike.png")


def coffee():
    s = reset(760, 640, 7.4, 48, sky=0.75, tilt=math.radians(62))
    s.camera.location = (0, -53.0, 29.5)
    china, brew, paint = gray(0.85, 0.25), gray(0.05, 0.2), SPOT(0.4)
    turned([(1.0, 0), (1.2, 0.1), (2.4, 0.3), (3.0, 0.62), (3.05, 0.7), (2.9, 0.7), (2.2, 0.42), (0.8, 0.26)], paint)
    out = [(0.75, 0.3), (1.1, 0.4), (1.6, 1.0), (1.85, 1.8), (1.95, 2.5)]
    turned(out + [(r - 0.12, z) for r, z in reversed(out[1:])] + [(0.6, 0.55)], china)
    turned([(0.05, 2.0), (1.76, 2.0), (1.77, 2.1), (0.05, 2.14)], brew)
    o = tube([(1.75, 0, 2.2), (2.5, 0, 2.35), (2.85, 0, 1.75), (2.45, 0, 1.15), (1.55, 0, 1.0)], 0.15, china)
    # a leaf poured in milk
    for i in range(4):
        q = 0.9 - i * 0.24
        tube([(-q, 0.5 - i * 0.42, 2.17), (0, 0.15 - i * 0.42, 2.18), (q, 0.5 - i * 0.42, 2.17)], 0.07, gray(0.95))
    shot(f"{OUT}/st-coffee.png")


def dice():
    s = reset(720, 640, 7.6, 48, sky=0.6, tilt=math.radians(56))
    s.camera.location = (0.3, -48.6, 34.6)
    white, pip, paint = gray(0.88, 0.35), gray(0.03, 0.4), SPOT(0.35)
    faces = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 5: [(-1, 1), (1, 1), (0, 0), (-1, -1), (1, -1)], 6: [(-1, 1), (1, 1), (-1, 0), (1, 0), (-1, -1), (1, -1)]}
    for x, y, z, a, top, fr, sd in ((-1.45, -0.2, 0, 0.5, 5, 3, 1), (0.75, 1.3, 0, -0.35, 6, 2, 5)):
        root = bpy.data.objects.new("d", None)
        link(root)
        parts = [slab(0, 0, 0, 2.2, 2.2, 2.2, white, 0.25, 0.22, 6)]
        for n, place in ((top, lambda u, v: (u, v, 2.19)), (fr, lambda u, v: (u, -1.09, 1.1 + v)), (sd, lambda u, v: (1.09, u, 1.1 + v)), (sd, lambda u, v: (-1.09, u, 1.1 + v))):
            for u, v in faces[n]:
                bpy.ops.mesh.primitive_uv_sphere_add(radius=0.21, location=place(u * 0.6, v * 0.6))
                o = bpy.context.object
                o.data.materials.append(pip)
                parts.append(o)
        for o in parts:
            o.parent = root
        root.location, root.rotation_euler = (x, y, z), (0, 0, a)
    turned([(0.95, 0), (0.95, 0.22), (0.72, 0.42), (0.5, 0.7), (0.34, 1.35), (0.34, 1.6), (0.52, 1.7), (0.36, 1.82), (0.60, 2.2), (0.62, 2.45), (0.45, 2.78), (0.05, 2.92)], paint, (2.0, -1.5, 0))
    shot(f"{OUT}/st-dice.png")


def pot():
    s = reset(800, 640, 8.4, 48, sky=0.6, tilt=math.radians(74))
    s.camera.location = (0, -57.6, 18.4)
    paint, metal, dark = SPOT(0.22), METAL(), gray(0.05, 0.4)
    turned([(2.1, 0), (2.5, 0.15), (2.62, 0.6), (2.62, 2.5), (2.75, 2.6), (2.6, 2.66)], paint)
    turned([(2.66, 2.66), (2.6, 2.82), (1.9, 3.2), (0.9, 3.45), (0.2, 3.5)], paint)
    turned([(0.2, 3.5), (0.18, 3.72), (0.45, 3.85), (0.48, 4.05), (0.3, 4.2), (0.05, 4.22)], dark)
    for d in (-1, 1):
        tube([(d * 2.5, 0, 2.15), (d * 3.2, -0.05, 2.25), (d * 3.45, -0.1, 1.95), (d * 3.2, -0.05, 1.62), (d * 2.5, 0, 1.6)], 0.17, dark)
    for x, y in ((-0.9, 5.1), (0.0, 5.3), (0.9, 5.1)):
        tube([(x, 0, y - 0.4), (x + 0.22, 0, y), (x - 0.2, 0, y + 0.45), (x + 0.05, 0, y + 0.9)], 0.075, gray(0.35))
    shot(f"{OUT}/st-pot.png")


def book():
    s = reset(820, 620, 8.8, 48, sky=0.7, tilt=math.radians(38))
    s.camera.location = (0, -36.9, 47.3)
    leaf, paint, ink = gray(0.9, 0.8), SPOT(0.6), gray(0.25, 0.8)
    slab(0, 0, -0.2, 7.7, 5.1, 0.16, paint, 0.12, 0.05)
    n = 26
    for sd in (-1, 1):
        for k in range(4):
            pr = [(sd * 3.55 * i / n, 0.10 + (0.85 - k * 0.16) * math.sin(math.pi * (i / n) ** 0.55) * (1 - 0.35 * i / n) + 0.1 * (3 - k)) for i in range(n + 1)]
            me = bpy.data.meshes.new("leaf")
            h = 2.4 - 0.02 * k
            me.from_pydata([(x, y, z) for x, z in pr for y in (-h, h)], [], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)])
            o = link(bpy.data.objects.new("leaf", me), leaf)
            o.modifiers.new("t", "SOLIDIFY").thickness = 0.05
            for p in me.polygons:
                p.use_smooth = True
        z = lambda x: 0.46 + 0.85 * math.sin(math.pi * (abs(x) / 3.55) ** 0.55) * (1 - 0.35 * abs(x) / 3.55)
        for r in range(9):
            a, b = 0.55, 3.15 if r % 4 != 3 else 2.2
            wire([(sd * (a + (b - a) * i / 14), 1.75 - r * 0.42, z(a + (b - a) * i / 14)) for i in range(15)], 0.045, ink)
    o = slab(0.9, -2.5, 1.12, 0.42, 1.5, 0.04, paint, 0.02, 0.01)
    shot(f"{OUT}/st-book.png")


def guitar():
    reset(620, 1000, 6.2, 40, sky=0.6)
    top, edge, neck, dark, metal = SPOT(0.3), gray(0.12, 0.4), gray(0.10, 0.4), gray(0.02, 0.3), METAL()
    half = [(0, -4.6), (1.0, -4.55), (1.85, -4.0), (2.1, -3.1), (1.75, -2.25), (1.32, -1.65), (1.42, -1.05), (1.62, -0.45), (1.4, 0.1), (0.8, 0.42), (0, 0.45)]
    c = spline([(x, y, 0) for x, y in half + [(-x, y) for x, y in reversed(half[1:-1])]], 160, True)[:-1]
    prism([(x, y) for x, y, _ in c], 0.5, edge, 0.06, 3)
    prism([(x * 0.955, -2.05 + (y + 2.05) * 0.965) for x, y, _ in c], 0.03, top, 0.0, 1, (0, 0, 0.5))
    turned([(0.72, 0), (0.72, 0.03)], gray(0.9), (0, -1.15, 0.53))
    turned([(0.60, 0), (0.60, 0.05)], dark, (0, -1.15, 0.53))
    slab(0, 1.35, 0.5, 0.62, 5.6, 0.16, neck, 0.03, 0.02)
    slab(0, 4.65, 0.45, 0.95, 1.35, 0.16, edge, 0.12, 0.04)
    slab(0, -3.25, 0.53, 1.5, 0.3, 0.14, dark, 0.05, 0.03)
    for i in range(10):
        slab(0, 3.8 - 0.45 * i * (1 - i * 0.018), 0.66, 0.6, 0.035, 0.02, metal, 0.01, 0)
    for i in range(5):
        x = -0.2 + 0.1 * i
        wire([(x * 1.3, -3.2, 0.72), (x, 4.2, 0.72)], 0.014, metal)
    for y in (4.3, 4.7, 5.1):
        for d in (-1, 1):
            turned([(0.12, 0), (0.12, 0.1)], metal, (d * 0.66, y, 0.55))
            wire([(d * 0.4, y, 0.55), (d * 0.66, y, 0.55)], 0.04, metal)
    shot(f"{OUT}/st-guitar.png")


def gamepad():
    reset(820, 600, 8.8, 40, sky=0.6)
    shell, dark, light, paint = SPOT(0.35), gray(0.03, 0.4), gray(0.85, 0.4), gray(0.25, 0.4)
    half = [(0, 1.55), (1.4, 1.6), (2.6, 1.75), (3.5, 1.2), (4.0, -0.4), (4.05, -1.9), (3.4, -2.5), (2.6, -2.0), (1.9, -1.0), (0.9, -0.72), (0, -0.7)]
    c = spline([(x, y, 0) for x, y in half + [(-x, y) for x, y in reversed(half[1:-1])]], 160, True)[:-1]
    prism([(x, y) for x, y, _ in c], 0.9, shell, 0.28, 6)
    for w, h in ((1.35, 0.44), (0.44, 1.35)):
        slab(-2.3, 0.55, 0.85, w, h, 0.22, dark, 0.06, 0.05)
    for x, y, m in ((2.3, 1.1, dark), (2.3, 0.0, light), (1.75, 0.55, light), (2.85, 0.55, dark)):
        turned([(0.27, 0), (0.27, 0.16), (0.18, 0.22)], m, (x, y, 0.88))
    for x in (-1.0, 1.0):
        turned([(0.62, 0), (0.62, 0.12)], paint, (x, -0.25, 0.85))
        turned([(0.44, 0), (0.44, 0.4), (0.30, 0.46)], dark, (x, -0.25, 0.9))
    for x in (-0.35, 0.35):
        slab(x, 0.95, 0.88, 0.42, 0.18, 0.08, dark, 0.08, 0.02, rot=0.4)
    shot(f"{OUT}/st-gamepad.png")


def shoe():
    """A walking boot seen from the side."""
    reset(800, 660, 8.4, 40, sky=0.6)
    skin, sole, dark, light = SPOT(0.7), gray(0.80, 0.7), gray(0.06, 0.7), gray(0.9, 0.7)
    up = spline([(-2.6, -1.5, 0), (-2.85, -0.4, 0), (-2.55, 0.9, 0), (-2.75, 2.3, 0), (-1.6, 2.55, 0), (-0.55, 2.35, 0), (-0.25, 1.2, 0), (0.6, 0.25, 0), (1.9, -0.15, 0), (3.0, -0.55, 0), (3.3, -1.5, 0)], 90)
    prism([(x, y) for x, y, _ in up][::-1], 1.7, skin, 0.42, 8)
    prism([(x, y) for x, y in [(-3.0, -1.35), (-3.0, -2.35), (-1.0, -2.35), (-0.8, -2.12), (0.1, -2.12), (0.3, -2.35), (3.1, -2.35), (3.65, -1.85), (3.55, -1.35)]], 2.0, sole, 0.12, 4, (0, 0, -0.15))
    for i in range(12):
        slab(-2.8 + i * 0.55, -2.3, 1.75, 0.16, 0.22, 0.14, dark, 0.02, 0.01)
    tube([(-2.65, 2.35, 1.2), (-1.6, 2.62, 1.5), (-0.6, 2.42, 1.2)], 0.24, dark)
    tube([(1.75, -1.35, 1.78), (1.95, -0.7, 1.72), (2.5, -0.42, 1.45)], 0.05, dark)
    tube([(-2.7, -0.6, 1.5), (-1.7, -0.35, 1.78), (-1.2, -1.35, 1.78)], 0.05, dark)
    for i in range(6):
        x, y = -0.35 + i * 0.13 + max(0, i - 2) * 0.22, 2.0 - i * 0.40
        tube([(x + 0.05, y + 0.06, 1.35), (x - 0.35, y - 0.10, 1.80), (x - 0.75, y - 0.22, 1.76)], 0.065, light)
        turned([(0.10, 0), (0.10, 0.06)], METAL(), (x - 0.78, y - 0.23, 1.72))
    tube([(-0.55, 2.0, 1.8), (-0.05, 2.45, 1.95), (0.35, 2.1, 1.95), (-0.45, 1.9, 1.9)], 0.055, light)
    tube([(-0.5, 1.95, 1.85), (0.2, 1.5, 2.0), (0.45, 1.0, 1.95)], 0.055, light)
    shot(f"{OUT}/st-shoe.png")


def spot(name, size, col, **k):
    """Print one render: grey becomes dots of ink, the green parts get their flat colour underneath."""
    im = O(name).convert("RGBA").resize(size, Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    on = gaussian_filter(np.clip((g - np.maximum(r, b)) / 26 - 0.25, 0, 1) * (a[..., 3] > 100), 0.8)
    # how light the painted part is, as if it had been grey
    lum = np.where(on > 0.3, np.clip(g * 1.12 + 26, 0, 255), a[..., :3].mean(-1))
    grey = Image.fromarray(np.dstack([lum, lum, lum, a[..., 3]]).astype(np.uint8), "RGBA")
    tint = lambda h, w: np.array(CREAM, np.float32) * (1 - on[..., None]) + np.array(col, np.float32) * on[..., None]
    return halftone(grey, size, tint=tint, **k)


def mountain():
    """Three torn sheets: a far ridge, a near one with snow, and a paper sun."""
    w, h = 660, 480
    x = np.arange(w)
    def ridge(peaks, base, seed):
        y = np.full(w, base, np.float32)
        for px, py, sl in peaks:
            y = np.minimum(y, py + np.abs(x - px) * sl)
        return y + 6 * field(1, w, 9, seed)[0] + 3 * field(1, w, 3, seed + 1)[0]
    yy = np.mgrid[0:h, 0:w][0]
    far, near = ridge([(180, 170, 0.75), (330, 230, 0.8)], 400, 3), ridge([(430, 76, 0.98), (560, 220, 0.9), (250, 270, 0.85)], 420, 5)
    floor = 440 + 6 * field(1, w, 20, 9)[0]
    inside = lambda top, l, r: (yy > top) & (yy < floor) & (x > l) & (x < r)
    # a slope is light on the left and dark on the right of its ridge
    rough = field(h, w, 5, 11) * 0.10 + field(h, w, 18, 12) * 0.16 + field(h, w, 46, 13) * 0.10
    def rock(peak, tone):
        side = np.tanh((x[None, :] - peak - 26 * field(h, w, 30, 14)) / 16)
        g = np.clip(tone - 0.24 * side + rough, 0.05, 0.97)
        return np.dstack([g * 255] * 3 + [np.full((h, w), 255.0)]).astype(np.uint8)
    base = Image.new("RGBA", (w + 40, h + 40), (0, 0, 0, 0))
    sun = cut(Image.fromarray(sheet(170, 170, YELLOW, 15, 0.035).astype(np.uint8)), np.hypot(*(np.mgrid[0:170, 0:170] - 85.0)) < 74, 0, 3, 16)
    base.alpha_composite(sun, (212, 24))
    m = inside(far, 14, 480)
    a = cut(halftone(Image.fromarray(rock(180, 0.66), "RGBA"), (w, h), tint=lambda h, w: np.tile(np.array((150, 186, 184), np.float32), (h, w, 1)))[0], m, 7, 3, 17)
    lay = lambda c, base: over(base, c.crop((c.width // 2 - w // 2 - 20, c.height // 2 - h // 2 - 20, c.width // 2 + w // 2 + 20, c.height // 2 + h // 2 + 20)))
    base = lay(a, base)
    m = inside(near, 60, 650)
    g = rock(430, 0.36)
    snow = yy < 190 + 34 * np.abs(((x / 34.0) % 2) - 1)[None, :] + 10 * field(h, w, 12, 18)
    lit = np.tanh((x[None, :] - 436) / 16) < 0
    g[..., :3] = np.where(snow[..., None], np.where(lit[..., None], 250, 172), g[..., :3])
    return lay(cut(halftone(Image.fromarray(g, "RGBA"), (w, h))[0], m, 9, 4, 19), base)


def moon():
    """A paper crescent, two stars and a small night of teal."""
    n = 520
    night = np.hypot(*(np.mgrid[0:n, 0:n] - n / 2)) < n / 2 - 16
    base = cut(Image.fromarray(sheet(n, n, (42, 72, 82), 21, 0.035).astype(np.uint8)), night, 9, 4, 22)
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    c = (np.hypot(x - 245, y - 262) < 156) & (np.hypot(x - 312, y - 226) > 138)
    cr = cut(Image.fromarray(sheet(n, n, YELLOW, 23, 0.035).astype(np.uint8)), c, 0, 3, 24)
    base = over(base, cr, ((base.width - cr.width) // 2, (base.height - cr.height) // 2))
    for sx, sy, s, seed in ((330, 170, 92, 25), (392, 300, 58, 26)):
        q = cut(Image.fromarray(sheet(s, s, (250, 240, 220), seed, 0.03).astype(np.uint8)), poly(s, star(s, 0.42, 0.2, 5, 0.86, seed)), 0, 1.6, seed)
        base = over(base, q, (sx - q.width // 2 + 20, sy - q.height // 2 + 20))
    return base


def pencil():
    """A pencil lying across a set square: drawing lessons."""
    reset(760, 700, 7.6, 40, sky=0.65)
    paint, wood, lead = SPOT(0.4), gray(0.72), gray(0.03)
    a, b, c = (-2.7, -2.3, 0), (2.5, -2.3, 0), (-2.7, 2.3, 0)
    for p, q in ((a, b), (b, c), (c, a)):
        wire([p, q], 0.24, gray(0.6, 0.3))
    for i in range(1, 12):
        x = -2.7 + i * 0.4
        wire([(x, -2.58, 0.3), (x, -2.58 + (0.42 if i % 3 == 0 else 0.26), 0.3)], 0.025, lead)
    ux, uy = math.cos(math.radians(52)), math.sin(math.radians(52))
    at = lambda d: (-0.1 + ux * d, 0.15 + uy * d, 1.5)
    wire([at(-1.0), at(2.3)], 0.36, paint)
    wire([at(2.3), at(2.65)], 0.38, METAL())
    wire([at(2.65), at(3.1)], 0.35, gray(0.5))
    for i in range(24):
        wire([at(-1.0 - i * 0.055), at(-1.0 - (i + 1.2) * 0.055)], 0.35 * (1 - (i + 0.5) / 25), wood if i < 16 else lead)
    shot(f"{OUT}/st-pencil.png")


THINGS = {"bike": (bicycle, (640, 446), RED), "coffee": (coffee, (560, 472), TEAL), "dice": (dice, (560, 498), RED), "pot": (pot, (600, 480), ORANGE), "book": (book, (600, 454), TEAL),
          "guitar": (guitar, (440, 710), ORANGE), "gamepad": (gamepad, (600, 439), YELLOW), "pencil": (pencil, (600, 552), YELLOW), "shoe": (shoe, (600, 495), (222, 152, 74))}


def main():
    names = [a for a in sys.argv[4:] if not a.startswith("-")]
    for i, (n, (job, size, col)) in enumerate(THINGS.items()):
        if names and n not in names:
            continue
        if "--skip" not in sys.argv:
            job()
        save(cut(*spot(n, size, col), 12, 5, 111 + i * 10), n, 440)
    for n, job in (("mountain", mountain), ("moon", moon)):
        if not names or n in names:
            save(job(), n, 440)


if __name__ == "__main__":
    main()
