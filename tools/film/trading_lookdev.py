# 트레이딩 엔진 대표 영상 — 모션그래픽 스타일 프레임(블렌더 헤드리스).
# 장면(연출): 국장·미장·코인 세 갈래 데이터(사이트의 시장 색)가 유리 고리 셋을 지나며 걸러지고, 남은 후보가 A·B·C 기둥에 쌓여
# A 기둥 맨 위 하나만 금색으로 켜진다(TR-2~TR-3). 숫자·종목명은 쓰지 않는다(D-7).
# 사용: blender -b --factory-startup -P tools/film/trading_lookdev.py -- --out <png> [--pct 50] [--samples 96]
import bpy, bmesh, math, sys, argparse, random
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser(); ap.add_argument('--out', required=True); ap.add_argument('--pct', type=int, default=50); ap.add_argument('--samples', type=int, default=96)
a = ap.parse_args(argv)
rng = random.Random(7)
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1,)
# 사이트 시장 색(a7c4c2·c7b9e6·e3d2b0)을 영상용으로 채도만 올린 것. 금색은 최종 후보 하나에만
KRX, US, COIN, GOLD = srgb('4fb3a6'), srgb('8f7ee6'), srgb('e8c89a'), srgb('e2b45c')

def nodes_of(mat):
    mat.use_nodes = True; nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    return nt, nt.nodes, nt.links
def emit_mat(name, col, strength):
    m = bpy.data.materials.new(name); nt, N, L = nodes_of(m)
    o = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); e.inputs['Color'].default_value = col; e.inputs['Strength'].default_value = strength
    L.new(e.outputs[0], o.inputs[0]); return m
def glass_mat(name, tint=(0.9, 0.92, 0.95, 1), rough=0.06):
    m = bpy.data.materials.new(name); nt, N, L = nodes_of(m)
    o = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0], o.inputs[0])
    b.inputs['Base Color'].default_value = tint; b.inputs['Roughness'].default_value = rough; b.inputs['Transmission Weight'].default_value = 1.0; b.inputs['IOR'].default_value = 1.45
    return m
def gold_mat():
    m = bpy.data.materials.new('gold'); nt, N, L = nodes_of(m)
    o = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0], o.inputs[0])
    b.inputs['Base Color'].default_value = GOLD; b.inputs['Metallic'].default_value = 1.0; b.inputs['Roughness'].default_value = 0.26
    b.inputs['Emission Color'].default_value = GOLD; b.inputs['Emission Strength'].default_value = 0.5
    return m
def dark_mat(name):
    m = bpy.data.materials.new(name); nt, N, L = nodes_of(m)
    o = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0], o.inputs[0])
    b.inputs['Base Color'].default_value = (0.012, 0.012, 0.014, 1); b.inputs['Roughness'].default_value = 0.22; b.inputs['Metallic'].default_value = 0.0
    return m

# 흐름 축: 세 갈래가 먼 곳에서 들어와 원점 근처(엔진)로 모이고 -Y 방향으로 고리 셋을 지난다
def bez(p0, p1, p2, p3, t):
    u = 1 - t
    return p0 * u ** 3 + p1 * 3 * u * u * t + p2 * 3 * u * t * t + p3 * t ** 3
STREAMS = [
    (KRX, Vector((-26, 34, 9)), Vector((-12, 20, 5)), Vector((-2, 7, 1.0))),
    (US, Vector((28, 38, -4)), Vector((12, 22, -1)), Vector((2, 7, 0.4))),
    (COIN, Vector((-4, 52, 15)), Vector((-1, 28, 8)), Vector((0, 8, 2.0))),
]
ENGINE = Vector((0, 2.0, 0.6))
RINGS = [Vector((0, -1.5, 0.6)), Vector((0, -5.0, 0.6)), Vector((0, -8.5, 0.6))]
COLS = {'A': (Vector((-1.7, -13.0, -2.2)), 11), 'B': (Vector((0.0, -13.6, -2.2)), 7), 'C': (Vector((1.7, -14.2, -2.2)), 4)}

def point_cloud(name, pts):
    me = bpy.data.meshes.new(name); me.from_pydata(pts, [], []); me.update()
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob
def scatter(ob, inst, size):
    ps = ob.modifiers.new('ps', 'PARTICLE_SYSTEM').particle_system; st = ps.settings
    st.count = len(ob.data.vertices); st.emit_from = 'VERT'; st.use_emit_random = False; st.frame_start = st.frame_end = 1; st.lifetime = 1000
    st.physics_type = 'NO'; st.render_type = 'OBJECT'; st.instance_object = inst; st.particle_size = size; st.size_random = 0.6
    st.use_rotations = False; ob.show_instancer_for_render = False
