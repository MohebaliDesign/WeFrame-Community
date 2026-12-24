"""Pre-rendered things that live on the wall: twine, pegs, knots, nails, the shelf with the album, the frame.
Usage: python props.py OUT [font=FILE] name..."""
import math
import random
import sys
import bpy
import numpy as np
from kit import *

OUT = sys.argv[1]
FONT = next((a[5:] for a in sys.argv if a.startswith("font=")), "")
P = lambda n: f"{OUT}/{n}.png"


def twine():
    """One straight piece. pack.py cuts a tile out of it whose ends meet."""
    reset(1500, 150, 30, 90, exposure=0.15)
    rope([(x, 0, 1.2) for x in np.linspace(-17, 17, 900)], 1.0, jute(), pitch=2.5, hairs=34, seed=5)
    shot(P("twine"))


# colour, darker grain, turn: birch, smoked walnut, honey pine, WeFrame yellow, dusty red, faded sage
PEGS = [((0.80, 0.655, 0.47), (0.62, 0.46, 0.29), 24), ((0.245, 0.135, 0.075), (0.11, 0.055, 0.03), -21), ((0.66, 0.44, 0.24), (0.42, 0.25, 0.12), 17),
        ((0.86, 0.60, 0.10), (0.80, 0.50, 0.07), -18), ((0.45, 0.135, 0.085), (0.33, 0.085, 0.05), 20), ((0.33, 0.37, 0.255), (0.235, 0.26, 0.17), -24)]


def peg(k):
    """A real spring peg: two wedge legs, a notch for the line, and a coil with its two arms. Turned a little to one side."""
    random.seed(k)
    reset(300, 860, 3.0, 64, exposure=0.0, sky=0.75)
    col, dark, turn = PEGS[k]
    # painted ones are rubbed smooth, bare wood shows its grain
    wood = plain("w", col, 0.55, noise=1, scale=2.6, bump=0.35, bscale=12, stretch=(0.5, 2.2, 2.2), dark=dark) if k > 2 else plain("w", col, 0.72, noise=1, scale=4.5, bump=0.45, bscale=12, stretch=(0.14, 3.2, 3.2), dark=dark)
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
    root.rotation_euler = (math.radians(-5), math.radians(turn), 0)
    root.location = (0, 0, 2)
    shot(P(f"peg-{k}"))


def binder(name="clip-0", col=(0.022, 0.021, 0.022)):
    """Binder clip. The line runs through its two wire loops, the jaws hold the paper."""
    reset(300, 860, 3.0, 64, exposure=0.05, sky=0.8)
    black, steel = plain("b", col, 0.28, 0.0, coat=0.6), plain("s", (0.74, 0.72, 0.68), 0.22, 1)
    root = bpy.data.objects.new("root", None)
    link(root)
    w = 1.12
    me = bpy.data.meshes.new("clip")
    # a folded sheet of spring steel: wide at the jaws, a flat ridge on top
    prof = [(-1.35, 0.10), (-1.28, 0.16), (-0.2, 0.55), (0.0, 0.52), (0.06, 0.42), (0.06, -0.42), (0.0, -0.52), (-0.2, -0.55), (-1.28, -0.16), (-1.35, -0.10)]
    v = [(e * w, y, z) for e in (-1, 1) for y, z in prof]
    n = len(prof)
    me.from_pydata(v, [], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)])
    o = link(bpy.data.objects.new("clip", me), black)
    m = o.modifiers.new("t", "SOLIDIFY")
    m.thickness = 0.07
    bevel(o, 0.03, 3, 20)
    o.parent = root
    wire([(-w * 1.0, -1.30, 0.17), (w * 1.0, -1.30, 0.17)], 0.085, black).parent = root
    for z, k, up in ((0.30, 1, 1.0), (-0.2, 0.9, 0.96)):
        wire(spline([(-0.62 * k, -1.2, z - 0.05), (-0.60 * k, -0.7, z + 0.13), (-0.44 * k, 0.5, z + 0.1), (-0.50 * k, 1.35 * up, z), (-0.36 * k, 1.78 * up, z), (0, 1.9 * up, z), (0.36 * k, 1.78 * up, z), (0.50 * k, 1.35 * up, z), (0.44 * k, 0.5, z + 0.1), (0.60 * k, -0.7, z + 0.13), (0.62 * k, -1.2, z - 0.05)], 120), 0.052, steel).parent = root
    root.rotation_euler = (math.radians(-6), math.radians(14), 0)
    root.location = (0, -0.75, 2)
    shot(P(name))


