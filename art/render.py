# SPDX-License-Identifier: AGPL-3.0-or-later
# Rainbow Heroes: the 3D pictures, drawn with realistic light.
#   blender -b --factory-startup -P art/render.py -- <output folder> <backdrop photo> <width> <samples> [picture names]
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
import bpy, sys, math, random, os, glob
from mathutils import Vector, Matrix, Euler
out, backdrop, width, samples = sys.argv[sys.argv.index("--") + 1:][:4]
names = sys.argv[sys.argv.index("--") + 5:]
width, samples = int(width), int(samples)
C = bpy.context
def mat(name, color, metal=0.0, rough=0.5, trans=0.0, ior=1.45, sheen=0.0, coat=0.0, bump=0.0, scale=200, sub=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]; i = b.inputs
    i["Base Color"].default_value = (*color, 1); i["Metallic"].default_value = metal; i["Roughness"].default_value = rough; i["IOR"].default_value = ior
    i["Transmission Weight"].default_value = trans; i["Sheen Weight"].default_value = sheen; i["Coat Weight"].default_value = coat; i["Subsurface Weight"].default_value = sub
    if bump:
        n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = 8
        c = t.nodes.new("ShaderNodeTexCoord"); t.links.new(c.outputs["Object"], n.inputs["Vector"])
        p = t.nodes.new("ShaderNodeBump"); p.inputs["Strength"].default_value = bump; p.inputs["Distance"].default_value = 0.01
        t.links.new(n.outputs["Fac"] if "Fac" in n.outputs else n.outputs[0], p.inputs["Height"]); t.links.new(p.outputs["Normal"], i["Normal"])
    return m
def obj(name, verts, faces, m, smooth=True, sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me); C.collection.objects.link(o)
    if m: me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    if sub: s = o.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = sub
    return o
def lathe(name, profile, m, seg=96, sub=1):
    v = []; f = []; n = len(profile)
    for k in range(seg):
        a = 2 * math.pi * k / seg
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for k in range(seg):
        for j in range(n - 1): a, b = k * n + j, ((k + 1) % seg) * n + j; f.append((a, b, b + 1, a + 1))
    return obj(name, v, f, m, True, sub)
def outline(t): return (16 * math.sin(t) ** 3 / 17, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t) + 2.5) / 17)
# A puffy heart that lies in the X, Z plane.
def heart(size, thick, m, name="heart"):
    N, L = 120, 14; v = []; f = []
    for side in (1, -1):
        base = len(v)
        for l in range(L):
            s = math.sin(math.pi / 2 * (l + 1) / L)
            for k in range(N): x, z = outline(2 * math.pi * k / N); v.append((x * s * size, side * thick * math.sqrt(max(0, 1 - s * s)) * size, z * s * size))
        c = len(v); v.append((0, side * thick * size, 0))
        for k in range(N):
            q = (k + 1) % N; f.append((c, base + k, base + q) if side < 0 else (c, base + q, base + k))
            for l in range(L - 1):
                a, b = base + l * N, base + (l + 1) * N; w = (a + k, b + k, b + q, a + q); f.append(w if side < 0 else w[::-1])
    o = obj(name, v, f, m); md = o.modifiers.new("w", "WELD"); md.merge_threshold = 0.0005 * size; return o
def tube(name, pts, r, m, radii=None, cyclic=False):
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 6; c.resolution_u = 16
    s = c.splines.new("NURBS"); s.points.add(len(pts) - 1); s.use_cyclic_u = cyclic; s.use_endpoint_u = not cyclic; s.order_u = 4
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = radii[i] if radii else 1
    o = bpy.data.objects.new(name, c); C.collection.objects.link(o); c.materials.append(m); return o
def cube(name, size, m, bevel):
    bpy.ops.mesh.primitive_cube_add(size=1); o = C.object; o.name = name; o.scale = size; bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 4; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o
def coin(m):
    o = lathe("coin", [(0, .02), (.2, .02), (.23, .02), (.24, .032), (.26, .032), (.27, .022), (.27, -.022), (.26, -.032), (.24, -.032), (.23, -.02), (0, -.02)], m, 64, 1)
    h = heart(.12, .12, m, "stamp"); h.rotation_euler = (math.pi / 2, 0, 0); h.location = (0, 0, .018); h.parent = o
    return o
