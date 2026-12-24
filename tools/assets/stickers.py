"""Paper cut-outs for the wall and the album. The things are modelled here, printed as halftone and cut out with a torn white edge.
Usage: python stickers.py OUT PUBLIC FONT"""
import math
import sys
import bpy
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom
from kit import *

OUT, PUBLIC, FONT = sys.argv[1:4]
INK, CREAM, YELLOW, RED = (30, 26, 24), (248, 243, 232), (246, 202, 62), (188, 52, 40)
F = lambda s: ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM)
gray = lambda v, r=0.5, **k: plain(f"g{v}{r}", (v, v, v), r, **k)


def field(h, w, lo, seed):
    """Soft noise of one feature size, about -1 to 1."""
    r = np.random.default_rng(seed).standard_normal((int(h / lo) + 4, int(w / lo) + 4))
    z = zoom(r, lo, order=3)[:h, :w]
    return (z / z.std()).astype(np.float32)


# ---- things to photograph ----
def camera():
    reset(900, 760, 9.4, 40, sky=0.5)
    body, skin, metal, dark = gray(0.10, 0.4), plain("sk", (0.05,) * 3, 0.7, bump=0.9, bscale=60), plain("me", (0.75,) * 3, 0.32, 1), gray(0.015, 0.2)
    slab(0, -0.4, 0, 8.0, 4.6, 1.6, body, 0.7, 0.12)
    slab(0, -0.7, 0.02, 7.7, 3.1, 1.66, skin, 0.3, 0.05)
    slab(0, 1.75, 0.1, 7.9, 0.95, 1.5, metal, 0.3, 0.1)
    slab(-0.1, 2.55, 0.2, 2.5, 1.0, 1.3, metal, 0.25, 0.12)
    slab(-0.1, 2.5, 1.45, 1.5, 0.5, 0.1, dark, 0.1, 0.03)
    for x, r, h in ((-3.0, 0.55, 0.4), (2.4, 0.62, 0.42), (3.4, 0.3, 0.3)):
        turned([(r, 0), (r, h), (r * 0.9, h + 0.05)], metal, (x, 2.2, 0.9), (-math.pi / 2, 0, 0))
    for r, z, m in ((2.0, 1.7, metal), (1.85, 2.2, body), (1.6, 2.7, metal), (1.45, 3.0, body)):
        turned([(r, 0), (r, 0.45), (r * 0.92, 0.5)], m, (0, -0.75, z))
    turned([(1.15, 0), (1.1, 0.1), (0.8, 0.28), (0.4, 0.36), (0.05, 0.38)], plain("gl", (0.02, 0.02, 0.03), 0.05, coat=1), (0, -0.75, 3.35))
    slab(2.9, 0.75, 1.6, 1.0, 0.6, 0.12, dark, 0.1, 0.03)
    shot(f"{OUT}/st-camera.png")


def tape():
    reset(940, 640, 10.4, 40, sky=0.6)
    b, lab, dark, metal = gray(0.16, 0.35), gray(0.86, 0.7), gray(0.02, 0.4), plain("me", (0.7,) * 3, 0.35, 1)
    slab(0, 0, 0, 9.8, 6.2, 0.9, b, 0.35, 0.08)
    slab(0, 0.45, 0.86, 8.6, 4.2, 0.08, lab, 0.25, 0.02)
    slab(0, 0.35, 0.92, 5.4, 1.7, 0.06, gray(0.28, 0.5), 0.8, 0.02)
    slab(0, 0.35, 0.96, 1.9, 0.95, 0.06, dark, 0.1, 0.02)
    for x in (-1.85, 1.85):
        turned([(0.62, 0), (0.62, 0.1), (0.40, 0.12), (0.38, 0.0)], lab, (x, 0.35, 0.96))
        for i in range(6):
            a = i * math.pi / 3
            slab(x + 0.42 * math.cos(a), 0.35 + 0.42 * math.sin(a), 1.0, 0.16, 0.1, 0.12, gray(0.9), 0.02, 0.01, rot=a)
    prism([(-3.1, -3.05), (3.1, -3.05), (2.7, -1.95), (-2.7, -1.95)], 0.2, gray(0.22, 0.4), 0.05, loc=(0, 0, 0.85))
    for x, y in ((-4.5, 2.75), (4.5, 2.75), (-4.5, -2.75), (4.5, -2.75), (0, -2.5)):
        turned([(0.17, 0), (0.17, 0.08), (0.1, 0.1)], metal, (x, y, 0.9))
    for y in (1.5, 1.95, 2.35):
        slab(0, y - 0.05, 0.95, 7.8, 0.035, 0.01, gray(0.35), 0.01, 0)
    shot(f"{OUT}/st-tape.png")