def safety(name="clip-1", metal=(0.80, 0.58, 0.26), cap=None):
    """A safety pin, put through the paper with the line inside it. `cap` = the colour of an enamelled head."""
    reset(300, 860, 3.0, 64, exposure=0.1, sky=0.8)
    brass = plain("b", metal, 0.25, 1, noise=0.18, scale=5)
    head = plain("h", cap, 0.3, coat=0.8) if cap else brass
    root = bpy.data.objects.new("root", None)
    link(root)
    r = 0.075
    a = math.pi
    coil = [(0.20 * math.cos(a + t), -2.35 + 0.20 * math.sin(a + t), 0.05 * t / 6.28) for t in np.linspace(0, 2 * math.pi * 1.5, 40)]
    wire(spline([(-0.30, 1.75, 0), (-0.30, 0.6, 0), (-0.27, -1.0, 0), (-0.22, -2.0, 0)] + coil + [(0.24, -2.0, 0.08), (0.36, -1.0, 0.1), (0.33, 0.6, 0.1), (0.30, 1.6, 0.06)], 260), r, brass).parent = root
    # the cap: a folded shield
    pts = [(-0.46, 1.35), (0.44, 1.35), (0.50, 1.9), (0.40, 2.38), (0.12, 2.62), (-0.14, 2.62), (-0.42, 2.38), (-0.52, 1.9)]
    c = prism(pts, 0.30, head, 0.12, 5, (0, 0, -0.12))
    c.parent = root
    d = prism([(x * 0.55, 1.98 + (y - 1.98) * 0.55) for x, y in pts], 0.06, plain("d", tuple(0.72 * c for c in cap), 0.4, coat=0.5) if cap else plain("d", tuple(0.5 * c for c in metal), 0.4, 1), 0.02, 3, (0, 0, 0.16))
    d.parent = root
    root.rotation_euler = (0, math.radians(12), math.radians(-9))
    root.location = (0, -0.05, 2)
    shot(P(name))


def paperclip(name="clip-2", coat=None):
    """A big paper clip bent over the line: bare steel, or wire in a coloured coat."""
    reset(300, 860, 3.0, 64, exposure=0.1, sky=0.85)
    steel = plain("s", coat, 0.32, coat=0.6) if coat else plain("s", (0.76, 0.74, 0.70), 0.2, 1, noise=0.12, scale=6)
    def arc(cx, cy, r, a0, a1, k=9):
        return [(cx + r * math.cos(t), cy + r * math.sin(t), 0) for t in np.linspace(a0, a1, k)]
    pi = math.pi
    q = [(0.60, -1.1, 0), (0.60, 0.8, 0)] + arc(0, 1.35, 0.60, 0, pi) + [(-0.60, 0.8, 0), (-0.60, -1.5, 0)] + arc(-0.08, -1.85, 0.52, pi, 2 * pi) + [(0.44, -1.2, 0), (0.44, 0.5, 0)] + arc(0.03, 0.85, 0.41, 0, pi) + [(-0.38, 0.4, 0), (-0.38, -1.0, 0)]
    c = spline([(x, y, 0.10 * (i / len(q))) for i, (x, y, _) in enumerate(q)], 420)
    o = wire(c, 0.092 if coat else 0.075, steel)
    o.rotation_euler = (math.radians(-4), math.radians(16), math.radians(6))
    o.location = (0, -0.1, 2)
    shot(P(name))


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


RK = 0.115