def coins(m, spots, seed=4):
    rnd = random.Random(seed); base = coin(m); st = base.children[0]
    for p in spots:
        o = bpy.data.objects.new("c", base.data); C.collection.objects.link(o)
        for x in base.modifiers: y = o.modifiers.new("s", "SUBSURF"); y.levels = y.render_levels = 1
        q = bpy.data.objects.new("h", st.data); C.collection.objects.link(q); q.parent = o; q.location = st.location; q.rotation_euler = st.rotation_euler
        o.location = p[:3]; o.rotation_euler = (p[3] if len(p) > 3 else rnd.uniform(-.1, .1), p[4] if len(p) > 4 else rnd.uniform(-.1, .1), p[5] if len(p) > 5 else rnd.uniform(0, 6.28))
    for x in (st, base): bpy.data.objects.remove(x)
def clover(loc, size, rot, m, stem):
    e = bpy.data.objects.new("clover", None); C.collection.objects.link(e)
    for k in range(3):
        h = heart(size, .07, m, "leaf"); a = k * 2 * math.pi / 3
        h.parent = e; h.rotation_euler = Euler((math.radians(-72), 0, a), "XYZ"); d = size * 1.02; h.location = (-math.sin(a) * d, math.cos(a) * d, .12 * size)
    s = tube("stem", [(0, 0, 0), (.02, -.25 * size, -.35 * size), (.1 * size, -.9 * size, -.4 * size), (.3 * size, -1.8 * size, -.42 * size)], .06 * size, stem); s.parent = e
    e.location = loc; e.rotation_euler = rot; return e
def feather(L, W, m):
    v = []; f = []; n = 22; k = 5
    for i in range(n):
        t = i / (n - 1); w = W * (math.sin(math.pi * min(1, t * .93 + .06)) ** .55) * (.75 + .35 * t)
        for j in range(k):
            u = j / (k - 1) * 2 - 1; v.append((u * w, .03 * L * math.sin(t * 9 + u) * abs(u) * .25 - .10 * L * t * t, t * L - abs(u) * w * .75 * (1 - .3 * t)))
    for i in range(n - 1):
        for j in range(k - 1): a = i * k + j; f.append((a, a + 1, a + k + 1, a + k))
    o = obj("feather", v, f, m, True, 1); d = o.data; d.use_fake_user = True; bpy.data.objects.remove(o); return d
