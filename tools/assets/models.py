"""Real 3D radio and cassette for the profile. 1 unit = 1 cm, front faces +Z, exported as is (x right, y up).
Matt parts get their light baked in Cycles, so the browser only adds reflections. Metal and glass stay live.
Usage: python models.py OUT radio|cassette [size] [samples]"""
import math
import random
import sys
import bpy
from kit import *

OUT = sys.argv[1]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 24
P = lambda n: f"{OUT}/{n}.png"


def apply(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    return o


def join(name, objs, pivot=(0, 0, 0)):
    for o in objs:
        apply(o)
        o.data = o.data.copy()
        # keep the picture mapping in place: bake object space into a generated attribute-free mesh
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.scene.cursor.location = pivot
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    o.name = o.data.name = name
    return o


def drop_faces(o, test):
    me = o.data
    keep = [p for p in me.polygons if not test(p)]
    v = [tuple(x.co) for x in me.vertices]
    mats, mi = list(me.materials), [p.material_index for p in keep]
    sm = [p.use_smooth for p in keep]
    n = bpy.data.meshes.new(me.name)
    n.from_pydata(v, [], [tuple(p.vertices) for p in keep])
    for m in mats:
        n.materials.append(m)
    for p, i, s in zip(n.polygons, mi, sm):
        p.material_index, p.use_smooth = i, s
    o.data = n


def unwrap(objs, margin=0.003):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name="UVMap")
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0.6, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(objs, name, kind):
    s = bpy.context.scene
    s.cycles.samples = SAMPLES
    img = bpy.data.images.new(name, SIZE, SIZE, float_buffer=False)
    for m in {m for o in objs for m in o.data.materials}:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.image = img
        n.name = "BAKE"
        m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    s.render.bake.margin = 6
    s.render.bake.use_clear = True
    if kind == "DIFFUSE":
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT", "COLOR"})
    else:
        bpy.ops.object.bake(type="AO")
    img.filepath_raw = P(name)
    img.file_format = "PNG"
    img.save()
    print("baked", name, flush=True)


def stand_in(name, col=(0.8, 0.8, 0.8), metal=0.0, rough=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = metal, rough
    return m


def swap(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.material_index = 0


def sheet(name, x, y, z, w, h, m):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    o = link(bpy.data.objects.new(name, me), m)
    o.location = (x, y, z)
    return o


def ring(w, h, r, w2, h2, r2, depth, m, bev, loc, seg=14):
    """Rounded frame with a rounded opening."""
    a, b = rounded(w, h, r, seg), rounded(w2, h2, r2, seg)
    n = len(a)
    v = [(*p, 0) for p in a] + [(*p, 0) for p in b] + [(*p, depth) for p in a] + [(*p, depth) for p in b]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i), (i, j, 2 * n + j, 2 * n + i), (j + n, i + n, 3 * n + i, 3 * n + j)]
    me = bpy.data.meshes.new("ring")
    me.from_pydata(v, [], f)
    o = link(bpy.data.objects.new("ring", me), m)
    o.location = loc
    return bevel(o, bev, 3, 40)


def export(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f"{OUT}/{name}.glb", export_format="GLB", use_selection=True, export_yup=False, export_apply=True, export_materials="EXPORT", export_image_format="NONE", export_animations=False)
    print("exported", name, flush=True)