def line_in(J, z=0.5, gap=0.35):
    """The string itself, coming in from both sides and running into the knot."""
    for q, sd in (([(-4.2, 0.01, z), (-1.5, 0.02, z), (-gap, 0.03, z)], 13), ([(4.2, 0, z), (1.5, -0.01, z), (gap, -0.02, z)], 14)):
        rope(spline(q, 420), RK, J, hairs=22, seed=sd)


def wound(J, turns, w, z=0.5, r=0.21, seed=15):
    """The line laid round itself a few times and pulled tight."""
    rope([(-w + 2 * w * i / 239, r * math.sin(i / 239 * turns * 2 * math.pi), z + r * math.cos(i / 239 * turns * 2 * math.pi)) for i in range(240)], RK, J, hairs=20, seed=seed)


def knot_bow(name, double):
    """Tied the way a present is: one bow, or two when the first did not hold."""
    reset(560, 420, 5.2, 48, exposure=0.05)
    J = jute()
    line_in(J)
    sets = [(1.0, 0.0, 0.62)] + ([(0.74, 0.46, 0.80)] if double else [])
    for n, (k, tilt, z) in enumerate(sets):
        c, s = math.cos(tilt), math.sin(tilt)
        T = lambda q: [(k * (x * c - y * s), k * (x * s + y * c), z + h) for x, y, h in q]
        rope(spline(T([(0.08, -0.04, 0.1), (-0.40, 0.42, 0.2), (-0.98, 0.62, 0.18), (-1.22, 0.24, 0.1), (-0.80, -0.06, 0.12), (-0.05, 0.02, 0.16)]), 260), RK * 0.86, J, hairs=18, seed=31 + n)
        rope(spline(T([(-0.08, -0.04, 0.1), (0.42, 0.40, 0.2), (0.94, 0.68, 0.18), (1.20, 0.32, 0.1), (0.82, -0.04, 0.12), (0.05, 0.02, 0.16)]), 260), RK * 0.86, J, hairs=18, seed=36 + n)
    for q, sd in (([(0, 0, 0.6), (-0.22, -0.42, 0.62), (-0.30, -0.86, 0.5), (-0.52, -1.30, 0.42)], 33), ([(0, 0, 0.6), (0.24, -0.36, 0.62), (0.42, -0.74, 0.5), (0.50, -1.12, 0.42)], 34)):
        rope(spline(q, 220), RK * 0.86, J, hairs=22, seed=sd, fray=(0, 0.34))
    rope(spline([(-0.17, -0.14, 0.6), (-0.13, 0.17, 0.92), (0.14, 0.15, 0.95), (0.18, -0.15, 0.6)], 60), RK, J, hairs=14, seed=35)
    shot(P(name))


def knot_plain():
    """One tight overhand knot. The two ends stand up like ears."""
    reset(560, 420, 5.2, 48, exposure=0.05)
    J = jute()
    line_in(J)
    rope(spline([(-0.5, 0.02, 0.5), (-0.24, -0.20, 0.72), (0.10, -0.20, 0.86), (0.27, 0.04, 0.78), (0.08, 0.24, 0.66), (-0.20, 0.17, 0.72), (-0.22, -0.06, 0.88), (0.02, -0.02, 1.0), (0.18, 0.26, 0.9), (0.30, 0.66, 0.66)], 360), RK, J, hairs=20, seed=16, fray=(0, 0.42))
    rope(spline([(0.45, -0.02, 0.5), (0.20, 0.10, 0.6), (-0.06, 0.26, 0.72), (-0.26, 0.62, 0.6)], 240), RK, J, hairs=20, seed=17, fray=(0, 0.42))
    shot(P("knot-3"))


def knot_wound():
    """The careful repair: both ends laid side by side and wound round and round."""
    reset(560, 420, 5.2, 48, exposure=0.05)
    J = jute()
    line_in(J, gap=0.1)
    wound(J, 6.5, 0.62)
    for q, sd in (([(-0.60, -0.1, 0.5), (-0.82, -0.24, 0.55), (-1.06, -0.42, 0.45)], 18), ([(0.60, 0.1, 0.5), (0.84, 0.22, 0.55), (1.02, 0.44, 0.45)], 19)):
        rope(spline(q, 120), RK, J, hairs=20, seed=sd, fray=(0, 0.36))
    shot(P("knot-4"))


