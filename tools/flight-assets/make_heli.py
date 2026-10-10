# 범용 경헬기 로우폴리 모델 (Blender 5.2 headless). 단위 m. Blender 축: 기수 = -Y, 위 = +Z → glTF 내보내기 후 기수 = +Z, 위 = +Y.
# 노드: heli(루트) / body / rotor_main(원점 = 메인 로터 허브, glTF Y축 회전) / rotor_tail(원점 = 꼬리 로터 허브, glTF X축 회전)
import bpy, bmesh, math, sys
from mathutils import Vector

out_glb = sys.argv[sys.argv.index("--") + 1]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def mat(name, rgb, rough=0.45, metal=0.0, alpha=1.0, clearcoat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*rgb, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if "Coat Weight" in p.inputs: p.inputs["Coat Weight"].default_value = clearcoat
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
        try: m.surface_render_method = "BLENDED"
        except Exception: pass
    return m

M_BODY = mat("body_white", (0.86, 0.87, 0.88), 0.32, clearcoat=0.6)
M_BELLY = mat("body_grey", (0.36, 0.38, 0.41), 0.5)
M_GLASS = mat("glass", (0.02, 0.035, 0.05), 0.04, 0.3)
M_METAL = mat("metal_dark", (0.10, 0.10, 0.11), 0.4, 0.6)
M_BLADE = mat("blade", (0.14, 0.14, 0.15), 0.5, 0.2)
M_TIP = mat("blade_tip", (0.85, 0.85, 0.82), 0.4)

def link(obj):
    scene.collection.objects.link(obj)
    return obj

# ---------- 동체: 단면 링을 Catmull-Rom 으로 이어 붙인다 (superellipse 단면)
ST = [  # y, 반폭, 반높이, 중심 z, 단면 지수(2=타원, 클수록 각짐)
    (-2.35, 0.04, 0.04, 1.22, 2.0),
    (-2.15, 0.42, 0.46, 1.24, 2.2),
    (-1.75, 0.70, 0.74, 1.33, 2.5),
    (-1.05, 0.84, 0.86, 1.43, 2.7),
    (-0.20, 0.88, 0.90, 1.48, 2.8),
    (0.60, 0.86, 0.88, 1.50, 2.8),
    (1.30, 0.72, 0.74, 1.58, 2.6),
    (1.95, 0.40, 0.44, 1.76, 2.2),
    (3.00, 0.25, 0.28, 1.86, 2.0),
    (5.00, 0.16, 0.18, 1.95, 2.0),
    (6.60, 0.12, 0.14, 2.00, 2.0),
    (7.05, 0.04, 0.08, 2.02, 2.0),
]
def cr(p0, p1, p2, p3, t):
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3)
def stations(n_per=4):
    out = []
    for i in range(len(ST) - 1):
        a, b = ST[max(0, i - 1)], ST[i]
        c, d = ST[i + 1], ST[min(len(ST) - 1, i + 2)]
        for k in range(n_per):
            t = k / n_per
            out.append(tuple(cr(a[j], b[j], c[j], d[j], t) for j in range(5)))
    out.append(ST[-1])
    return out
SEG = 36
bm = bmesh.new()
rings = []
for (y, w, h, cz, p) in stations():
    ring = []
    for k in range(SEG):
        a = 2 * math.pi * k / SEG
        c, s = math.cos(a), math.sin(a)
        x = w * math.copysign(abs(c) ** (2 / p), c)
        z = cz + h * math.copysign(abs(s) ** (2 / p), s)
        if s < 0: z = cz + (z - cz) * 0.92   # 배 쪽을 약간 납작하게
        ring.append(bm.verts.new((x, y, z)))
    rings.append((ring, y, w, h, cz))
for i in range(len(rings) - 1):
    r0, r1 = rings[i][0], rings[i + 1][0]
    for k in range(SEG):
        bm.faces.new((r0[k], r0[(k + 1) % SEG], r1[(k + 1) % SEG], r1[k]))
# 앞·뒤 막기
bm.faces.new(list(reversed(rings[0][0])))
bm.faces.new(rings[-1][0])
me = bpy.data.meshes.new("body")
bm.to_mesh(me); bm.free()
body = link(bpy.data.objects.new("body", me))
for m in (M_BODY, M_BELLY, M_GLASS): body.data.materials.append(m)
def prof(y):
    # y 위치의 단면 중심·반높이(선형 근사)
    for i in range(len(ST) - 1):
        if ST[i][0] <= y <= ST[i + 1][0]:
            t = (y - ST[i][0]) / (ST[i + 1][0] - ST[i][0])
            return [ST[i][j] + (ST[i + 1][j] - ST[i][j]) * t for j in range(5)]
    return list(ST[0] if y < ST[0][0] else ST[-1])
