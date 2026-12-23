"""Small Blender kit used by props.py and models.py: scene, light, materials and a real twisted rope."""
import math
import random
import bpy
import numpy as np
from mathutils import Matrix, Vector


def reset(w, h, width, samples=64, catch=False, tilt=0.0, exposure=0.0, sky=0.55, key=1.0):
    """Orthographic view straight at the wall. `width` is how many units fit across the picture."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.render.film_transparent = True
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA"
    s.view_settings.view_transform = "Khronos PBR Neutral"
    s.view_settings.exposure = exposure
    world = bpy.data.worlds.new("w")
    s.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (1, 0.95, 0.88, 1)
    bg.inputs[1].default_value = sky
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = width if w >= h else width * h / w
    s.collection.objects.link(cam)
    cam.location = (0, -60 * math.sin(tilt), 60 * math.cos(tilt))
    cam.rotation_euler = (tilt, 0, 0)
    s.camera = cam
    k = width / 10
    area((-6.0 * k, 7.5 * k, 9 * k), 3.0 * k, 1500 * k * k * key, (1, 0.93, 0.82))
    area((7 * k, -2 * k, 10 * k), 8 * k, 150 * k * k, (0.92, 0.95, 1))
    if catch:
        bpy.ops.mesh.primitive_plane_add(size=300)
        bpy.context.object.is_shadow_catcher = True
    return s


def area(loc, size, energy, col, target=(0, 0, 0)):
    l = bpy.data.lights.new("a", "AREA")
    l.energy, l.size, l.color = energy, size, col
    o = bpy.data.objects.new("a", l)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def shot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("done", path, flush=True)


def plain(name, col, rough=0.6, metal=0.0, noise=0.0, scale=6, bump=0.0, bscale=40, coat=0.0, stretch=(1, 1, 1), dark=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, L = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*col, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.2
    if noise or bump:
        tc, mp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = stretch
        L.new(tc.outputs["Object"], mp.inputs[0])
    if noise:
        t, r = n.new("ShaderNodeTexNoise"), n.new("ShaderNodeValToRGB")
        t.inputs["Scale"].default_value, t.inputs["Detail"].default_value = scale, 8
        L.new(mp.outputs[0], t.inputs["Vector"])
        d = dark or tuple(c * (1 - noise) for c in col)
        r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = 0.34, 0.66
        r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*d, 1), (*col, 1)
        L.new(t.outputs[0], r.inputs[0])
        L.new(r.outputs[0], b.inputs["Base Color"])
    if bump:
        t, p = n.new("ShaderNodeTexNoise"), n.new("ShaderNodeBump")
        t.inputs["Scale"].default_value, t.inputs["Detail"].default_value = bscale, 6
        p.inputs["Strength"].default_value, p.inputs["Distance"].default_value = bump, 0.05
        L.new(mp.outputs[0], t.inputs["Vector"])
        L.new(t.outputs[0], p.inputs["Height"])
        L.new(p.outputs[0], b.inputs["Normal"])
    return m


def picture(name, path, scale=1.0, normal=None, rough=0.55, strength=1.0, rot=0.0, tint=(1, 1, 1), coat=0.0, blend=0.25, offset=(0, 0, 0)):
    """A tiled picture laid on the object from three sides, so no unwrapping is needed."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, L = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.16
    tc, mp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (scale,) * 3
    mp.inputs["Location"].default_value = offset
    mp.inputs["Rotation"].default_value = (0, 0, rot)
    L.new(tc.outputs["Object"], mp.inputs[0])

    def tex(p, data):
        t = n.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(p, check_existing=True)
        t.projection, t.projection_blend = "BOX", blend
        if data:
            t.image.colorspace_settings.name = "Non-Color"
        L.new(mp.outputs[0], t.inputs[0])
        return t

    c = tex(path, False)
    mul = n.new("ShaderNodeMix")
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs[0].default_value = 1
    mul.inputs[7].default_value = (*tint, 1)
    L.new(c.outputs[0], mul.inputs[6])
    L.new(mul.outputs[2], b.inputs["Base Color"])
    if normal:
        # box projection has no tangent space, so the relief is read back from the slope as a bump
        t, sep, bp = tex(normal, True), n.new("ShaderNodeSeparateColor"), n.new("ShaderNodeBump")
        L.new(t.outputs[0], sep.inputs[0])
        add = n.new("ShaderNodeMath")
        add.operation = "ADD"
        L.new(sep.outputs[0], add.inputs[0])
        L.new(sep.outputs[1], add.inputs[1])
        L.new(add.outputs[0], bp.inputs["Height"])
        bp.inputs["Strength"].default_value, bp.inputs["Distance"].default_value = 0.5 * strength, 0.02
        L.new(bp.outputs[0], b.inputs["Normal"])
    return m