def knot_yarn():
    """Out of twine: a leftover bit of brick red yarn does the job."""
    reset(560, 420, 5.2, 48, exposure=0.05)
    J, Y = jute(), [plain(f"yarn{i}", c, 0.95, noise=0.2, scale=6, bump=0.5, bscale=40) for i, c in enumerate([(0.42, 0.10, 0.065), (0.36, 0.08, 0.05), (0.50, 0.14, 0.09)])]
    line_in(J, gap=0.0)
    r = 0.075
    rope([(-0.17 + 0.34 * i / 159, 0.185 * math.sin(i / 159 * 5 * math.pi * 2), 0.5 + 0.185 * math.cos(i / 159 * 5 * math.pi * 2)) for i in range(160)], r, Y, hairs=30, seed=51)
    for q, sd in (([(0.05, 0, 0.7), (-0.30, 0.34, 0.85), (-0.72, 0.50, 0.8), (-0.86, 0.20, 0.72), (-0.50, -0.02, 0.74), (0, 0, 0.78)], 52), ([(-0.05, 0, 0.7), (0.32, 0.32, 0.85), (0.70, 0.54, 0.8), (0.88, 0.26, 0.72), (0.52, 0, 0.74), (0, 0, 0.78)], 53)):
        rope(spline(q, 220), r, Y, hairs=30, seed=sd)
    for q, sd in (([(0, 0, 0.7), (-0.14, -0.40, 0.75), (-0.36, -0.94, 0.5)], 54), ([(0, 0, 0.7), (0.18, -0.36, 0.75), (0.26, -0.80, 0.5)], 55)):
        rope(spline(q, 180), r, Y, hairs=30, seed=sd, fray=(0, 0.25))
    rope(spline([(-0.10, -0.09, 0.7), (-0.07, 0.11, 0.92), (0.09, 0.10, 0.93), (0.11, -0.09, 0.7)], 50), r, Y, hairs=20, seed=56)
    shot(P("knot-5"))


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


def album(front=True):
    """Walnut shelf, an old leather album tied with twine, two more behind it. Without `front` the tied one is off the shelf."""
    reset(1200, 1080, 12, 40, True, exposure=0.1)
    wood = picture("shelf", P("walnut"), 0.13, P("walnut-n"), 0.5, 1.0, coat=0.12, tint=(1.3, 1.34, 1.4), rot=math.pi / 2)
    lea = picture("lea", P("leather"), 0.30, P("leather-n"), 0.5, 1.6, tint=(1.05, 0.98, 0.95), coat=0.14)
    lea2 = picture("lea2", P("leather"), 0.30, P("leather-n"), 0.55, 1.4, tint=(0.36, 0.72, 0.98))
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
    if not front:
        return shot(P("shelf"))
    d = 1.25
    book(-0.15, 6.2, 5.53, 1.35, d, lea, 0.0, brass)
    z = 1.35 + d
    J = jute()
    # twine once around the album, up and across, with a bow
    fx, fy = -0.15, base + 2.85
    rope(spline([(fx + 0.02, base - 0.05, 1.4), (fx, base - 0.04, z + 0.06), (fx, base + 0.3, z + 0.1), (fx - 0.02, base + 2.6, z + 0.1), (fx, base + 5.33, z + 0.1), (fx, base + 5.65, z + 0.04), (fx, base + 5.65, 1.4)], 420), 0.085, J, hairs=18, seed=41)
    rope(spline([(-3.35, fy, 1.5), (-3.36, fy, z + 0.04), (-3.1, fy + 0.01, z + 0.1), (0, fy, z + 0.12), (2.7, fy + 0.02, z + 0.1), (3.02, fy, z + 0.03), (3.0, fy, 1.5)], 480), 0.085, J, hairs=18, seed=42)
    bow(fx, fy, z + 0.02, 1.0, J, 0.06)
    # one old print sticking out of the pages
    white = plain("wh", (0.90, 0.86, 0.77), 0.6)
    grey = plain("gr", (0.20, 0.17, 0.14), 0.4, noise=0.75, scale=1.4, dark=(0.52, 0.46, 0.38))
    slab(-1.65, base + 5.45, 1.9, 1.7, 1.5, 0.02, white, 0.01, 0, rot=0.11)
    slab(-1.665, base + 5.4, 1.921, 1.42, 1.2, 0.005, grey, 0.005, 0, rot=0.11)
    shot(P("album"))