def dot(name, mat, r=0.05):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(0, 0, -200)); d = bpy.context.active_object; d.name = name; d.data.materials.append(mat); return d

# 1) 세 갈래 데이터 띠(입자) + 띠를 따라 가는 가는 빛줄 몇 가닥
for k, (col, p0, p1, p2) in enumerate(STREAMS):
    pts = []
    for i in range(2600):
        t = rng.random() ** 0.8
        c = bez(p0, p1, p2, ENGINE, t)
        spread = (1 - t) * 2.6 + 0.12
        pts.append(c + Vector((rng.gauss(0, spread), rng.gauss(0, spread * 0.7), rng.gauss(0, spread * 0.6))))
    ob = point_cloud('stream%d' % k, pts)
    scatter(ob, dot('dot%d' % k, emit_mat('m%d' % k, col, 4.2), 0.045), 1.0)
    for j in range(5):
        cu = bpy.data.curves.new('trail%d_%d' % (k, j), 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.008; cu.bevel_resolution = 2
        sp = cu.splines.new('POLY'); off = Vector((rng.gauss(0, 1.2), rng.gauss(0, 0.8), rng.gauss(0, 0.7)))
        n = 60; sp.points.add(n - 1)
        for i in range(n):
            t = i / (n - 1); c = bez(p0 + off * 1.6, p1 + off, p2 + off * 0.4, ENGINE, t)
            sp.points[i].co = (c.x, c.y, c.z, 1)
        tr = bpy.data.objects.new('trail', cu); sc.collection.objects.link(tr); tr.data.materials.append(emit_mat('t%d' % k, col, 1.4))

# 2) 엔진: 빛이 모이는 핵(작은 구) + 고리 셋(유리 + 가는 빛 테두리)
core = dot('core', emit_mat('core', (1, 0.97, 0.92, 1), 22.0), 0.22); core.location = ENGINE
for i, rc in enumerate(RINGS):
    R = 3.0 - i * 0.55
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=0.075, major_segments=160, minor_segments=24, location=rc, rotation=(math.radians(90), 0, 0))
    ring = bpy.context.active_object; ring.data.materials.append(glass_mat('ring%d' % i))
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=0.012, major_segments=160, minor_segments=8, location=rc + Vector((0, 0.09, 0)), rotation=(math.radians(90), 0, 0))
    edge = bpy.context.active_object; edge.data.materials.append(emit_mat('edge%d' % i, (0.85, 0.88, 0.95, 1), 1.8 - i * 0.35))
    # 고리를 지난 뒤 남는 입자(점점 줄어든다)와 밀려나 가라앉는 입자
    keep, drop = [], []
    n_keep = [900, 420, 160][i]
    for _ in range(n_keep):
        ang = rng.random() * 6.283; rr = abs(rng.gauss(0, R * 0.32))
        keep.append(rc + Vector((math.cos(ang) * rr, rng.uniform(-1.6, 0.2), math.sin(ang) * rr)))
    for _ in range([700, 380, 200][i]):
        ang = rng.random() * 6.283; rr = R * rng.uniform(1.05, 1.9)
        drop.append(rc + Vector((math.cos(ang) * rr, rng.uniform(-1.2, 0.6), math.sin(ang) * rr - rng.uniform(0.5, 3.5))))
    ob = point_cloud('keep%d' % i, keep); scatter(ob, dot('dk%d' % i, emit_mat('k%d' % i, (0.95, 0.94, 0.9, 1), 3.2 - i * 0.6), 0.035), 1.0)
    ob = point_cloud('drop%d' % i, drop); scatter(ob, dot('dd%d' % i, emit_mat('d%d' % i, (0.35, 0.36, 0.40, 1), 0.25), 0.03), 1.0)

