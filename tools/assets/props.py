"""Pre-rendered things that live on the wall: twine, pegs, knots, nails, the shelf with the album, the frame.
Usage: python props.py OUT name..."""
import math
import random
import sys
import bpy
import numpy as np
from kit import *

OUT = sys.argv[1]
P = lambda n: f"{OUT}/{n}.png"


def twine():
    """One straight piece. pack.py cuts a tile out of it whose ends meet."""
    reset(1500, 150, 30, 90, exposure=0.15)
    rope([(x, 0, 1.2) for x in np.linspace(-17, 17, 900)], 1.0, jute(), pitch=2.5, hairs=34, seed=5)
    shot(P("twine"))


def peg(k):
    """A real spring peg: two wedge legs, a notch for the line, and a coil with its two arms. Turned a little to one side."""
    random.seed(k)
    reset(300, 860, 3.0, 80, exposure=0.0, sky=0.75)
    tone = [(1.0, 0.98, 0.94), (0.86, 0.80, 0.74), (1.06, 1.0, 0.92)][k]
    wood = plain("w", tuple(a * b for a, b in zip((0.66, 0.455, 0.265), tone)), 0.72, noise=1, scale=4.5, bump=0.45, bscale=12,
                 stretch=(0.14, 3.2, 3.2), dark=tuple(a * b for a, b in zip((0.42, 0.255, 0.125), tone)))
    steel = plain("s", (0.62, 0.59, 0.54), 0.33, 1, noise=0.45, scale=6)
    root = bpy.data.objects.new("root", None)
    link(root)
    L, W = 7.4, 1.05
    for side in (1, -1):
        # profile: x = along the peg (jaw at -), y = away from the middle plane
        prof = [(-3.7, 0.05), (-3.55, 0.0), (-2.75, 0.0), (-2.6, 0.13), (-2.35, 0.16), (-2.1, 0.13), (-1.95, 0.0), (-0.62, 0.02), (-0.5, 0.17), (-0.25, 0.2), (0.0, 0.17), (0.12, 0.04),
                (0.5, 0.05), (3.7, 0.50), (3.7, 0.86), (0.42, 0.80), (0.36, 0.71), (0.12, 0.71), (0.06, 0.80), (-3.2, 0.80), (-3.7, 0.52)]
        o = prism([(x, y * side) for x, y in (prof if side > 0 else reversed(prof))], W, wood, 0.035, 3)
        o.rotation_euler = (math.pi / 2, 0, math.pi / 2)
        # prism space (along, away, width) -> peg space (width, along, away)
        o.matrix_world = Matrix(((0, 0, 1, -W / 2), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        o.parent = root
    r = 0.075
    for s in (-1, 1):
        c = [(s * (W / 2 + 0.07 + 0.012 * i / 10), -0.25 + 0.21 * math.cos(i / 9 * 2 * math.pi), 0.21 * math.sin(i / 9 * 2 * math.pi)) for i in range(0, 28)]
        wire(c, r, steel).parent = root
    for z, s in ((0.76, 1), (-0.76, -1)):
        x = W / 2 + 0.09
        wire(spline([(-x, -0.1, 0.2 * s), (-x, 0.18, z * 0.75), (-x + 0.05, 0.24, z), (x - 0.05, 0.24, z), (x, 0.18, z * 0.75), (x, -0.1, 0.2 * s)], 60), r, steel).parent = root
    root.rotation_euler = (math.radians(-5), math.radians([24, -21, 17][k]), 0)
    root.location = (0, 0, 2)
    shot(P(f"peg-{k}"))


def nail():
    """Old iron nail with the end of the twine wound and tied around it. The line leaves to the right."""
    reset(480, 480, 4.4, 64, exposure=0.05)
    iron = plain("i", (0.23, 0.205, 0.185), 0.5, 0.9, noise=0.6, scale=4, bump=0.35, bscale=7, dark=(0.12, 0.075, 0.05))
    turned([(0.09, 0), (0.09, 1.02), (0.19, 1.06), (0.215, 1.11), (0.18, 1.17), (0.05, 1.2)], iron, (0, 0, 0.05), (math.radians(6), math.radians(4), 0))
    R, J = 0.105, jute()
    loop = [(0.235 * math.cos(a), 0.235 * math.sin(a), 0.42 + 0.068 * a / 1.5) for a in np.linspace(0.4, 0.4 + 2 * math.pi * 2.6, 40)]
    rope(spline([(4.2, -0.22, 0.45), (1.6, -0.12, 0.5), (0.6, 0.12, 0.5)] + loop, 520), R, J, hairs=20, seed=2)
    rope(spline([(0.20, -0.1, 0.62), (0.42, 0.14, 0.72), (0.62, 0.02, 0.62), (0.55, -0.24, 0.6), (0.36, -0.2, 0.74), (0.42, -0.55, 0.62), (0.34, -1.05, 0.5), (0.5, -1.5, 0.42)], 320), R, J, hairs=26, seed=3, fray=(0, 0.42))
    shot(P("nail"))


def knot():
    """Two torn ends tied together: a square knot with two open tails."""
    reset(560, 420, 5.2, 64, exposure=0.05)
    R, J = 0.115, jute()
    a = [(-4.2, 0.02, 0.5), (-1.5, 0.03, 0.5), (-0.62, 0.17, 0.45), (-0.12, 0.23, 0.72), (0.27, 0.05, 0.82), (0.2, -0.2, 0.55), (-0.1, -0.24, 0.38), (-0.36, -0.1, 0.56), (-0.52, 0.14, 0.86), (-0.62, 0.5, 0.74), (-0.95, 0.86, 0.5)]
    b = [(4.2, 0.0, 0.5), (1.5, -0.01, 0.5), (0.62, -0.17, 0.45), (0.12, -0.23, 0.74), (-0.27, -0.04, 0.80), (-0.2, 0.2, 0.52), (0.1, 0.25, 0.36), (0.38, 0.1, 0.56), (0.54, -0.14, 0.88), (0.66, -0.55, 0.74), (0.86, -1.08, 0.45)]
    rope(spline(a, 460), R, J, hairs=24, seed=11, fray=(0, 0.5))
    rope(spline(b, 460), R, J, hairs=24, seed=12, fray=(0, 0.5))
    shot(P("knot"))


def fray():
    """A torn end. The line comes in from the left."""
    reset(360, 240, 3.6, 64, exposure=0.05)
    rope(spline([(-3, 0, 0.5), (-1, 0.0, 0.5), (0.2, -0.02, 0.5), (0.9, -0.1, 0.5)], 300), 0.115, jute(), hairs=30, seed=21, fray=(0, 1.15))
    shot(P("fray"))


def bow(cx, cy, z, k, J, tilt=0.0):
    def T(q):
        c, s = math.cos(tilt), math.sin(tilt)
        return [(cx + k * (x * c - y * s), cy + k * (x * s + y * c), z + k * h) for x, y, h in q]
    R = 0.085 * k
    rope(spline(T([(0.1, -0.05, 0.25), (-0.5, 0.45, 0.35), (-1.35, 0.7, 0.3), (-1.75, 0.25, 0.22), (-1.2, -0.12, 0.25), (-0.1, 0.02, 0.3)]), 260), R, J, hairs=20, seed=31)
    rope(spline(T([(-0.1, -0.05, 0.25), (0.5, 0.5, 0.35), (1.3, 0.78, 0.3), (1.7, 0.35, 0.22), (1.15, -0.08, 0.25), (0.1, 0.02, 0.3)]), 260), R, J, hairs=20, seed=32)
    rope(spline(T([(0, 0.0, 0.2), (-0.3, -0.5, 0.22), (-0.42, -1.2, 0.14), (-0.75, -1.9, 0.08)]), 220), R, J, hairs=24, seed=33, fray=(0, 0.3 * k))
    rope(spline(T([(0, 0.0, 0.2), (0.32, -0.45, 0.22), (0.5, -1.0, 0.14), (0.62, -1.55, 0.08)]), 200), R, J, hairs=24, seed=34, fray=(0, 0.3 * k))
    rope(spline(T([(-0.17, -0.12, 0.2), (-0.12, 0.16, 0.42), (0.14, 0.14, 0.45), (0.17, -0.14, 0.2)]), 60), R, J, hairs=16, seed=35)


def album():
    """Walnut shelf, an old leather album tied with twine, two more behind it."""
    reset(1200, 1080, 12, 40, True, exposure=0.1)
    wood = picture("shelf", P("walnut"), 0.13, P("walnut-n"), 0.5, 1.0, coat=0.12, tint=(1.3, 1.34, 1.4), rot=math.pi / 2)
    lea = picture("lea", P("leather"), 0.30, P("leather-n"), 0.5, 1.6, tint=(1.75, 1.6, 1.5), coat=0.1)
    lea2 = picture("lea2", P("leather"), 0.30, P("leather-n"), 0.55, 1.4, tint=(0.62, 0.95, 1.2))
    clo = plain("clo", (0.70, 0.60, 0.42), 0.95, noise=0.22, scale=2.4, bump=0.7, bscale=70)
    paper = plain("pap", (0.80, 0.70, 0.52), 0.95, noise=0.4, scale=9, bump=0.9, bscale=16, stretch=(14, 0.12, 14))
    brass = plain("br", (0.62, 0.44, 0.19), 0.42, 1, noise=0.4, scale=4)
    base = -3.6
    slab(0, base - 0.24, 0, 11.2, 0.48, 3.5, wood, 0.05, 0.05)
    for x in (-3.9, 3.9):
        prism([(0, 0), (0, -1.25), (0.22, -1.25), (0.5, -0.9), (0.55, -0.55), (1.2, -0.42), (2.3, -0.30), (2.6, 0)], 0.34, wood, 0.03, 3).matrix_world = Matrix(((0, 0, 1, x - 0.17), (0, 1, 0, base - 0.48), (1, 0, 0, 0), (0, 0, 0, 1)))

    def book(cx, w, h, z, d, m, lean=0.0, corner=None):
        root = bpy.data.objects.new("r", None)
        link(root)
        parts = [slab(0, h / 2, 0, w, h, 0.17, m, 0.12, 0.06), slab(0.0, h / 2, d - 0.17, w, h, 0.17, m, 0.12, 0.06), slab(-0.07, h / 2, 0.14, w - 0.34, h - 0.26, d - 0.28, paper, 0.02, 0.01)]
        parts.append(slab(w / 2 - 0.05, h / 2, 0.02, 0.36, h - 0.02, d + 0.02, m, 0.14, 0.14))
        if corner:
            for sy in (0, 1):
                pts = [(0, 0), (0.95, 0), (0, 0.95)]
                o = prism(pts, 0.05, corner, 0.02, 3)
                o.scale = (1, 1 if sy == 0 else -1, 1)
                o.location = (-w / 2 - 0.02, -0.02 if sy == 0 else h + 0.02, d - 0.03)
                parts.append(o)
        for o in parts:
            o.parent = root
        root.location, root.rotation_euler = (cx, base, z), (0, 0, lean)
        return root

    book(1.55, 5.0, 6.45, 0.25, 0.8, clo, 0.0)
    book(-2.75, 3.5, 5.85, 0.3, 0.8, lea2, 0.045)
    d = 1.25
    book(-0.15, 6.6, 5.3, 1.35, d, lea, 0.012, brass)
    z = 1.35 + d
    J = jute()
    # twine once around the album, up and across, with a bow
    fx, fy = -0.55, base + 2.55
    rope(spline([(fx + 0.02, base - 0.05, 1.4), (fx, base - 0.04, z + 0.06), (fx, base + 0.3, z + 0.1), (fx - 0.02, base + 2.6, z + 0.1), (fx, base + 5.1, z + 0.1), (fx, base + 5.42, z + 0.04), (fx, base + 5.42, 1.4)], 420), 0.085, J, hairs=18, seed=41)
    rope(spline([(-3.55, fy, 1.5), (-3.56, fy, z + 0.04), (-3.3, fy + 0.01, z + 0.1), (0, fy, z + 0.12), (2.9, fy + 0.02, z + 0.1), (3.22, fy, z + 0.03), (3.2, fy, 1.5)], 480), 0.085, J, hairs=18, seed=42)
    bow(fx, fy, z + 0.02, 1.0, J, 0.06)
    # one old print sticking out of the pages
    white = plain("wh", (0.90, 0.86, 0.77), 0.6)
    grey = plain("gr", (0.20, 0.17, 0.14), 0.4, noise=0.75, scale=1.4, dark=(0.52, 0.46, 0.38))
    slab(-1.75, base + 5.25, 1.9, 1.7, 1.5, 0.02, white, 0.01, 0, rot=0.11)
    slab(-1.765, base + 5.2, 1.921, 1.42, 1.2, 0.005, grey, 0.005, 0, rot=0.11)
    shot(P("album"))


def frame():
    """Walnut picture frame hanging from twine. The middle is left empty: the site puts its own picture there."""
    reset(1320, 1080, 13.2, 48, True, exposure=0.1)
    wood = picture("fr", P("walnut"), 0.16, P("walnut-n"), 0.42, 1.0, coat=0.25, tint=(1.3, 1.34, 1.4), rot=math.pi / 2)
    wood2 = picture("fr2", P("walnut"), 0.16, P("walnut-n"), 0.42, 1.0, coat=0.25, tint=(1.3, 1.34, 1.4), rot=math.pi / 2, offset=(0.4, 0.3, 0))
    gold = plain("go", (0.72, 0.52, 0.23), 0.38, 1, noise=0.45, scale=5)
    W, H, y0 = 10.4, 5.85, -1.5
    prof = [(0, 0.0), (0, 0.62), (0.10, 0.78), (0.34, 0.80), (0.50, 0.62), (0.62, 0.58), (0.74, 0.50), (0.80, 0.34), (0.80, 0.0)]

    def bar(x, y, l, ang, m, pr, bev=0.025):
        n = len(pr)
        v = [(e * (l / 2 - a), -a, z) for e in (-1, 1) for a, z in pr]
        me = bpy.data.meshes.new("bar")
        me.from_pydata(v, [], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
        o = link(bpy.data.objects.new("bar", me), m)
        o.location, o.rotation_euler = (x, y, 0.1), (0, 0, ang)
        me.update()
        return bevel(o, bev, 3, 20)

    for pr, w1, w2, g in ((prof, wood, wood2, 0.0), ([(0.80, 0.0), (0.80, 0.42), (0.86, 0.46), (0.93, 0.42), (0.96, 0.30), (0.96, 0.0)], gold, gold, 0.0)):
        bar(0, y0 + H / 2, W, 0, w1, pr)
        bar(0, y0 - H / 2, W, math.pi, w1, pr)
        bar(-W / 2, y0, H, math.pi / 2, w2, pr)
        bar(W / 2, y0, H, -math.pi / 2, w2, pr)
    J = jute()
    top = (0, y0 + H / 2 + 1.75, 0.42)
    for s in (-1, 1):
        rope(spline([(s * 3.9, y0 + H / 2 - 0.35, 0.2), (s * 3.6, y0 + H / 2 + 0.02, 0.3), (s * 1.8, y0 + H / 2 + 0.92, 0.36), (s * 0.12, top[1] + 0.06, 0.42), (0, top[1] + 0.13, 0.44)], 300), 0.085, J, hairs=18, seed=50 + s)
    iron = plain("i", (0.23, 0.205, 0.185), 0.5, 0.9, noise=0.6, scale=4, bump=0.35, bscale=7, dark=(0.12, 0.075, 0.05))
    turned([(0.10, 0), (0.10, 0.72), (0.26, 0.76), (0.29, 0.83), (0.22, 0.92), (0.05, 0.95)], iron, (0, top[1] + 0.02, 0.05), (math.radians(8), math.radians(-6), 0))
    shot(P("frame"))


JOBS = {"twine": twine, "nail": nail, "knot": knot, "fray": fray, "album": album, "frame": frame, **{f"peg{k}": (lambda k=k: peg(k)) for k in range(3)}}
for a in sys.argv[2:]:
    JOBS[a]()