W, H, Y0 = 10.6, 7.0, -1.45  # outside of the frame, and how far below the middle of the picture it hangs


def bar(x, y, l, ang, m, pr, bev=0.025):
    """One mitred side of a frame. `pr` = its profile as (inward, height)."""
    n = len(pr)
    v = [(e * (l / 2 - a), -a, z) for e in (-1, 1) for a, z in pr]
    me = bpy.data.meshes.new("bar")
    me.from_pydata(v, [], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    o = link(bpy.data.objects.new("bar", me), m)
    o.location, o.rotation_euler = (x, y, 0.1), (0, 0, ang)
    me.update()
    return bevel(o, bev, 3, 20)


def ring4(y0, pr, w1, w2, bev=0.025):
    bar(0, y0 + H / 2, W, 0, w1, pr, bev)
    bar(0, y0 - H / 2, W, math.pi, w1, pr, bev)
    bar(-W / 2, y0, H, math.pi / 2, w2, pr, bev)
    bar(W / 2, y0, H, -math.pi / 2, w2, pr, bev)


def woods():
    k = dict(coat=0.3, tint=(1.45, 1.42, 1.42), rot=math.pi / 2)
    return picture("fr", P("walnut"), 0.16, P("walnut-n"), 0.38, 1.0, **k), picture("fr2", P("walnut"), 0.16, P("walnut-n"), 0.38, 1.0, offset=(0.4, 0.3, 0), **k)


def front(y0):
    """Deep walnut moulding, a string of gilt beads, a gilt lip and a cream mount with a bevelled window. The window stays open."""
    wood, wood2 = woods()
    gold, cream = plain("go", (0.86, 0.62, 0.26), 0.34, 1, noise=0.3, scale=5), plain("cr", (0.90, 0.865, 0.78), 0.9, bump=0.35, bscale=60)
    core = plain("co", (0.96, 0.94, 0.89), 0.85)
    ring4(y0, [(0, 0.0), (0, 0.70), (0.08, 0.86), (0.24, 0.93), (0.42, 0.88), (0.52, 0.70), (0.60, 0.62), (0.80, 0.60), (0.86, 0.50), (0.86, 0.0)], wood, wood2)
    ring4(y0, [(0.86, 0.0), (0.86, 0.54), (0.92, 0.60), (1.00, 0.54), (1.04, 0.36), (1.04, 0.0)], gold, gold)
    ring4(y0, [(1.04, 0.0), (1.04, 0.24), (1.56, 0.24), (1.56, 0.0)], cream, cream, 0)
    ring4(y0, [(1.56, 0.24), (1.62, 0.10), (1.62, 0.0), (1.56, 0.0)], core, core, 0)
    a = 0.70  # beads sit in the hollow of the moulding
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=0.088)
    ball = bpy.context.object
    for p in ball.data.polygons:
        p.use_smooth = True
    ball.data.materials.append(gold)
    ball.location = (0, 0, -9)
    bw, bh = W - 2 * a, H - 2 * a
    nx, ny = round(bw / 0.205), round(bh / 0.205)
    at = [(-bw / 2 + i * bw / nx, s * bh / 2) for i in range(nx + 1) for s in (-1, 1)] + [(s * bw / 2, -bh / 2 + i * bh / ny) for i in range(1, ny) for s in (-1, 1)]
    for x, y in at:
        o = ball.copy()
        o.location = (x, y0 + y, 0.74)
        bpy.context.scene.collection.objects.link(o)
    # a leaf on each corner
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * (W / 2 - 0.36), y0 + sy * (H / 2 - 0.36))
            for t, l in ((0.0, 0.92), (math.pi / 2, 0.92), (math.pi / 4, 0.62)):
                q = [(0, -0.05), (0.18, -0.14), (0.5, -0.12), (1, 0), (0.5, 0.12), (0.18, 0.14), (0, 0.05)]
                o = prism([(x * l, y) for x, y in q], 0.12, gold, 0.045, 4, (*c, 0.93), (0, 0, 0))
                o.rotation_euler = (0, 0, math.atan2(-sy * math.sin(t), -sx * math.cos(t)))
            turned([(0.15, 0), (0.15, 0.1), (0.09, 0.19), (0.02, 0.2)], gold, (*c, 0.95))
    # a brass plate with the name
    slab(0, y0 - H / 2 + 0.30, 1.0, 2.5, 0.46, 0.06, gold, 0.06, 0.025)
    for x in (-1.12, 1.12):
        turned([(0.045, 0), (0.045, 0.03), (0.02, 0.04)], plain("sc", (0.45, 0.30, 0.12), 0.4, 1), (x, y0 - H / 2 + 0.30, 1.06))
    if FONT:
        t = bpy.data.curves.new("name", "FONT")
        t.body, t.size, t.align_x, t.align_y, t.extrude = "we frame", 0.36, "CENTER", "CENTER", 0.004
        t.font = bpy.data.fonts.load(FONT)
        o = link(bpy.data.objects.new("name", t), plain("ink", (0.07, 0.035, 0.015), 0.6))
        o.location = (0, y0 - H / 2 + 0.30, 1.063)
    return gold