for f in body.data.polygons:
    c = f.center
    _, w, h, cz, _ = prof(c.y)
    zr = (c.z - cz) / max(h, 1e-3)
    xr = abs(c.x) / max(w, 1e-3)
    glass = False
    if -2.30 < c.y < -0.32 and zr > -0.30: glass = True                 # 앞 유리(아래까지 감싸는 버블)
    if -0.22 < c.y < 0.95 and zr > 0.05 and xr > 0.55: glass = True      # 옆 창
    if -0.40 < c.y < -0.28: glass = False                                # 앞 기둥
    if 0.92 < c.y < 1.02: glass = False
    if zr > 0.86 and c.y > -1.3: glass = False                          # 지붕
    f.material_index = 2 if glass else (1 if (zr < -0.55 and c.y < 2.2) else 0)
sub = body.modifiers.new("sub", "SUBSURF"); sub.levels = 2; sub.render_levels = 2
bpy.context.view_layer.objects.active = body
body.select_set(True)
bpy.ops.object.modifier_apply(modifier="sub")

for f in body.data.polygons: f.use_smooth = True

def ellipsoid(name, loc, scale, material, seg=24, rings_=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings_, location=loc)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    o.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    bpy.ops.object.transform_apply(scale=True)
    return o

hump = ellipsoid("hump", (0, 0.95, 2.28), (0.50, 1.15, 0.38), M_BODY)
exhaust = ellipsoid("exhaust", (0, 1.95, 2.18), (0.16, 0.30, 0.13), M_METAL, 16, 8)

def cyl(name, loc, r, depth, material, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name; o.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return o

mast = cyl("mast", (0, 0.55, 2.72), 0.07, 0.42, M_METAL)

def tube(name, pts, r, material):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"
    cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = 8; cu.use_fill_caps = True
    o = link(bpy.data.objects.new(name, cu))
    bpy.context.view_layer.objects.active = o
    for s in bpy.context.selected_objects: s.select_set(False)
    o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.active_object
    o.data.materials.clear(); o.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return o

parts = [body, hump, exhaust, mast]
for sx in (-1, 1):
    x = 1.02 * sx
    parts.append(tube(f"skid{sx}", [(x, -1.95, 0.42), (x, -1.62, 0.07), (x, 1.75, 0.06), (x, 1.92, 0.12)], 0.045, M_METAL))
    for y in (-0.75, 0.95):
        parts.append(tube(f"cross{sx}{y}", [(x, y, 0.06), (x * 0.98, y, 0.45), (x * 0.76, y, 0.72), (x * 0.6, y, 0.80)], 0.04, M_METAL))

def slab(name, poly_yz, x0, thick, material):
    # YZ 평면 다각형을 X 방향으로 두께만큼 돌출(꼬리 날개)
    bm = bmesh.new()
    a = [bm.verts.new((x0 - thick / 2, y, z)) for y, z in poly_yz]
    b = [bm.verts.new((x0 + thick / 2, y, z)) for y, z in poly_yz]
    bm.faces.new(a[::-1]); bm.faces.new(b)
    n = len(poly_yz)
    for i in range(n):
        bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.data.materials.append(material)
    bv = o.modifiers.new("bevel", "BEVEL"); bv.width = 0.015; bv.segments = 2
    bpy.context.view_layer.objects.active = o
    for s in bpy.context.selected_objects: s.select_set(False)
    o.select_set(True); bpy.ops.object.modifier_apply(modifier="bevel")
    return o

parts.append(slab("fin", [(6.25, 2.02), (7.10, 2.02), (7.42, 2.95), (7.12, 3.00), (6.62, 2.20)], 0, 0.09, M_BODY))
parts.append(slab("fin_low", [(6.75, 1.98), (7.08, 1.98), (7.22, 1.58), (7.06, 1.56)], 0, 0.07, M_BODY))
# 수평 안정판: XY 평면 판을 Z 두께로
bpy.ops.mesh.primitive_cube_add(location=(0, 5.55, 1.96))
stab = bpy.context.active_object; stab.name = "stab"; stab.scale = (0.95, 0.20, 0.025)
bpy.ops.object.transform_apply(scale=True); stab.data.materials.append(M_BODY)
bv = stab.modifiers.new("bevel", "BEVEL"); bv.width = 0.02; bv.segments = 2
bpy.ops.object.modifier_apply(modifier="bevel")
parts.append(stab)
# 끝판(엔드플레이트)
for sx in (-1, 1):
    parts.append(slab(f"endplate{sx}", [(5.40, 1.86), (5.72, 1.86), (5.76, 2.16), (5.48, 2.14)], 0.95 * sx, 0.04, M_BELLY))

# ---------- 하나로 합치기(body)
for s in bpy.context.selected_objects: s.select_set(False)
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body = bpy.context.active_object; body.name = "body"

# ---------- 메인 로터 (허브 = 원점)
HUB_MAIN = Vector((0, 0.55, 2.96))
def blade(name, length, root_chord, tip_chord, thick, axis, material, tip_frac=0.06):
    # +축 방향으로 뻗는 날개 하나(원점 = 허브)
    bm = bmesh.new()
    pts = []
    for t, ch in ((0.12, root_chord), (1 - tip_frac, tip_chord), (1.0, tip_chord * 0.9)):
        pts.append((t * length, ch))
    rings_ = []
    for r, ch in pts:
        ring = [bm.verts.new(v) for v in ((r, -ch * 0.35, 0), (r, 0, thick / 2), (r, ch * 0.65, 0), (r, 0, -thick / 2))]
        rings_.append(ring)
    for i in range(len(rings_) - 1):
        for k in range(4):
            bm.faces.new((rings_[i][k], rings_[i][(k + 1) % 4], rings_[i + 1][(k + 1) % 4], rings_[i + 1][k]))
    bm.faces.new(rings_[0][::-1]); bm.faces.new(rings_[-1])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me))
    o.data.materials.append(material); o.data.materials.append(M_TIP)
    for f in o.data.polygons:
        if f.center.x > length * (1 - tip_frac) - 1e-4: f.material_index = 1
    return o