def tv():
    reset(760, 960, 9.2, 40, sky=0.55)
    wood, dark, metal = plain("wo", (0.28,) * 3, 0.45, noise=0.45, scale=2, stretch=(0.3, 6, 1)), gray(0.02, 0.3), plain("me", (0.78,) * 3, 0.3, 1)
    slab(0, 1.0, 0, 8.4, 6.6, 2.4, wood, 0.8, 0.25)
    slab(0, 1.0, 2.35, 7.7, 5.9, 0.12, dark, 0.6, 0.05)
    slab(-0.0, 1.75, 2.42, 7.0, 4.2, 0.3, metal, 1.1, 0.12)
    slab(-0.0, 1.75, 2.66, 6.5, 3.7, 0.12, gray(0.62, 0.25, coat=1), 1.0, 0.06)
    for x in (-2.7, 2.7):
        turned([(0.62, 0), (0.6, 0.35), (0.2, 0.42)], metal, (x, -1.25, 2.45))
        slab(x, -1.25, 2.9, 0.12, 0.8, 0.06, dark, 0.03, 0.01)
    for i in range(9):
        slab(-1.2 + i * 0.3, -1.25, 2.45, 0.12, 0.75, 0.05, metal, 0.03, 0.01)
    for s in (-1, 1):
        for z in (0.3, 1.9):
            wire([(s * 2.4, -2.2, z), (s * 3.5, -5.0, z + s * 0.1)], 0.10, metal)
        wire([(s * 0.25, 4.2, 1.2), (s * 2.6, 6.2, 1.2)], 0.07, metal)
    turned([(0.9, 0), (0.7, 0.45), (0.2, 0.6)], dark, (0, 4.2, 1.2), (-math.pi / 2, 0, 0))
    shot(f"{OUT}/st-tv.png")


def tea():
    """A slim-waisted glass of tea on its saucer, in colour."""
    s = reset(700, 860, 6.6, 90, sky=1.0, tilt=math.radians(74), key=1.3)
    s.camera.location = (0, -57.5, 19.0)
    s.camera.rotation_euler = (math.radians(74), 0, 0)
    china, rim = plain("ch", (0.93, 0.90, 0.84), 0.2, coat=0.7), plain("ri", (0.70, 0.17, 0.12), 0.3, coat=0.6)
    turned([(1.0, 0), (1.1, 0.12), (2.1, 0.3), (2.65, 0.62), (2.7, 0.7), (2.6, 0.7), (2.0, 0.42), (0.8, 0.26)], china, (0, 0, 0))
    bpy.ops.mesh.primitive_torus_add(major_radius=2.62, minor_radius=0.06, location=(0, 0, 0.7), major_segments=96)
    bpy.context.object.data.materials.append(rim)
    glass = bpy.data.materials.new("glass")
    glass.use_nodes = True
    b = glass.node_tree.nodes["Principled BSDF"]
    b.inputs["Transmission Weight"].default_value, b.inputs["Roughness"].default_value, b.inputs["IOR"].default_value = 1, 0.02, 1.3
    out = [(0.75, 0.35), (1.0, 0.5), (1.12, 1.2), (0.95, 2.1), (0.88, 2.6), (1.02, 3.3), (1.28, 4.3), (1.34, 4.6)]
    turned(out + [(r - 0.07, z) for r, z in reversed(out[1:])] + [(0.7, 0.55)], glass)
    brew = plain("te", (0.62, 0.13, 0.025), 0.05, coat=0.5)
    b = brew.node_tree.nodes["Principled BSDF"]
    b.inputs["Transmission Weight"].default_value = 0.35
    b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = (0.8, 0.2, 0.03, 1), 0.28
    turned([(0.72, 0.58), (0.92, 0.62), (1.03, 1.2), (0.87, 2.1), (0.80, 2.6), (0.93, 3.3), (1.13, 4.0), (0.02, 4.0)], brew)
    for x, y, r in ((1.75, -0.9, 0.3), (2.0, -0.35, 1.1)):
        slab(x, y, 0.5, 0.55, 0.55, 0.5, plain("su", (0.97, 0.95, 0.9), 0.8, bump=0.8, bscale=30), 0.06, 0.05, rot=r)
    shot(f"{OUT}/st-tea.png")