def hook(y):
    iron = plain("i", (0.23, 0.205, 0.185), 0.5, 0.9, noise=0.6, scale=4, bump=0.35, bscale=7, dark=(0.12, 0.075, 0.05))
    turned([(0.10, 0), (0.10, 0.72), (0.26, 0.76), (0.29, 0.83), (0.22, 0.92), (0.05, 0.95)], iron, (0, y, 0.05), (math.radians(8), math.radians(-6), 0))


def frame():
    """The frame on the wall, hanging from twine over a nail."""
    reset(1320, 1080, 13.2, 48, True, exposure=0.12)
    front(Y0)
    J, top = jute(), Y0 + H / 2 + 1.75
    for s in (-1, 1):
        rope(spline([(s * 3.9, Y0 + H / 2 - 0.35, 0.2), (s * 3.6, Y0 + H / 2 + 0.02, 0.3), (s * 1.8, Y0 + H / 2 + 0.92, 0.36), (s * 0.12, top + 0.06, 0.42), (0, top + 0.13, 0.44)], 300), 0.085, J, hairs=18, seed=50 + s)
    hook(top + 0.02)
    shot(P("frame"))


def frame_nail():
    """What is left on the wall when the frame is taken down."""
    reset(1320, 1080, 13.2, 48, True, exposure=0.12)
    hook(Y0 + H / 2 + 1.77)
    shot(P("frame-nail"))


def frame_front():
    """The frame in the hand, without the wall. Its string is drawn live by the page, so it is left out here."""
    reset(1320, 1080, 13.2, 48, exposure=0.12)
    front(Y0)
    shot(P("frame-front"))