def radio():
    reset(1200, 900, 34, 32, exposure=0)
    s = bpy.context.scene
    walnut = picture("walnut", P("walnut"), 0.062, P("walnut-n"), 0.4, 1.0, rot=math.pi / 2, tint=(1.25, 1.22, 1.2))
    cloth = picture("cloth", P("cloth"), 0.16, P("cloth-n"), 0.95, 2.4, tint=(1.12, 1.08, 1.0))
    ivory = plain("ivory", (0.70, 0.605, 0.44), 0.35, noise=0.10, scale=0.5, bump=0.05, bscale=3, dark=(0.60, 0.485, 0.32))
    black = plain("black", (0.028, 0.025, 0.023), 0.4, noise=0.3, scale=2)
    W, H, D = 30.0, 17.4, 8.0
    F = D  # front plane
    baked = []

    # cabinet: a rounded shell with an open front
    shell = ring(W, H, 2.3, W - 1.7, H - 1.7, 1.6, D, walnut, 0.32, (0, 0, 0), 18)
    front = slab(0, 0, F - 1.0, W - 1.6, H - 1.6, 0.25, black, 1.6, 0)
    rim = ring(W - 1.75, H - 1.75, 1.62, W - 2.9, H - 2.9, 1.15, 0.95, ivory, 0.16, (0, 0, F - 0.8))
    # speaker cloth on the left, cassette bay on the right, dial below
    bay = (7.55, 2.55, 11.4, 7.7)
    clothp = slab(-6.25, 2.55, F - 0.86, 15.0, 8.6, 0.24, cloth, 0.5, 0.1)
    slats = [slab(-6.25, -0.9 + i * 1.72, F - 0.72, 15.0, 0.20, 0.34, ivory, 0.09, 0.05) for i in range(5)]
    post = slab(1.32, 2.5, F - 0.78, 0.55, 9.6, 0.62, ivory, 0.2, 0.08)
    belt = slab(0, -2.35, F - 0.78, W - 2.7, 0.55, 0.62, ivory, 0.2, 0.08)
    bezel = ring(bay[2] + 0.75, bay[3] + 0.95, 0.75, bay[2] - 0.05, bay[3] - 0.05, 0.42, 0.72, ivory, 0.12, (bay[0], bay[1], F - 0.82))
    pit = slab(bay[0], bay[1], F - 3.0, bay[2] + 0.3, bay[3] + 0.3, 0.2, black, 0.4, 0)
    walls = ring(bay[2] + 0.5, bay[3] + 0.5, 0.5, bay[2] - 0.02, bay[3] - 0.02, 0.42, 2.3, black, 0.0, (bay[0], bay[1], F - 3.0))
    # the front plate must not close the bay
    c = slab(bay[0], bay[1], F - 3.2, bay[2] - 0.02, bay[3] - 0.02, 5, black, 0.4, 0)
    q = front.modifiers.new("x", "BOOLEAN")
    q.operation, q.object, q.solver = "DIFFERENCE", c, "EXACT"
    apply(front)
    bpy.data.objects.remove(c)
    dialbed = slab(0, -4.55, F - 0.86, W - 3.0, 3.6, 0.3, black, 0.4, 0.05)
    lip = slab(0, -7.05, F - 0.80, W - 3.0, 1.55, 0.5, ivory, 0.35, 0.12)
    feet = [turned([(0.75, 0), (0.85, 0.25), (0.8, 0.7)], black, (x, -H / 2 - 0.62, 4.0), (-math.pi / 2, 0, 0), 28) for x in (-11.5, 11.5)]
    drop_faces(apply(shell), lambda p: p.normal.z < -0.7)
    body = join("body", [shell, front, rim, clothp, *slats, post, belt, bezel, pit, walls, dialbed, lip, *feet])
    baked.append(body)

    # door: frame with a window, a pocket behind it. Hinge along its lower edge.
    dx, dy, dw, dh = bay[0], bay[1], bay[2] - 0.22, bay[3] - 0.22
    door = ring(dw, dh, 0.5, dw - 1.5, dh - 2.0, 0.45, 0.42, ivory, 0.12, (dx, dy + 0.1, F - 0.62))
    grip = slab(dx, dy + dh / 2 - 0.42, F - 0.24, 2.6, 0.26, 0.16, ivory, 0.12, 0.06)
    pocket = slab(dx, dy - dh / 2 + 0.55, F - 2.0, dw - 0.8, 0.5, 1.3, black, 0.1, 0.05)
    hinge = (dx, dy - dh / 2 + 0.05, F - 0.6)
    baked.append(join("door", [door, grip, pocket], hinge))

    keys = []
    for i, n in enumerate(("eject", "stop", "play")):
        x = -3.15 + i * 3.15
        k = slab(x, -7.05, F - 0.5, 2.85, 1.12, 0.95, ivory, 0.18, 0.13, 5)
        keys.append(join("key-" + n, [k], (x, -7.05, F - 0.5)))
    baked += keys
    unwrap(baked)
    s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.62
    for l in [o for o in s.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(l)
    area((-22, 26, 34), 16, 17500, (1, 0.90, 0.76))
    area((26, 2, 30), 24, 2600, (0.95, 0.95, 1))
    # The door is baked shut, and the pit behind it still gets a little light.
    bake(baked, "radio-light", "DIFFUSE")
    lit = stand_in("baked")
    for o in baked:
        swap(o, lit)

    # live parts: metal, glass, dial, needle
    brass, chrome = stand_in("brass", (0.80, 0.58, 0.28), 1, 0.3), stand_in("chrome", (0.8, 0.8, 0.8), 1, 0.18)
    live = []
    knob = [(1.32, 0), (1.32, 0.22), (1.22, 0.34), (1.16, 1.0), (1.05, 1.16), (0.86, 1.20), (0.80, 1.12), (0.2, 1.06)]
    for n, x in (("knob-l", -11.9), ("knob-r", 11.9)):
        o = turned(knob, brass, (x, -4.6, F - 0.55), seg=72)
        ribs = [slab(x + 1.17 * math.cos(a), -4.6 + 1.17 * math.sin(a), F - 0.2, 0.05, 0.09, 0.62, brass, 0.01, 0, rot=a) for a in [2 * math.pi * i / 44 for i in range(44)]]
        dot = slab(x, -4.6 + 0.62, F + 0.52, 0.09, 0.42, 0.06, brass, 0.03, 0.01)
        live.append(join(n, [o, *ribs, dot], (x, -4.6, F - 0.55)))
    live.append(join("trim", [ring(20.4, 3.3, 0.45, 20.0, 2.9, 0.3, 0.3, brass, 0.05, (0, -4.55, F - 0.62)),
                              ring(dw - 1.42, dh - 1.92, 0.5, dw - 1.62, dh - 2.12, 0.42, 0.10, brass, 0.03, (dx, dy + 0.1, F - 0.27))], hinge))
    live.append(sheet("dial", 0, -4.55, F - 0.54, 20.1, 3.0, stand_in("dial")))
    live.append(join("needle", [slab(0, -4.55, F - 0.46, 0.07, 2.5, 0.05, stand_in("needle", (0.8, 0.1, 0.05)), 0.02, 0)], (0, -4.55, F - 0.46)))
    glass = stand_in("glass", (1, 1, 1), 0, 0.05)
    live.append(sheet("dial-glass", 0, -4.55, F - 0.36, 20.1, 3.0, glass))
    live.append(join("door-glass", [slab(dx, dy + 0.1, F - 0.34, dw - 1.55, dh - 2.05, 0.04, glass, 0.42, 0)], hinge))
    ant = [turned([(0.42, 0), (0.42, 0.5), (0.3, 0.62)], chrome, (12.0, H / 2 - 0.1, 2.0), (-math.pi / 2, 0, 0), 32)]
    d = Vector((-0.42, 1, -0.05)).normalized()
    p = Vector((12.0, H / 2 + 0.35, 2.0))
    for r, l in ((0.24, 5.2), (0.17, 4.6), (0.11, 4.0)):
        o = turned([(r, 0), (r, l)], chrome, p, seg=24)
        o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
        ant.append(o)
        p = p + d * (l - 0.02)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.24, location=p, segments=20, ring_count=12)
    tip = bpy.context.object
    tip.data.materials.append(chrome)
    ant.append(tip)
    live.append(join("antenna", ant, (12.0, H / 2, 2.0)))
    # spindles that turn the reels
    for n, x in (("spin-l", dx - 2.12), ("spin-r", dx + 2.12)):
        o = turned([(0.30, 0), (0.30, 1.15), (0.2, 1.3)], chrome, (x, dy + 0.3, F - 2.85), seg=24)
        live.append(join(n, [o], (x, dy + 0.3, F - 2.85)))
    export(baked + live, "radio")