# ---- printing and cutting ----
def halftone(im, size, pitch=6.0, gain=1.15, tint=None):
    im = im.resize(size, Image.LANCZOS)
    a = np.asarray(im.convert("RGBA")).astype(np.float32) / 255
    al = a[..., 3]
    g = gaussian_filter((a[..., :3].mean(-1) * al + (1 - al)), 1.0)
    inside = al > 0.5
    lo, hi = np.percentile(g[inside], (2, 97))
    g = np.clip((g - lo) / (hi - lo), 0, 1) ** (1 / gain)
    h, w = g.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    u, v = (x + y) * 0.7071 * math.pi / pitch, (x - y) * 0.7071 * math.pi / pitch
    screen = 0.5 + 0.25 * (np.cos(u * 2) + np.cos(v * 2))
    ink = np.clip((screen - g) * 3.4 + 0.5, 0, 1)
    ink = np.clip(ink * (0.93 + 0.05 * field(h, w, 3, 5)), 0, 1)[..., None]
    base = np.array(CREAM, np.float32) if tint is None else tint(h, w)
    return Image.fromarray((base * (1 - ink) + np.array(INK, np.float32) * ink).clip(0, 255).astype(np.uint8)), inside


def cut(rgb, mask, border=13, torn=5.0, seed=1, straight=False):
    """White paper left around the picture. `torn` moves the edge about and shows the fluffy core of the sheet."""
    rgb = np.asarray(rgb.convert("RGB")).astype(np.float32)
    pad = int(border + torn * 3 + 6)
    rgb, mask = np.pad(rgb, ((pad, pad), (pad, pad), (0, 0)), constant_values=245), np.pad(mask, pad)
    h, w = mask.shape
    d = distance_transform_edt(~mask) if border else distance_transform_edt(~mask) - distance_transform_edt(mask)
    wob = torn * (0.65 * field(h, w, 26, seed) + 0.5 * field(h, w, 7, seed + 1) + 0.3 * field(h, w, 2.5, seed + 2))
    outer = np.clip(border - d + wob + 0.5, 0, 1)
    core = np.clip(border - d - 3.2 + 0.55 * wob + 0.8 * field(h, w, 5, seed + 3), 0, 1)
    sheet = np.array(CREAM, np.float32) * (1 + 0.018 * field(h, w, 2, seed + 4) + 0.012 * field(h, w, 30, seed + 5))[..., None]
    pic = np.clip(gaussian_filter(mask.astype(np.float32), 0.7) * 1.6 - 0.3, 0, 1)[..., None] if border else core[..., None]
    out = sheet * (1 - pic) + rgb * (0.985 + 0.02 * field(h, w, 3, seed + 6))[..., None] * pic
    if border:
        out *= (0.93 + 0.07 * core)[..., None]
    # light from the upper left catches the rim of the paper
    rim = gaussian_filter(outer, 1.6)
    out += ((np.roll(rim, 2, (0, 1)) - np.roll(rim, -2, (0, 1))) * -26)[..., None]
    return Image.fromarray(np.dstack([out, outer * 255]).clip(0, 255).astype(np.uint8), "RGBA")


def save(im, name, size=None):
    box = im.getchannel("A").getbbox()
    im = im.crop((box[0] - 4, box[1] - 4, box[2] + 4, box[3] + 4))
    if size:
        im.thumbnail((size, size), Image.LANCZOS)
    im.save(f"{PUBLIC}/st-{name}.webp", quality=86, method=6)
    print(name, im.size, flush=True)