def frame_back():
    """The frame turned round: bare wood, brass rings with the ends of the twine, and an open middle where the board sits."""
    reset(1320, 1080, 13.2, 48, exposure=0.12)
    k = dict(tint=(2.5, 2.55, 2.5), rot=math.pi / 2)
    wood, wood2 = picture("b1", P("walnut"), 0.13, P("walnut-n"), 0.75, 0.8, **k), picture("b2", P("walnut"), 0.13, P("walnut-n"), 0.75, 0.8, offset=(0.3, 0.6, 0), **k)
    ring4(Y0, [(0, 0.0), (0, 0.50), (0.80, 0.50), (0.80, 0.0)], wood, wood2, 0.03)
    ring4(Y0, [(0.80, 0.0), (0.80, 0.14), (1.05, 0.14), (1.05, 0.0)], wood, wood2, 0.01)
    brass, J = plain("br", (0.70, 0.50, 0.22), 0.35, 1, noise=0.3, scale=5), jute()
    for s in (-1, 1):
        x, y = s * 3.9, Y0 + H / 2 - 0.42
        slab(x, y - 0.1, 0.6, 0.34, 0.5, 0.05, brass, 0.08, 0.02)
        turned([(0.07, 0), (0.07, 0.05), (0.03, 0.07)], brass, (x, y - 0.2, 0.65))
        wire([(x + 0.2 * math.cos(a), y + 0.2 + 0.2 * math.sin(a), 0.70) for a in np.linspace(0, 6.283, 30)], 0.04, brass)
        rope(spline([(x + s * 0.05, y + 0.12, 0.6), (x - s * 0.02, y + 0.32, 0.82), (x - s * 0.16, y + 0.50, 0.80)], 60), 0.085, J, hairs=18, seed=60 + s)
        for i in range(3):
            rope([(x - s * 0.10 + 0.05 * math.cos(a) - s * 0.09 * i, y + 0.42 + i * 0.08 + 0.13 * math.sin(a), 0.78 + 0.1 * math.cos(a)) for a in np.linspace(0, 6.283, 24)], 0.06, J, hairs=8, seed=70 + i)
    shot(P("frame-back"))


def turnbutton():
    """The little brass tongue that keeps the board in. The page turns it aside."""
    reset(320, 120, 1.6, 64, exposure=0.1)
    brass = plain("br", (0.74, 0.54, 0.25), 0.33, 1, noise=0.3, scale=5)
    slab(0, 0, 0, 1.4, 0.32, 0.06, brass, 0.15, 0.025)
    slab(0.35, 0, 0.04, 0.6, 0.2, 0.05, brass, 0.09, 0.025)
    turned([(0.11, 0), (0.11, 0.06), (0.05, 0.1)], plain("s", (0.70, 0.66, 0.60), 0.3, 1), (-0.42, 0, 0.05))
    slab(-0.42, 0, 0.145, 0.17, 0.03, 0.01, plain("k", (0.05, 0.04, 0.03), 0.6), 0.005, 0, rot=0.6)
    shot(P("turnbutton"))


JOBS = {"shelf": lambda: album(False), "binder": binder, "safety": safety, "paperclip": paperclip,
        "binder-red": lambda: binder("clip-3", (0.36, 0.075, 0.045)), "binder-mustard": lambda: binder("clip-4", (0.62, 0.37, 0.05)),
        "safety-steel": lambda: safety("clip-5", (0.72, 0.71, 0.70)), "safety-red": lambda: safety("clip-6", (0.72, 0.71, 0.70), (0.42, 0.09, 0.06)), "safety-teal": lambda: safety("clip-7", (0.80, 0.58, 0.26), (0.075, 0.235, 0.245)),
        "paperclip-red": lambda: paperclip("clip-8", (0.44, 0.10, 0.06)), "paperclip-teal": lambda: paperclip("clip-9", (0.09, 0.25, 0.27)), "paperclip-yellow": lambda: paperclip("clip-10", (0.70, 0.45, 0.06)),
        "knot-1": lambda: knot_bow("knot-1", False), "knot-2": lambda: knot_bow("knot-2", True), "knot-3": knot_plain, "knot-4": knot_wound, "knot-5": knot_yarn, "frame_nail": frame_nail, "frame_front": frame_front, "frame_back": frame_back, "turnbutton": turnbutton, "twine": twine, "nail": nail, "knot": knot, "fray": fray, "album": album, "frame": frame, **{f"peg{k}": (lambda k=k: peg(k)) for k in range(6)}}
for a in sys.argv[2:]:
    if a in JOBS:
        JOBS[a]()