def scene(cam, look, lens=50, focus=None, light=1.0):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = C.scene; s.render.engine = "CYCLES"; s.cycles.device = "CPU"; s.cycles.samples = samples; s.cycles.use_denoising = True
    s.render.resolution_x = width; s.render.resolution_y = width * 9 // 16; s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"
    s.render.image_settings.file_format = "PNG"; s.render.threads_mode = "FIXED"; s.render.threads = 6   # leave some of the computer for the screen reader
    w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True; t = w.node_tree; e = t.nodes.new("ShaderNodeTexEnvironment")
    e.image = bpy.data.images.load(sorted(glob.glob(os.path.join(os.path.dirname(os.path.dirname(os.path.realpath(bpy.app.binary_path))), '**', 'studiolights', 'world', 'forest.exr'), recursive=True))[0])
    t.links.new(e.outputs[0], t.nodes["Background"].inputs[0]); t.nodes["Background"].inputs[1].default_value = .42 * light
    c = bpy.data.cameras.new("cam"); c.lens = lens; o = bpy.data.objects.new("cam", c); C.collection.objects.link(o); s.camera = o; o.location = cam
    o.rotation_euler = (Vector(look) - Vector(cam)).to_track_quat("-Z", "Y").to_euler(); c.dof.use_dof = True; c.dof.focus_distance = (Vector(focus or look) - Vector(cam)).length; c.dof.aperture_fstop = 2.8
    for loc, size, power, col in (((-4, -3, 5), 3, 270, (1, .93, .82)), ((4, -2, 3), 2, 80, (.8, .9, 1)), ((1, 4, 4), 2, 170, (1, .95, .85))):
        l = bpy.data.lights.new("l", "AREA"); l.energy = power * light; l.size = size; l.color = col; a = bpy.data.objects.new("l", l); C.collection.objects.link(a); a.location = loc; a.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    # an old wooden table
    m = mat("wood", (.2, .09, .035), rough=.42, coat=.25); t = m.node_tree; b = t.nodes["Principled BSDF"]; tc = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.6, 9, 1)
    n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 2.2; n.inputs["Detail"].default_value = 10; n.inputs["Distortion"].default_value = .6; r = t.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].position = .32; r.color_ramp.elements[0].color = (.05, .018, .007, 1); r.color_ramp.elements[1].position = .7; r.color_ramp.elements[1].color = (.33, .16, .065, 1)
    t.links.new(tc.outputs["Object"], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs["Vector"]); t.links.new(n.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs["Base Color"])
    p = t.nodes.new("ShaderNodeBump"); p.inputs["Strength"].default_value = .25; p.inputs["Distance"].default_value = .02; t.links.new(n.outputs[0], p.inputs["Height"]); t.links.new(p.outputs[0], b.inputs["Normal"])
    obj("table", [(-9, -6, 0), (9, -6, 0), (9, 3.2, 0), (-9, 3.2, 0)], [(0, 1, 2, 3)], m, False)
    # a photograph far behind, out of focus
    m = bpy.data.materials.new("back"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); i = t.nodes.new("ShaderNodeTexImage"); i.image = bpy.data.images.load(backdrop); em = t.nodes.new("ShaderNodeEmission"); em.inputs[1].default_value = .55; o = t.nodes.new("ShaderNodeOutputMaterial")
    t.links.new(i.outputs[0], em.inputs[0]); t.links.new(em.outputs[0], o.inputs[0]); b = obj("back", [(-13, 11, -4), (13, 11, -4), (13, 11, 11), (-13, 11, 11)], [(0, 1, 2, 3)], m, False)
    u = b.data.uv_layers.new(); [setattr(u.data[k], "uv", q) for k, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1)))]
GOLD = dict(color=(1.0, .62, .16), metal=1, rough=.2, bump=.05, scale=30)
def gold(): return mat("gold", **GOLD)
def leaf(): return mat("leaf", (.012, .13, .015), rough=.42, bump=.25, scale=25, sub=.15), mat("stem", (.1, .3, .06), rough=.5)
def pic_heart():
    scene((0, -6.6, 1.9), (0, 0, .93), 56); r = mat("ruby", (.42, .004, .018), rough=.07, coat=1, sub=.03)
    h = heart(.98, .42, r); h.location = (0, 0, .98); h.rotation_euler = (math.radians(-6), 0, math.radians(14))
    p = mat("pink", (.62, .06, .15), rough=.12, coat=1, sub=.12)
    for x, y, s, a, m in ((-1.7, .55, .42, 40, p), (1.75, .3, .5, -30, p), (1.05, -1.15, .24, 15, r), (-1.05, -1.0, .27, -25, r)):
        q = heart(s, .42, m); q.location = (x, y, s * .42 + .0); q.rotation_euler = (math.radians(90), 0, math.radians(a))
def pot(g):
    iron = mat("iron", (.018, .018, .02), metal=.6, rough=.42, bump=.5, scale=45)
    lathe("pot", [(0, .12), (.45, .13), (.8, .27), (1.02, .6), (1.05, .95), (.92, 1.28), (.86, 1.38), (.97, 1.46), (1.02, 1.5), (.98, 1.55), (.86, 1.5), (.8, 1.38), (.86, 1.25), (.9, 1.1)], iron)
    for k in range(3): a = k * 2.094 - .52; tube("foot", [(.62 * math.cos(a), .62 * math.sin(a), .35), (.7 * math.cos(a), .7 * math.sin(a), .15), (.76 * math.cos(a), .76 * math.sin(a), 0)], .1, iron)
    for s in (-1, 1): tube("ear", [(s * .97, 0, 1.3), (s * 1.3, 0, 1.33), (s * 1.34, 0, 1.05), (s * 1.02, 0, .95)], .055, iron)
    # a heap of coins, overlapping like roof tiles on a dome
    lathe("fill", [(0, 1.66), (.3, 1.62), (.6, 1.5), (.84, 1.36)], mat("under", (.35, .19, .04), metal=1, rough=.5))
    rnd = random.Random(9); sp = []
    for ring, (n, r, z, lean) in enumerate(((13, .75, 1.50, .5), (10, .55, 1.62, .42), (7, .34, 1.735, .28), (4, .16, 1.81, .16), (1, .0, 1.88, .0))):
        for k in range(n):
            a = k * 2 * math.pi / n + ring * .37; out_ = lean + rnd.uniform(-.05, .05); side = .22 if n > 1 else 0
            m = Matrix.Rotation(a, 3, "Z") @ Matrix.Rotation(out_, 3, "Y") @ Matrix.Rotation(side, 3, "X"); e = m.to_euler("XYZ")
            sp.append((r * .8 * math.cos(a), r * .8 * math.sin(a), z + .05, e.x, e.y, e.z))
    return sp