def star(n, inner, rot=0.0, points=5, r=1.0, j=None):
    rng = np.random.default_rng(j) if j is not None else None
    p = []
    for i in range(points * 2):
        a, q = rot - math.pi / 2 + i * math.pi / points, (r if i % 2 == 0 else r * inner) * (1 + (rng.uniform(-0.12, 0.12) if rng else 0))
        p.append((n / 2 + n / 2 * q * math.cos(a), n / 2 + n / 2 * q * math.sin(a)))
    return p


def poly(n, pts, size=None):
    m = Image.new("L", size or (n, n), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    return np.asarray(m) > 127


def over(a, b, at=(0, 0), shade=0.35):
    """Lay cut-out b on a, with a small soft shadow."""
    s = Image.new("RGBA", a.size, (0, 0, 0, 0))
    k = b.getchannel("A").filter(ImageFilter.GaussianBlur(4)).point(lambda v: int(v * shade))
    s.paste(Image.new("RGBA", b.size, (40, 24, 10, 255)), (at[0] + 3, at[1] + 4), k)
    s.putalpha(Image.fromarray(np.minimum(np.asarray(s.getchannel("A")), np.asarray(a.getchannel("A")))))
    a = Image.alpha_composite(a, s)
    c = Image.new("RGBA", a.size, (0, 0, 0, 0))
    c.paste(b, at)
    return Image.alpha_composite(a, c)


def sheet(h, w, col, seed, rough=0.03):
    v = 1 + rough * field(h, w, 2, seed) + rough * field(h, w, 40, seed + 1)
    return (np.array(col, np.float32) * v[..., None]).clip(0, 255)


def torn_star():
    n = 620
    base = cut(Image.fromarray(sheet(n, n, (246, 238, 226), 3).astype(np.uint8)), poly(n, star(n, 0.42, 0.1, 6, 0.98, 4)), 0, 7, 11)
    # the middle layer is a page of an old Persian book: our own words, not a scan
    page = Image.fromarray(sheet(n, n, (226, 207, 172), 5).astype(np.uint8))
    d, f = ImageDraw.Draw(page), F(19)
    words = "دورهمی قاب عکس نخ گیره دیوار چای گیتار رفیق فیگما پیاده‌روی خنده عصر جمعه بازی فلافل نوار آلبوم سلام دوباره با هم".split()
    rng = np.random.default_rng(8)
    for y in range(8, n, 27):
        d.text((n - 12, y), " ".join(rng.choice(words, 16)), font=f, fill=(70, 48, 30), anchor="ra", direction="rtl")
    mid = cut(page, poly(n, star(n, 0.42, 0.12, 6, 0.70, 6)), 0, 4, 21)
    top = cut(Image.fromarray(sheet(n, n, YELLOW, 7, 0.035).astype(np.uint8)), poly(n, star(n, 0.40, 0.55, 5, 0.42, 9)), 0, 3, 31)
    a = over(base, mid, ((base.width - mid.width) // 2, (base.height - mid.height) // 2))
    return over(a, top, ((a.width - top.width) // 2, (a.height - top.height) // 2 + 6))


def crayon():
    n = 640
    pic = Image.fromarray(sheet(n, n, (222, 211, 188), 13, 0.02).astype(np.uint8))
    d = ImageDraw.Draw(pic)
    for y in range(40, n, 46):
        d.line([(0, y), (n, y + 5)], fill=(176, 170, 160), width=1)
    mask = np.zeros((n, n), bool)
    wax = np.zeros((n, n), np.float32)
    for (cx, cy, r, rot), k in zip(((215, 170, 150, 0.1), (455, 285, 165, -0.2), (205, 465, 160, 0.25)), range(3)):
        q = lambda e: [(x * e / 640 * 2 + cx - e, y * e / 640 * 2 + cy - e) for x, y in star(640, 0.47, rot, 5, 1, k)]
        mask |= poly(n, q(r * 1.16))
        shape = gaussian_filter(poly(n, q(r * 0.82)).astype(np.float32), 5) > 0.45
        wax = np.maximum(wax, shape)
    mask = gaussian_filter(mask.astype(np.float32), 7) > 0.42
    y, x = np.mgrid[0:n, 0:n]
    stroke = 0.5 + 0.5 * np.sin((x * 0.72 + y * 0.5) / 3.1 + 1.5 * field(n, n, 22, 15))
    hold = np.clip(wax * (0.72 + 0.55 * stroke + 0.34 * field(n, n, 1.7, 14) + 0.2 * field(n, n, 9, 16)), 0, 1)[..., None] * 0.94
    a = np.asarray(pic).astype(np.float32) * (1 - hold) + np.array(RED, np.float32) * hold
    return cut(Image.fromarray(a.clip(0, 255).astype(np.uint8)), mask, 0, 2.2, 41)


def flower():
    """Two pressed clovers under a strip of kraft tape."""
    w, h, k = 420, 760, 2
    im = Image.new("RGBA", (w * k, h * k), (120, 130, 80, 0))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(3)

    def stem(p, wd):
        c = spline([(*q, 0) for q in p], 160)
        for i in range(159):
            t = i / 159
            col = (int(104 + 26 * t), int(118 + 14 * math.sin(t * 9)), int(58 + 14 * t), 255)
            r = wd * (1 - 0.35 * t) * k
            d.ellipse([c[i][0] * k - r, c[i][1] * k - r, c[i][0] * k + r, c[i][1] * k + r], fill=col)

    stem([(196, 750), (200, 600), (176, 430), (172, 210)], 5)
    stem([(206, 640), (226, 480), (284, 330), (318, 268)], 4)

    def leaf(cx, cy, a, s):
        for t in (-0.75, 0, 0.75):
            q = [(cx + s * (u * math.cos(a + t) - v * math.sin(a + t)), cy + s * (u * math.sin(a + t) + v * math.cos(a + t))) for u, v in ((0, 0), (0.35, 0.2), (0.8, 0.26), (1, 0.05), (0.93, 0), (1, -0.05), (0.8, -0.26), (0.35, -0.2))]
            d.polygon([(x * k, y * k) for x, y in q], fill=(112 + int(rng.integers(-8, 12)), 128, 66, 245))
            d.line([(cx * k, cy * k), (int((cx + s * 0.92 * math.cos(a + t)) * k), int((cy + s * 0.92 * math.sin(a + t)) * k))], fill=(150, 160, 100, 255), width=2)

    leaf(184, 560, 2.7, 84)
    leaf(222, 505, -0.2, 72)

    def head(cx, cy, r):
        for ring in range(7):
            e = 1 - ring / 7.5
            for i in range(int(15 + 24 * e)):
                a = math.pi * (1.0 + (i + rng.random()) / (15 + 24 * e)) * 1.0 if ring else 2 * math.pi * rng.random()
                a = -math.pi / 2 + (a - 1.5 * math.pi) * (1.55 if ring < 4 else 1.1) if ring else a
                l, b = r * (0.45 + 0.62 * e) * rng.uniform(0.86, 1.1), r * 0.105
                tip, base = (cx + l * math.cos(a), cy + l * 0.86 * math.sin(a)), (cx + 0.12 * r * math.cos(a), cy + 0.12 * r * math.sin(a))
                nx, ny = -math.sin(a) * b, math.cos(a) * b
                m = (base[0] * 0.35 + tip[0] * 0.65, base[1] * 0.35 + tip[1] * 0.65)
                t = rng.random()
                col = tuple(int(p + (q - p) * (0.25 + 0.6 * e) + 16 * t) for p, q in zip((226, 206, 178), (206, 118, 116)))
                d.polygon([(int(x * k), int(y * k)) for x, y in (base, (m[0] + nx, m[1] + ny), tip, (m[0] - nx, m[1] - ny))], fill=(*[min(255, c) for c in col], 240), outline=(168, 96, 88, 150))

    head(172, 176, 104)
    head(322, 236, 84)
    im = im.resize((w, h), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    a[..., :3] *= (1 + 0.07 * field(h, w, 2, 1) + 0.04 * field(h, w, 14, 2))[..., None]
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA")
    tp = strip(250, 74, (206, 172, 124), 17).rotate(5, expand=True, resample=Image.BICUBIC)
    c = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    k2 = tp.getchannel("A").filter(ImageFilter.GaussianBlur(3)).point(lambda v: int(v * 0.3))
    c.paste(Image.new("RGBA", tp.size, (40, 24, 10, 255)), (76, 402), k2)
    im = Image.alpha_composite(im, c)
    c = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    c.paste(tp, (72, 396))
    return Image.alpha_composite(im, c)


def strip(w, h, col, seed):
    """A piece of paper tape: torn at both ends, straight along the sides."""
    a = sheet(h, w, col, seed, 0.022)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    a *= (1 + 0.03 * np.sin(x * 0.9 + 2 * field(h, w, 12, seed + 1)))[..., None]
    jag = 7 * field(h, w, 9, seed + 2)[:, :1] + 3 * field(h, w, 3, seed + 3)[:, :1]
    al = np.clip(x - 14 - jag, 0, 1) * np.clip(w - 14 - x + jag[::-1], 0, 1) * np.clip(y - 1 + 0.5 * field(h, w, 5, seed + 4), 0, 1) * np.clip(h - 2 - y, 0, 1)
    e = np.clip((x - 14 - jag) / 7, 0, 1) * np.clip((w - 14 - x + jag[::-1]) / 7, 0, 1)
    a += ((1 - e) * 26)[..., None]
    return Image.fromarray(np.dstack([a, al * 255]).clip(0, 255).astype(np.uint8), "RGBA")


def stamp():
    w, h, r = 460, 560, 13
    pic = Image.fromarray(sheet(h, w, (250, 245, 233), 23, 0.012).astype(np.uint8))
    d = ImageDraw.Draw(pic)
    d.rectangle([40, 40, w - 40, h - 40], fill=(216, 92, 62))
    d.rectangle([54, 54, w - 54, h - 54], outline=(250, 240, 220), width=3)
    # a line, a peg and a print, cut like lino
    y = lambda x: 176 + 30 * (1 - ((x - w / 2) / 160) ** 2)
    d.line([(x, y(x)) for x in range(56, w - 54, 4)], fill=(252, 238, 206), width=5)
    d.polygon([(146, 212), (318, 204), (326, 392), (154, 400)], fill=(252, 244, 226))
    d.polygon([(164, 230), (302, 223), (307, 344), (170, 350)], fill=(246, 202, 62))
    d.ellipse([206, 244, 266, 304], fill=(44, 62, 70))
    d.pieslice([184, 300, 292, 420], 180, 360, fill=(44, 62, 70))
    d.polygon([(163, 350), (314, 343), (316, 380), (166, 387)], fill=(252, 244, 226))
    d.rounded_rectangle([222, 166, 246, 244], 5, fill=(150, 98, 52), outline=(90, 54, 26), width=2)
    d.text((w / 2, 106), "پست دورهمی", font=F(50), fill=(252, 240, 216), anchor="mm", direction="rtl")
    d.text((w / 2, 460), "we frame", font=F(52), fill=(252, 240, 216), anchor="mm")
    a = np.asarray(pic).astype(np.float32)
    a *= (1 + 0.03 * field(h, w, 1.6, 24))[..., None]
    m = Image.new("L", (w * 2, h * 2), 255)
    md = ImageDraw.Draw(m)
    for n, horiz in ((round(w / 33), True), (round(h / 33), False)):
        L = w if horiz else h
        for i in range(n + 1):
            p = i * L / n
            for q in (0, h if horiz else w):
                cx, cy = (p, q) if horiz else (q, p)
                md.ellipse([(cx - r) * 2, (cy - r) * 2, (cx + r) * 2, (cy + r) * 2], fill=0)
    m = np.asarray(m.resize((w, h), Image.LANCZOS)).astype(np.float32)
    # postmark
    pm = Image.new("L", (w, h), 0)
    p = ImageDraw.Draw(pm)
    for rr in (104, 76):
        p.ellipse([414 - rr, 52 - rr, 414 + rr, 52 + rr], outline=255, width=5)
    for i in range(4):
        p.line([(x, 22 + i * 22 + 7 * math.sin(x / 17)) for x in range(150, 312, 3)], fill=255, width=5)
    p.text((404, 62), "۱۴۰۵", font=F(48), fill=255, anchor="mm")
    k = (np.asarray(pm).astype(np.float32) / 255 * np.clip(0.62 + 0.3 * field(h, w, 4, 25), 0, 1) * 0.7)[..., None]
    a = a * (1 - k) + np.array((34, 36, 58), np.float32) * k
    return Image.fromarray(np.dstack([a, m]).clip(0, 255).astype(np.uint8), "RGBA")


def ticket():
    w, h = 720, 300
    a = sheet(h, w, (247, 206, 84), 33, 0.02)
    pic = Image.fromarray(a.astype(np.uint8))
    d = ImageDraw.Draw(pic)
    ink = (58, 34, 22)
    d.rectangle([34, 26, w - 34, h - 26], outline=ink, width=4)
    d.rectangle([44, 36, w - 44, h - 36], outline=ink, width=2)
    for y in range(44, h - 40, 15):
        d.line([(172, y), (172, y + 7)], fill=ink, width=3)
    d.text((440, 112), "بلیت دورهمی", font=F(84), fill=ink, anchor="mm", direction="rtl")
    d.text((440, 206), "یک نفر، با هر حال و هوایی", font=F(36), fill=ink, anchor="mm", direction="rtl")
    t = Image.new("L", (h, 120), 0)
    ImageDraw.Draw(t).text((h / 2, 60), "WE FRAME", font=F(46), fill=255, anchor="mm")
    pic.paste(Image.new("RGB", (120, h), ink), (54, 0), t.rotate(90, expand=True))
    a = np.asarray(pic).astype(np.float32) * (1 + 0.035 * field(h, w, 1.6, 34))[..., None]
    m = Image.new("L", (w * 2, h * 2), 255)
    md = ImageDraw.Draw(m)
    for x in (0, w):
        for y in np.linspace(0, h, 9):
            md.ellipse([(x - 11) * 2, (y - 11) * 2, (x + 11) * 2, (y + 11) * 2], fill=0)
    m = np.asarray(m.resize((w, h), Image.LANCZOS)).astype(np.float32)
    return Image.fromarray(np.dstack([a, m]).clip(0, 255).astype(np.uint8), "RGBA")


def hello():
    """A speech bubble cut from red paper."""
    w, h = 460, 380
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([20, 16, w - 20, 286], fill=255)
    d.polygon([(118, 250), (86, 366), (216, 276)], fill=255)
    pic = Image.fromarray(sheet(h, w, (206, 74, 54), 43, 0.03).astype(np.uint8))
    ImageDraw.Draw(pic).text((w / 2, 142), "سلام!", font=F(150), fill=(252, 243, 226), anchor="mm", direction="rtl")
    return cut(pic, np.asarray(m) > 127, 11, 3.2, 51)


O = lambda n: Image.open(f"{OUT}/st-{n}.png")


def screen_tint(h, w):
    """The television is printed in two colours: its screen is warm yellow."""
    t = np.tile(np.array(CREAM, np.float32), (h, w, 1))
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([w * 0.118, h * 0.175, w * 0.882, h * 0.535], w * 0.10, fill=255)
    k = (np.asarray(m).astype(np.float32) / 255)[..., None]
    return t * (1 - k) + np.array((250, 208, 84), np.float32) * k


def label_tint(h, w):
    t = np.tile(np.array(CREAM, np.float32), (h, w, 1))
    t[int(h * 0.26):int(h * 0.62), int(w * 0.09):int(w * 0.91)] = (240, 142, 96)
    return t


def main():
    for job in (camera, tape, tv, tea):
        if "--skip" not in sys.argv:
            job()
    save(cut(*halftone(O("camera"), (620, 524)), 13, 5, 1), "camera")
    save(cut(*halftone(O("tape"), (640, 436), tint=label_tint), 13, 5, 61), "tape")
    save(cut(*halftone(O("tv"), (520, 657), tint=screen_tint), 12, 5, 71), "tv")
    t = O("tea").resize((480, 590), Image.LANCZOS)
    save(cut(t, np.asarray(t.getchannel("A")) > 90, 13, 5, 81), "tea")
    save(torn_star(), "star", 560)
    save(crayon(), "crayon", 520)
    save(flower(), "flower")
    save(stamp(), "stamp")
    save(ticket(), "ticket", 640)
    save(hello(), "hello")
    strip(420, 104, (232, 206, 160), 91).save(f"{PUBLIC}/tape-0.webp", quality=88)
    strip(420, 104, (246, 206, 96), 101).save(f"{PUBLIC}/tape-1.webp", quality=88)


if __name__ == "__main__":
    main()