main_parts = []
for i in range(3):
    b = blade(f"bm{i}", 4.9, 0.30, 0.22, 0.045, "x", M_BLADE)
    b.rotation_euler = (0, math.radians(-2), 2 * math.pi * i / 3)  # 살짝 처진 날개
    main_parts.append(b)
bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.24, depth=0.16, location=(0, 0, 0))
hub = bpy.context.active_object; hub.data.materials.append(M_METAL); bpy.ops.object.shade_smooth()
main_parts.append(hub)
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.12, location=(0, 0, 0.12))
cap = bpy.context.active_object; cap.data.materials.append(M_METAL); bpy.ops.object.shade_smooth()
main_parts.append(cap)
for s in bpy.context.selected_objects: s.select_set(False)
for o in main_parts:
    o.select_set(True)
bpy.context.view_layer.objects.active = hub
bpy.ops.object.transform_apply(rotation=True)
bpy.ops.object.join()
rotor_main = bpy.context.active_object; rotor_main.name = "rotor_main"
rotor_main.location = HUB_MAIN

# ---------- 꼬리 로터 (왼쪽, 원점 = 허브, 회전축 = X)
HUB_TAIL = Vector((-0.16, 7.05, 2.62))
tail_parts = []
for i in range(2):
    b = blade(f"bt{i}", 0.78, 0.13, 0.10, 0.025, "x", M_BLADE, tip_frac=0.1)
    # 날개를 YZ 평면(회전축 X)에 놓는다: X로 뻗은 날개를 Y축 기준 90° 돌려 Z로, 다시 X축 기준 회전
    b.rotation_euler = (math.pi * i, math.radians(-90 if i == 0 else 90), 0)
    tail_parts.append(b)
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.07, depth=0.12, location=(0, 0, 0), rotation=(0, math.radians(90), 0))
th = bpy.context.active_object; th.data.materials.append(M_METAL); bpy.ops.object.shade_smooth()
tail_parts.append(th)
for s in bpy.context.selected_objects: s.select_set(False)
for o in tail_parts: o.select_set(True)
bpy.context.view_layer.objects.active = th
bpy.ops.object.transform_apply(rotation=True)
bpy.ops.object.join()
rotor_tail = bpy.context.active_object; rotor_tail.name = "rotor_tail"
rotor_tail.location = HUB_TAIL

# ---------- 원점 = 스키드 바닥 중심 (X·Y는 스키드 길이 중앙)
bpy.context.view_layer.update()
minz = min((body.matrix_world @ v.co).z for v in body.data.vertices)
skid_mid_y = (-1.95 + 1.92) / 2
shift = Vector((0, -skid_mid_y, -minz))
for s in bpy.context.selected_objects: s.select_set(False)
body.select_set(True); bpy.context.view_layer.objects.active = body
body.location += shift
bpy.ops.object.transform_apply(location=True)
rotor_main.location += shift
rotor_tail.location += shift

root = link(bpy.data.objects.new("heli", None))
for o in (body, rotor_main, rotor_tail):
    o.parent = root

tris = 0
for o in (body, rotor_main, rotor_tail):
    o.data.calc_loop_triangles(); tris += len(o.data.loop_triangles)
print("TRIS", tris)

bpy.ops.export_scene.gltf(filepath=out_glb, export_format="GLB", use_selection=False,
                          export_apply=True, export_yup=True, export_materials="EXPORT")
print("EXPORTED", out_glb)