def pile(rnd, n, spots):
    r = []
    for cx, cy, h in spots:
        for k in range(h): r.append((cx + rnd.uniform(-.03, .03), cy + rnd.uniform(-.03, .03), .033 + k * .066, 0, 0))
    for k in range(n): a = rnd.uniform(0, 6.28); d = rnd.uniform(1.35, 2.3); r.append((d * math.cos(a), d * math.sin(a) * .8 - .2, .034, 0, 0))
    return r
def pic_pot():
    scene((0, -7.2, 2.9), (0, 0, .9), 55); g = gold(); sp = pot(g); rnd = random.Random(3); coins(g, sp + pile(rnd, 26, [(-1.75, -.7, 5), (1.7, -.85, 3), (1.45, -1.35, 7), (-1.3, -1.35, 2)]))
def hat(m, band, g):
    lathe("hat", [(0, 1.32), (.5, 1.33), (.68, 1.31), (.74, 1.24), (.72, 1.1), (.64, .6), (.63, .2), (.68, .1), (.95, .05), (1.2, .1), (1.27, .15), (1.29, .12), (1.22, .05), (.95, 0), (.6, .02)], m, 96, 2)
    lathe("band", [(.655, .17), (.672, .18), (.675, .5), (.655, .52), (.63, .5)], band, 96, 1)
    for x, z, sx, sz in ((0, .56, .46, .09), (0, .14, .46, .09), (-.19, .35, .09, .46), (.19, .35, .09, .46)): b = cube("buckle", (sx, .06, sz), g, .02); b.location = (x, -.7, z)
def pic_leprechaun():
    scene((.25, -6.5, 2.1), (.1, 0, .66), 55); g = gold(); felt = mat("felt", (.004, .085, .018), rough=.95, sheen=.6, bump=.6, scale=160); hat(felt, mat("leather", (.02, .013, .01), rough=.4, bump=.3, scale=60), g)
    l, s = leaf(); clover((-1.62, -.75, .2), .3, (.5, 0, .3), l, s); clover((-1.95, .35, .16), .24, (.35, .1, 1.2), l, s); clover((.5, -.6, .98), .17, (1.35, 0, .1), l, s)
    coins(g, pile(random.Random(5), 0, [(1.75, -.35, 8), (1.45, -.9, 4), (2.15, -.75, 3)]) + [(1.0, -1.3, .034, 0, 0), (-.6, -1.35, .034, 0, 0), (1.95, -1.3, .034, 0, 0), (-1.05, -1.5, .034, 0, 0)])