# 3) A·B·C 기둥: 남은 후보가 아래부터 쌓인 유리 블록, A 맨 위 하나만 금색
gl = glass_mat('block', (0.82, 0.84, 0.88, 1), 0.12)
for name, (base, n) in COLS.items():
    for i in range(n):
        bpy.ops.mesh.primitive_cube_add(size=1, location=base + Vector((0, 0, 0.42 * i)))
        b = bpy.context.active_object; b.scale = (0.9, 0.9, 0.34)
        bv = b.modifiers.new('bv', 'BEVEL'); bv.width = 0.03; bv.segments = 3
        top = (name == 'A' and i == n - 1)
        b.data.materials.append(gold_mat() if top else gl)
        if top:
            # 금색 후보: 금속 몸체 + 가는 금빛 테두리(평평한 겨자색 판으로 보이지 않게)
            bpy.ops.mesh.primitive_cube_add(size=1, location=b.location); w = bpy.context.active_object; w.scale = b.scale
            wf = w.modifiers.new('wf', 'WIREFRAME'); wf.thickness = 0.014; w.data.materials.append(emit_mat('gold_edge', GOLD, 6.0))
        else:
            bpy.ops.mesh.primitive_cube_add(size=1, location=b.location); w = bpy.context.active_object; w.scale = b.scale
            wf = w.modifiers.new('wf', 'WIREFRAME'); wf.thickness = 0.010; w.data.materials.append(emit_mat('wf', (0.8, 0.82, 0.88, 1), 0.45))
    # 기둥 아래 가는 바닥선
    bpy.ops.mesh.primitive_plane_add(size=1, location=base + Vector((0, 0, -0.2))); pl = bpy.context.active_object; pl.scale = (1.1, 1.1, 1); pl.data.materials.append(emit_mat('foot', (0.6, 0.62, 0.68, 1), 0.4))
# 금색 후보 위 작은 금빛 조명
gold_top = COLS['A'][0] + Vector((0, 0, 0.42 * (COLS['A'][1] - 1)))
bpy.ops.object.light_add(type='POINT', location=gold_top + Vector((0, 0, 0.6))); lp = bpy.context.active_object; lp.data.energy = 30; lp.data.color = GOLD[:3]; lp.data.shadow_soft_size = 0.2
lp.visible_volume_scatter = False   # 공기 산란에는 비치지 않게(기둥 위 주황 얼룩 제거), 주변 유리에만 금빛

# 4) 바닥: 아주 어두운 반사면(장면이 떠 있는 공간이 아니라 무대 위로 읽히게)
bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -2.45)); fl = bpy.context.active_object; fl.data.materials.append(dark_mat('floor'))

# 5) 공기: 옅은 산란(빛줄이 보이게)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
wn = w.node_tree.nodes; wl = w.node_tree.links
for n in list(wn): wn.remove(n)
wo = wn.new('ShaderNodeOutputWorld'); bg = wn.new('ShaderNodeBackground'); bg.inputs[0].default_value = (0.0012, 0.0012, 0.0014, 1); bg.inputs[1].default_value = 1.0
vs = wn.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = 0.0035; vs.inputs['Anisotropy'].default_value = 0.72
wl.new(bg.outputs[0], wo.inputs['Surface']); wl.new(vs.outputs[0], wo.inputs['Volume'])
# 위에서 떨어지는 좁은 빛 하나(엔진 쪽)
bpy.ops.object.light_add(type='SPOT', location=(0, 0, 14)); spt = bpy.context.active_object; spt.data.energy = 900; spt.data.spot_size = math.radians(24); spt.data.spot_blend = 0.6
spt.rotation_euler = (0, 0, 0); spt.data.color = (0.9, 0.92, 1.0)

# 6) 카메라: 흐름을 따라 비스듬히, 둘째 고리에 초점
# 기둥 뒤 낮은 곳에서 엔진 쪽을 본다: 앞 = 금색 후보(초점), 가운데 = 고리, 뒤 = 멀리서 모여드는 세 빛줄기(빛망울)
bpy.ops.object.camera_add(location=(6.2, -26.0, 1.1)); cam = bpy.context.active_object; sc.camera = cam
tgt = Vector((-1.9, 2.5, 1.2)); cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.lens = 46; cam.data.dof.use_dof = True; cam.data.dof.focus_distance = (gold_top - cam.location).length; cam.data.dof.aperture_fstop = 2.4
cam.data.clip_end = 400

try: sc.render.engine = 'CYCLES'
except TypeError as e: print('engine', e)
prefs = bpy.context.preferences.addons['cycles'].preferences
for dev_type in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = dev_type; prefs.get_devices()
        if any(d.type == dev_type for d in prefs.devices):
            for d in prefs.devices: d.use = d.type == dev_type
            break
    except Exception as e: print('device', e)
sc.cycles.device = 'GPU'; sc.cycles.samples = a.samples; sc.cycles.use_denoising = True
try: sc.cycles.denoiser = 'OPTIX'
except Exception: pass
sc.cycles.volume_bounces = 1; sc.cycles.max_bounces = 8; sc.cycles.transmission_bounces = 8
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080; sc.render.resolution_percentage = a.pct
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print('view', e)
sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = a.out
bpy.ops.render.render(write_still=True)
print('WROTE', a.out)