def link(o, m=None):
    bpy.context.scene.collection.objects.link(o)
    if m:
        o.data.materials.append(m)
    return o


def bevel(o, w, seg=4, angle=35):
    if w:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = w, seg, "ANGLE", math.radians(angle)
        o.modifiers.new("n", "WEIGHTED_NORMAL")
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def prism(points, depth, m, bev=0.05, seg=4, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Outline in the XY plane pushed up along Z."""
    n = len(points)
    me = bpy.data.meshes.new("prism")
    me.from_pydata([(*p, 0) for p in points] + [(*p, depth) for p in points], [],
                   [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    o = link(bpy.data.objects.new("prism", me), m)
    o.location, o.rotation_euler = loc, rot
    return bevel(o, bev, seg)


def rounded(w, h, r, seg=12):
    pts = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (r - w / 2, h / 2 - r, 90), (r - w / 2, r - h / 2, 180), (w / 2 - r, r - h / 2, 270)):
        pts += [(cx + r * math.cos(math.radians(a + 90 * i / seg)), cy + r * math.sin(math.radians(a + 90 * i / seg))) for i in range(seg + 1)]
    return pts


def slab(x, y, z, w, h, d, m, r=0.1, bev=0.04, seg=4, rot=0):
    return prism(rounded(w, h, r), d, m, bev, seg, (x, y, z), (0, 0, rot))


def turned(profile, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=64):
    """Lathe a list of (radius, height)."""
    me = bpy.data.meshes.new("turned")
    v = [(r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z) for r, z in profile for i in range(seg)]
    f = [(j * seg + i, j * seg + (i + 1) % seg, (j + 1) * seg + (i + 1) % seg, (j + 1) * seg + i) for j in range(len(profile) - 1) for i in range(seg)]
    f += [tuple(reversed(range(seg))), tuple(range((len(profile) - 1) * seg, len(profile) * seg))]
    me.from_pydata(v, [], f)
    o = link(bpy.data.objects.new("turned", me), m)
    o.location, o.rotation_euler = loc, rot
    return bevel(o, min(0.02, abs(profile[0][0]) * 0.05), 2, 30)


def wire(pts, r, m, cyclic=False, res=5):
    cu = bpy.data.curves.new("wire", "CURVE")
    cu.dimensions = "3D"
    s = cu.splines.new("POLY")
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    s.use_cyclic_u, s.use_smooth = cyclic, True
    cu.bevel_depth, cu.bevel_resolution = r, res
    return link(bpy.data.objects.new("wire", cu), m)


def spline(ctrl, n=200, closed=False):
    """Catmull-Rom through the control points, evenly spaced."""
    c = np.array(ctrl, float)
    if closed:
        c = np.vstack([c[-1], c, c[0], c[1]])
    else:
        c = np.vstack([2 * c[0] - c[1], c, 2 * c[-1] - c[-2]])
    out = []
    for i in range(1, len(c) - 2):
        for t in np.linspace(0, 1, 40, endpoint=False):
            a, b, d, e = c[i - 1:i + 3]
            out.append(0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t**3))
    out = np.array(out + ([out[0]] if closed else [c[-2]]))
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]
    q = np.linspace(0, s[-1], n)
    return np.stack([np.interp(q, s, out[:, k]) for k in range(3)], 1)


JUTE = [(0.47, 0.315, 0.175), (0.39, 0.25, 0.135), (0.54, 0.38, 0.225), (0.31, 0.195, 0.105), (0.60, 0.45, 0.29)]


def jute(light=1.0):
    out = []
    for i, c in enumerate(JUTE):
        m = plain(f"jute{i}", tuple(x * light for x in c), 0.95, noise=0.3, scale=5, bump=0.6, bscale=30, stretch=(1, 4, 4))
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Specular IOR Level"].default_value = 0.25
        b.inputs["Sheen Weight"].default_value = 0.3
        b.inputs["Sheen Tint"].default_value = (1, 0.86, 0.62, 1)
        out.append(m)
    return out


def rope(path, radius, mats, pitch=3.1, hairs=26, seed=1, plies=3, strands=22, phase=0.0, fray=(0, 0)):
    """Plies made of loose strands, laid around the path. `pitch` is in rope radii. `fray` opens the ends (start, end)."""
    rng = random.Random(seed)
    p = np.array(path, float)
    n = len(p)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    u = np.zeros_like(p)
    ref = np.array([0, 0, 1.0]) if abs(t[0][2]) < 0.9 else np.array([1.0, 0, 0])
    u[0] = np.cross(np.cross(t[0], ref), t[0])
    for i in range(1, n):  # carry the frame along so the lay never jumps
        u[i] = u[i - 1] - t[i] * np.dot(u[i - 1], t[i])
        u[i] /= np.linalg.norm(u[i])
    u[0] /= np.linalg.norm(u[0])
    v = np.cross(t, u)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    lay = 2 * math.pi * s / (pitch * radius * 2) + phase
    open_ = np.ones(n)
    a, b = fray
    if a:
        open_ += 2.6 * np.clip(1 - s / a, 0, 1) ** 1.6
    if b:
        open_ += 2.6 * np.clip(1 - (s[-1] - s) / b, 0, 1) ** 1.6
    pr = radius * 0.52
    curves = {m: [] for m in range(len(mats))}
    for k in range(plies):
        A = lay + 2 * math.pi * k / plies
        cu, cv = np.cos(A) * pr * open_, np.sin(A) * pr * open_
        tone = rng.randrange(len(mats))
        for j in range(strands):
            r = radius * 0.46 * math.sqrt((j + 0.6) / strands)
            B = -lay * 1.5 + j * 2.39996 + rng.random() * 0.5
            wob = 1 + 0.12 * np.sin(s / radius * rng.uniform(0.5, 1.6) + rng.random() * 6)
            du, dv = cu + np.cos(B) * r * wob * open_, cv + np.sin(B) * r * wob * open_
            stop = n - int(rng.random() * n * 0.03) if b else n
            pts = (p + u * du[:, None] + v * dv[:, None])[:stop]
            curves[tone if rng.random() < 0.45 else rng.randrange(len(mats))].append((pts, radius * rng.uniform(0.062, 0.10)))
    total = s[-1]
    for _ in range(int(hairs * total / (radius * 10))):
        i = rng.randrange(2, n - 2)
        a0 = rng.random() * 6.283
        out = u[i] * math.cos(a0) + v[i] * math.sin(a0)
        ln, side = radius * rng.uniform(0.6, 2.6), rng.choice((-1, 1))
        q0 = p[i] + out * radius * 0.85
        bend = np.array([rng.gauss(0, 1) for _ in range(3)]) * 0.35
        w = np.linspace(0, 1, 9)[:, None]
        pts = q0 + (t[i] * side * 0.9 + out * 0.35) * ln * w + (out * 0.55 + bend) * ln * w**2
        curves[rng.randrange(len(mats))].append((pts, radius * rng.uniform(0.014, 0.03)))
    for m, ls in curves.items():
        for thick in (True, False):
            sel = [(q, r) for q, r in ls if (r > radius * 0.05) == thick]
            if not sel:
                continue
            cu = bpy.data.curves.new("rope", "CURVE")
            cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", 1.0, 1 if thick else 0
            for q, r in sel:
                sp = cu.splines.new("POLY")
                sp.points.add(len(q) - 1)
                flat = np.c_[q, np.ones(len(q))].astype(np.float32).ravel()
                sp.points.foreach_set("co", flat)
                sp.points.foreach_set("radius", np.full(len(q), r, np.float32))
                sp.use_smooth = True
            link(bpy.data.objects.new("rope", cu), mats[m])