def pic_cupid():
    scene((0, -8.0, 2.0), (0, -.1, 1.12), 52); g = gold(); w = mat("feather", (.93, .92, .9), rough=.65, sheen=.4, sub=.25, bump=.35, scale=60); shapes = [feather(1.45, .15, w), feather(1.0, .15, w), feather(.6, .14, w)]; rnd = random.Random(2)
    for side in (-1, 1):
        for row, (n, a0, a1, r0) in enumerate(((13, 28, 118, .34), (12, 22, 112, .26), (10, 14, 105, .12))):
            for k in range(n):
                t = k / (n - 1); a = math.radians(a0 + (a1 - a0) * t + rnd.uniform(-1.5, 1.5)); o = bpy.data.objects.new("f", shapes[row]); C.collection.objects.link(o); q = o.modifiers.new("s", "SUBSURF"); q.levels = q.render_levels = 1
                sc = (1.0 - .42 * t) * rnd.uniform(.95, 1.05); o.scale = (1, 1, sc); o.rotation_euler = Euler((math.radians(-4), 0, 0)); o.matrix_world = Matrix.Translation((side * (.25 + r0 * math.sin(a) + .28 * (1 - t)), .35 - row * .1 - k * .006, 1.05 + r0 * math.cos(a) + .5 * (1 - t))) @ Matrix.Rotation(side * a, 4, "Y") @ Matrix.Rotation(math.radians(-5), 4, "X") @ Matrix.Diagonal((1, 1, sc, 1))
    ruby = mat("ruby", (.42, .004, .018), rough=.07, coat=1, sub=.1); h = heart(.36, .42, ruby); h.location = (0, -.05, 1.22)
    # the golden bow stands across the front, with the arrow over it
    e = bpy.data.objects.new("bow", None); C.collection.objects.link(e); b = tube("bow", [(-1.5, 0, .28), (-1.42, 0, .06), (-1.1, 0, .1), (-.62, 0, .5), (-.2, 0, .56), (0, 0, .46), (.2, 0, .56), (.62, 0, .5), (1.1, 0, .1), (1.42, 0, .06), (1.5, 0, .28)], .052, g, [.45, .7, .9, 1.15, 1.2, 1.5, 1.2, 1.15, .9, .7, .45]); b.parent = e
    st = tube("string", [(-1.44, 0, .13), (-.5, 0, .125), (.5, 0, .125), (1.44, 0, .13)], .008, mat("string", (.9, .87, .8), rough=.6)); st.parent = e; e.location = (0, -1.05, .03); e.rotation_euler = (math.radians(-24), 0, 0)
    a = tube("arrow", [(-1.3, -1.62, .09), (-.4, -1.62, .09), (.4, -1.62, .09), (1.2, -1.62, .09)], .026, g); t = heart(.15, .4, ruby); t.location = (1.32, -1.62, .1); t.rotation_euler = (0, math.radians(-90), 0)
    for k in range(6):
        for s in (-1, 1): o = bpy.data.objects.new("fl", shapes[2]); C.collection.objects.link(o); o.scale = (.42, .42, .36); o.location = (-1.27 + k * .055, -1.62, .1); o.rotation_euler = (math.radians(58 * s), math.radians(-52), 0)
def pic_gift():
    scene((.5, -7.0, 2.7), (0, 0, .82), 54); red = mat("paper", (.36, .006, .02), rough=.28, coat=.5, bump=.1, scale=8); g = mat("ribbon", (1, .66, .22), metal=.85, rough=.33, bump=.15, scale=70)
    e = bpy.data.objects.new("gift", None); C.collection.objects.link(e); parts = [cube("box", (1.7, 1.7, 1.02), red, .03), cube("lid", (1.82, 1.82, .3), red, .03), cube("r1", (.27, 1.72, 1.03), g, .012), cube("r2", (1.72, .27, 1.03), g, .012), cube("r3", (.28, 1.85, .315), g, .012), cube("r4", (1.85, .28, .315), g, .012)]
    for p, z in zip(parts, (.51, 1.13, .515, .515, 1.133, 1.133)): p.location = (0, 0, z); p.parent = e
    for k in range(8):
        a = k * math.pi / 4 + .2; L = .62 if k % 2 else .5; H = .34 if k % 2 else .55; v = []; f = []; n = 26
        for i in range(n): t = i / (n - 1) * 2 * math.pi; x = L * (1 - math.cos(t)) / 2; z = 1.29 + H * math.sin(t) * (.5 + .5 * x / L) * .5 + H * .55 * x / L; w = .12 * (.35 + .65 * x / L); v += [(x * math.cos(a) - w * math.sin(a), x * math.sin(a) + w * math.cos(a), z), (x * math.cos(a) + w * math.sin(a), x * math.sin(a) - w * math.cos(a), z)]
        for i in range(n - 1): f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        o = obj("loop", v, f, g, True, 1); q = o.modifiers.new("t", "SOLIDIFY"); q.thickness = .012; o.parent = e
    e.rotation_euler = (0, 0, math.radians(28)); ruby = mat("ruby", (.42, .004, .018), rough=.07, coat=1, sub=.1); h = heart(.27, .42, ruby); h.location = (1.65, -.9, .115); h.rotation_euler = (math.radians(90), 0, .4); l, s = leaf(); clover((-1.75, -.7, .17), .26, (.45, 0, .2), l, s)