def cassette():
    reset(800, 600, 11, 32)
    random.seed(3)
    m = plain("shell", (0.8, 0.8, 0.8), 0.4)
    T = 1.12
    parts = []
    hub = [(-2.12, 0.42), (2.12, 0.42)]
    win = rounded(2.5, 1.12, 0.12, 6)

    def cutout(o, pts, z0, z1):
        c = prism(pts, z1 - z0, m, 0, loc=(0, 0, z0))
        q = o.modifiers.new("x", "BOOLEAN")
        q.operation, q.object, q.solver = "DIFFERENCE", c, "EXACT"
        apply(o)
        bpy.data.objects.remove(c)

    circle = lambda x, y, r, n=40: [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
    body = prism(rounded(10.0, 6.38, 0.34, 10), T, m, 0, loc=(0, 0, -T / 2))
    for x, y in hub:
        cutout(body, circle(x, y, 0.55), -2, 2)
    cutout(body, [(p[0], p[1] + 0.42) for p in win], -2, 2)
    for x, r in ((-2.55, 0.23), (-1.45, 0.15), (1.45, 0.15), (2.55, 0.23)):
        cutout(body, circle(x, -2.72, r, 24), -2, 2)
    bevel(body, 0.05, 3, 40)
    parts.append(body)
    for z, d in ((T / 2, 1), (-T / 2, -1)):
        # the thicker foot where the tape heads go
        o = prism([(-3.45, -3.1), (3.45, -3.1), (3.25, -2.08), (-3.25, -2.08)], 0.17, m, 0.05, 3, (0, 0, z - (0.0 if d > 0 else 0.17)))
        for x, r in ((-2.55, 0.23), (-1.45, 0.15), (1.45, 0.15), (2.55, 0.23)):
            cutout(o, circle(x, -2.72, r, 24), -2, 2)
        parts.append(o)
        # raised rim round the label
        r = ring(9.55, 4.95, 0.3, 9.35, 4.75, 0.22, 0.05, m, 0.015, (0, 0.52, z - (0 if d > 0 else 0.05)), 8)
        parts.append(r)
    shell = join("shell", parts)
    unwrap([shell], 0.006)
    # screws, reels, tape: live
    steel = stand_in("steel", (0.72, 0.70, 0.66), 1, 0.35)
    sc = []
    for z, d in ((T / 2, 1), (-T / 2, -1)):
        for x, y in ((-4.62, 2.82), (4.62, 2.82), (-4.62, -2.82), (4.62, -2.82), (0, -2.45)):
            zz = z + (0.17 * d if y == -2.45 else 0)
            o = turned([(0.17, 0), (0.17, 0.02), (0.13, 0.05)], steel, (x, y, zz), (0 if d > 0 else math.pi, 0, 0), 24)
            sc.append(o)
            a = random.random() * 3
            for k in (0, math.pi / 2):
                sc.append(slab(x, y, zz + (0.046 * d if d > 0 else -0.052), 0.2, 0.035, 0.006, stand_in("slot", (0.04, 0.04, 0.04), 0, 0.8), 0.005, 0, rot=a + k))
    screws = join("screws", sc)
    live = [screws]
    white, tape = stand_in("reel", (0.86, 0.83, 0.76), 0, 0.45), stand_in("tape", (0.07, 0.035, 0.02), 0, 0.28)
    for n, x, r in (("reel-l", -2.12, 1.75), ("reel-r", 2.12, 1.05)):
        o = ring(1.06, 1.06, 0.529, 0.80, 0.80, 0.399, 0.7, white, 0.02, (x, 0.42, -0.35), 12)
        teeth = [slab(x + 0.34 * math.cos(a), 0.42 + 0.34 * math.sin(a), -0.33, 0.17, 0.09, 0.66, white, 0.02, 0.01, rot=a) for a in [math.pi / 3 * i for i in range(6)]]
        live.append(join(n, [o, *teeth], (x, 0.42, 0)))
        t = ring(2 * r, 2 * r, r - 0.001, 1.04, 1.04, 0.519, 0.5, tape, 0, (x, 0.42, -0.25), 16)
        live.append(join(n + "-tape", [t], (x, 0.42, 0)))
    # labels: side A has the window cut out, side B is one full sticker for the cover
    def label(name, z, flip, hole):
        o = prism(rounded(9.3, 4.7, 0.2, 8), 0.012, m, 0, loc=(0, 0.52, z))
        if hole:
            cutout(o, [(p[0], p[1] + 0.42) for p in rounded(6.05, 1.62, 0.8, 16)], -3, 3)
        apply(o)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        me = o.data
        while me.uv_layers:
            me.uv_layers.remove(me.uv_layers[0])
        uv = me.uv_layers.new(name="UVMap")
        for l in me.loops:
            v = me.vertices[l.vertex_index].co
            uv.data[l.index].uv = ((v.x if not flip else -v.x) / 9.3 + 0.5, (v.y - 0.52) / 4.7 + 0.5)
        swap(o, stand_in(name))
        o.name = me.name = name
        return o
    la = label("label-a", T / 2 + 0.004, False, True)
    lb = label("label-b", -T / 2 - 0.016, True, False)
    clear = stand_in("window", (1, 1, 1), 0, 0.05)
    wa = slab(0, 0.42, T / 2 - 0.12, 2.48, 1.1, 0.03, clear, 0.1, 0)
    live += [la, lb, join("window", [wa])]
    bake([shell], "cassette-ao", "AO")
    swap(shell, stand_in("plastic"))
    export([shell] + live, "cassette")


globals()[sys.argv[2]]()