def pic_egg():
    scene((.1, -6.4, 3.0), (0, 0, .5), 56); rnd = random.Random(6); straw = [mat("straw%d" % k, c, rough=.6) for k, c in enumerate(((.62, .38, .1), (.5, .28, .07), (.72, .48, .17)))]
    for k in range(420):
        a = rnd.uniform(0, 6.28); r = rnd.uniform(1.15, 1.95); z = .06 + .5 * rnd.random() * math.exp(-((r - 1.55) / .32) ** 2); d = rnd.uniform(.25, .5); w = rnd.uniform(-.35, .35)
        tube("s", [((r + w * q * .5) * math.cos(a + d * q), (r + w * q * .5) * math.sin(a + d * q) * .8, max(.02, z + rnd.uniform(-.09, .09))) for q in (-1, -.3, .3, 1)], rnd.uniform(.012, .02), rnd.choice(straw))
    looks = (((.85, .16, .35), (1, .85, .88), 0), ((.08, .33, .75), (.85, .93, 1), 1), ((.95, .62, .06), (1, .95, .75), 0), ((.12, .5, .16), (.9, 1, .8), 1), ((.4, .12, .62), (.93, .82, 1), 0))
    for (base, paint, dots), (x, y, z, tx, tz) in zip(looks, ((-.82, -.42, .52, 1.15, .5), (.02, -.68, .5, 1.25, -.15), (.85, -.38, .52, 1.1, -.6), (-.42, .42, .72, .5, .5), (.5, .42, .74, .45, -.4))):
        m = mat("egg", base, rough=.28, coat=.5, sub=.06); t = m.node_tree; b = t.nodes["Principled BSDF"]; tc = t.nodes.new("ShaderNodeTexCoord"); mix = t.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; cols = [i for i in mix.inputs if i.type == "RGBA"]; cols[0].default_value = (*base, 1); cols[1].default_value = (*paint, 1)
        ramp = t.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements
        if dots: v = t.nodes.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 5.5; v.inputs["Randomness"].default_value = .25; src = v.outputs["Distance"]; e[0].color, e[1].color = (1, 1, 1, 1), (0, 0, 0, 1); e[0].position, e[1].position = .3, .33
        else: v = t.nodes.new("ShaderNodeTexWave"); v.bands_direction = "Z"; v.inputs["Scale"].default_value = 1.7; v.inputs["Distortion"].default_value = 1.2; v.inputs["Detail"].default_value = 0; src = v.outputs["Fac"] if "Fac" in v.outputs else v.outputs[1]; e[0].position, e[1].position = .56, .6
        t.links.new(tc.outputs["Object"], v.inputs["Vector"]); t.links.new(src, ramp.inputs[0]); t.links.new(ramp.outputs[0], mix.inputs[0]); t.links.new([o for o in mix.outputs if o.type == "RGBA"][0], b.inputs["Base Color"])
        o = lathe("egg", [(.43 * math.sin(math.pi * k / 24) * (1 - .13 * -math.cos(math.pi * k / 24)), -.56 * math.cos(math.pi * k / 24)) for k in range(25)], m, 64, 1); o.location = (x, y, z); o.rotation_euler = (tx, 0, tz)
# Only the horn, on a clear background, in the place where the forehead of the horse is in the photograph.
def pic_horn():
    scene((0, -20, 0), (0, 0, 0), 50); s = C.scene; s.render.film_transparent = True; s.camera.data.type = "ORTHO"; s.camera.data.ortho_scale = 9.6; s.camera.data.dof.use_dof = False
    for o in list(bpy.data.objects):
        if o.name.startswith(("table", "back")): bpy.data.objects.remove(o)
    m = mat("pearl", (.9, .84, .74), rough=.3, coat=.4, sub=.1, bump=.15, scale=20); v = []; f = []; n, k = 140, 40; L = 1.55
    for i in range(n):
        t = i / (n - 1); r = .125 * (1 - t) ** .8 + .004
        for j in range(k): a = 2 * math.pi * j / k; q = r * (1 + .13 * math.cos(2 * a - t * 44)); v.append((q * math.cos(a), q * math.sin(a), t * L))
    for i in range(n - 1):
        for j in range(k): f.append((i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j))
    o = obj("horn", v, f, m); o.location = (.235, 0, .86); o.rotation_euler = (math.radians(14), math.radians(1.5), 0)
def ball(name, loc, size, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1, location=loc, rotation=rot); o = C.object; o.name = name; o.scale = size; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o
def fur(o, count, length, slot=1, seed=1):
    C.view_layer.objects.active = o; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); md = o.modifiers.new("fur", "PARTICLE_SYSTEM"); s = md.particle_system.settings; md.particle_system.seed = seed; s.type = "HAIR"; s.count = count; s.hair_length = length; s.hair_step = 4
    s.child_type = "INTERPOLATED"; s.rendered_child_count = 25; s.child_length = 1; s.clump_factor = .35; s.roughness_1 = .012; s.roughness_endpoint = .03; s.roughness_2 = .02; s.root_radius = .35; s.tip_radius = .05; s.radius_scale = .012; s.brownian_factor = .012; s.material = slot
def pic_bear():
    scene((.15, -8.4, 2.3), (0, 0, 1.14), 54); C.scene.cycles_curves.shape = "RIBBONS"; honey = mat("honey", (.42, .2, .06), rough=.7, sheen=.2); cream = mat("cream", (.72, .5, .27), rough=.7, sheen=.2); black = mat("black", (.006, .005, .005), rough=.08, coat=1); q = 1.0 if width > 700 else .6
    parts = [("body", (0, .1, .72), (.68, .58, .74), honey, (0, 0, 0)), ("head", (0, 0, 1.76), (.6, .54, .53), honey, (0, 0, 0)), ("earl", (-.47, .05, 2.17), (.21, .12, .21), honey, (0, 0, 0)), ("earr", (.47, .05, 2.17), (.21, .12, .21), honey, (0, 0, 0)), ("legl", (-.52, -.62, .27), (.26, .52, .26), honey, (0, 0, .25)), ("legr", (.52, -.62, .27), (.26, .52, .26), honey, (0, 0, -.25)),
             ("arml", (-.56, -.38, 1.0), (.2, .5, .2), honey, (.35, 0, -.5)), ("armr", (.56, -.38, 1.0), (.2, .5, .2), honey, (.35, 0, .5)), ("muzzle", (0, -.46, 1.64), (.25, .2, .19), cream, (0, 0, 0)), ("inl", (-.47, -.05, 2.17), (.12, .05, .12), cream, (0, 0, 0)), ("inr", (.47, -.05, 2.17), (.12, .05, .12), cream, (0, 0, 0)), ("solel", (-.65, -1.1, .27), (.17, .06, .17), cream, (0, 0, .25)), ("soler", (.65, -1.1, .27), (.17, .06, .17), cream, (0, 0, -.25))]
    for i, (n, l, z, m, r) in enumerate(parts): a = z[0] * z[1] + z[1] * z[2] + z[0] * z[2]; fur(ball(n, l, z, m, r), int(5200 * a * q) + 200, .045 if m is cream else .085, 1, i + 1)
    for x in (-.21, .21): ball("eye", (x, -.56, 1.86), (.075, .055, .08), black)
    ball("nose", (0, -.67, 1.71), (.085, .055, .06), black); tube("mouth", [(-.13, -.655, 1.56), (-.07, -.69, 1.525), (0, -.70, 1.575), (.07, -.69, 1.525), (.13, -.655, 1.56)], .012, black)
    h = heart(.44, .42, mat("ruby", (.42, .004, .018), rough=.07, coat=1, sub=.05)); h.location = (0, -.84, .92); h.rotation_euler = (math.radians(-8), 0, 0)
def pic_fairy():
    scene((0, -8.6, 2.1), (.1, 0, 1.22), 54); g = gold(); w = mat("wing", (.82, .93, 1), rough=.06, trans=.75, ior=1.15); b = w.node_tree.nodes["Principled BSDF"].inputs; b["Alpha"].default_value = .55; b["Thin Film Thickness"].default_value = 420; b["Thin Film IOR"].default_value = 1.8; b["Coat Weight"].default_value = 1; b["Emission Color"].default_value = (.45, .75, 1, 1); b["Emission Strength"].default_value = .1
    vein = mat("vein", (.95, .85, .6), metal=.7, rough=.25); e = vein.node_tree.nodes["Principled BSDF"].inputs; e["Emission Color"].default_value = (1, .8, .45, 1); e["Emission Strength"].default_value = .35
    for side in (-1, 1):
        for L, W, a, z, y in ((1.75, .52, 40, 1.05, 0), (1.05, .42, 112, 1.0, -.06)):
            n, k = 40, 9; v = []; f = []; wid = lambda t: W * math.sin(math.pi * min(1, t ** .8)) ** .7 * (.45 + .75 * t); bend = lambda u, t: .1 * math.sin(t * 5) * u + .16 * t * t
            for i in range(n):
                t = i / (n - 1)
                for j in range(k): u = j / (k - 1) * 2 - 1; v.append((u * wid(t), -bend(u, t), t * L))
            for i in range(n - 1):
                for j in range(k - 1): c = i * k + j; f.append((c, c + 1, c + k + 1, c + k))
            M = Matrix.Translation((side * .1, y, z)) @ Matrix.Rotation(side * math.radians(a), 4, "Y"); obj("wing", v, f, w, True, 1).matrix_world = M
            edge = [(s * wid(t), -bend(s, t) - .004, t * L) for s, r in ((-1, range(0, 25)), (1, range(24, -1, -1))) for t in [q / 24 for q in r]]; tube("edge", edge, .011, vein).matrix_world = M
            for u in (-.6, -.3, 0, .3, .6): tube("vein", [(u * wid(t) * min(1, t * 2), -bend(u, t) - .006, t * L) for t in [q / 10 * .97 for q in range(11)]], .006, vein).matrix_world = M
    ball("heart", (0, -.03, 1.05), (.09, .09, .26), g)
    tube("wand", [(1.25, -1.3, .05), (1.4, -1.1, .55), (1.55, -.9, 1.05), (1.7, -.7, 1.5)], .03, g); v = []; f = []
    for k in range(10): r = .27 if k % 2 == 0 else .115; a = k * math.pi / 5; v.append((r * math.sin(a), 0, r * math.cos(a)))
    v += [(0, -.09, 0), (0, .09, 0)]; f = [(k, (k + 1) % 10, 10) for k in range(10)] + [((k + 1) % 10, k, 11) for k in range(10)]; o = obj("star", v, f, g, False); o.location = (1.75, -.68, 1.66); o.rotation_euler = (0, .25, 0)
    glow = mat("glow", (1, .8, .4)); e = glow.node_tree.nodes["Principled BSDF"].inputs; e["Emission Color"].default_value = (1, .5, .1, 1); e["Emission Strength"].default_value = 3.2; rnd = random.Random(12)
    for k in range(70): s = rnd.uniform(.008, .026); ball("dust", (rnd.uniform(-2.7, 2.7), rnd.uniform(-1.6, .9), rnd.uniform(.05, 2.5)), (s, s, s), glow)
    l, s = leaf(); clover((-1.7, -1.0, .2), .28, (.5, 0, .3), l, s); p = mat("pink", (.62, .06, .15), rough=.12, coat=1, sub=.12); h = heart(.2, .42, p); h.location = (-.95, -1.35, .09); h.rotation_euler = (math.radians(90), 0, .4)
for n in names or ["heart", "pot", "leprechaun", "cupid", "gift", "egg", "horn", "fairy", "bear"]:
    globals()["pic_" + n](); C.scene.render.image_settings.color_mode = "RGBA" if n == "horn" else "RGB"; C.scene.render.filepath = os.path.join(out, n + ".png"); bpy.ops.render.render(write_still=True)
