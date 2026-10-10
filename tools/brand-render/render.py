# TERDIEN 입체 금속 로고 — 홈 히어로용 6초 반복 영상 프레임(Blender Cycles).
# 원본 도형: public/brand/terdien-wordmark.svg (src/lib/logo.mjs → npm run brand).
# 사용:
#   blender -b --factory-startup -P tools/brand-render/render.py -- --still 0 --samples 64      # 검수 스틸
#   blender -b --factory-startup -P tools/brand-render/render.py -- --frames 0-179               # 전체 프레임
# 출력: tools/brand-render/out/frames/####.png (2560×720, 검정 바탕 — 사이트에서 mix-blend-mode: screen 으로 겹친다)
#
# SPEC (수치로 고정)
#   캔버스 2560×720 · 30fps · 180프레임(6초) 반복 · 무음
#   모델: 대문자 높이 1.435(가로 10) · 두께 = 대문자의 24% · 모서리 둥글림 = 대문자의 2.2%
#   재질: 글자 크롬(금속 1·거칠기 0.13) · I 광택 금(#E2B45C, 거칠기 0.16)
#   카메라: 정면에서 살짝 위(0.4, -24, 3.2), 70mm · 로고는 -7° 돌려 오른쪽으로 깊이가 보이게
#   움직임 1개: 빛줄기(카메라에는 안 보이고 반사로만 보이는 세로 띠)가 왼쪽 밖 → 오른쪽 밖으로 훑는다(프레임 18~132, 양 끝은 화면 밖이라 이음매 없음)
#            + 로고가 수직축으로 -7°±3°, 수평축으로 ±0.3°(크롬 지평선이 크게 움직이지 않게) 천천히 흔들림(sin, 180프레임 한 주기)
#   조명: 위 키 · 좌우 림(푸른/따뜻한) · 카메라 뒤 그라데이션 판(앞면 크롬 반사) · 스튜디오 HDRI(반사 전용)
import bpy, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SVG = os.path.join(ROOT, 'public', 'brand', 'terdien-wordmark.svg')
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', 'frames')
N, FPS, W, H = 180, 30, 2560, 720
SAMPLES = int(arg('--samples', '128'))

# ---------- 장면 초기화 ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
import addon_utils
addon_utils.enable('io_curve_svg', default_set=True)
scn = bpy.context.scene
scn.frame_start, scn.frame_end, scn.render.fps = 0, N - 1, FPS

# ---------- 로고 가져오기·정리 ----------
before = set(bpy.data.objects)
bpy.ops.import_curve.svg(filepath=SVG)
curves = [o for o in bpy.data.objects if o not in before and o.type == 'CURVE']
# 금색 = I(가장 좁은 글자)
def width(o): return max((o.matrix_world @ Vector(c)).x for c in o.bound_box) - min((o.matrix_world @ Vector(c)).x for c in o.bound_box)
GOLD_OBJ = min(curves, key=width)
def is_gold(o): return o is GOLD_OBJ
# 전체 경계로 가운데 정렬·가로 10 으로
pts = [o.matrix_world @ Vector(c) for o in curves for c in o.bound_box]
minx, maxx = min(p.x for p in pts), max(p.x for p in pts)
miny, maxy = min(p.y for p in pts), max(p.y for p in pts)
s = 10.0 / (maxx - minx)
cx, cy = (minx + maxx) / 2, (miny + maxy) / 2
root = bpy.data.objects.new('logo', None); scn.collection.objects.link(root)
CAP = (maxy - miny) * s * (100 / 104)   # viewBox 위아래 여백 2+2 를 뺀 대문자 높이
for o in curves:
    o.location = ((o.location.x - cx) * s, (o.location.y - cy) * s, 0)
    o.scale = (o.scale.x * s, o.scale.y * s, 1)
    bpy.context.view_layer.objects.active = o
d_ext, d_bev = 0.12 * CAP, 0.022 * CAP
for o in curves:
    cu = o.data
    cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    k = 1 / (o.scale.x)                    # 곡선 값은 개체 배율 전 단위
    cu.extrude = d_ext * k; cu.bevel_depth = d_bev * k; cu.bevel_resolution = 5; cu.offset = -d_bev * k
    cu.resolution_u = 24
    o.parent = root
# 세운다: SVG 평면(XY, +Z 를 봄) → -Y 를 보게
root.rotation_euler = (math.radians(90), 0, 0)

# ---------- 재질 ----------
def principled(name, base, metal, rough, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.05
    return m
CHROME = principled('chrome', (0.86, 0.88, 0.91), 1.0, 0.035)   # 거칠면 판 반사가 번져 지평선이 사라진다(측정: 0.11 → 판에서 ±0.13 번짐)
GOLD = principled('gold', (0.82, 0.43, 0.08), 1.0, 0.06, coat=0.25)
for o in curves:
    o.data.materials.clear(); o.data.materials.append(GOLD if is_gold(o) else CHROME)

# ---------- 환경: 반사용 스튜디오 HDRI, 카메라에는 검정 ----------
world = bpy.data.worlds.new('w'); scn.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
env = nt.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(os.path.join(bpy.utils.system_resource('DATAFILES', path='studiolights/world'), 'studio.exr'))
mapn = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord')
mapn.inputs['Rotation'].default_value = (0, 0, math.radians(200))
bgr = nt.nodes.new('ShaderNodeBackground'); bgr.inputs['Strength'].default_value = 1.0
black = nt.nodes.new('ShaderNodeBackground'); black.inputs['Color'].default_value = (0, 0, 0, 1)
lp = nt.nodes.new('ShaderNodeLightPath'); mix = nt.nodes.new('ShaderNodeMixShader'); out = nt.nodes.new('ShaderNodeOutputWorld')
nt.links.new(tc.outputs['Generated'], mapn.inputs['Vector']); nt.links.new(mapn.outputs['Vector'], env.inputs['Vector'])
nt.links.new(env.outputs['Color'], bgr.inputs['Color'])
nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
nt.links.new(bgr.outputs['Background'], mix.inputs[1]); nt.links.new(black.outputs['Background'], mix.inputs[2])
nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])

# ---------- 조명 ----------
def area(name, loc, rot, size, energy, color=(1, 1, 1), sy=None):
    L = bpy.data.lights.new(name, 'AREA'); L.energy = energy; L.color = color
    if sy: L.shape = 'RECTANGLE'; L.size = size; L.size_y = sy
    else: L.size = size
    o = bpy.data.objects.new(name, L); o.location = loc; o.rotation_euler = rot; scn.collection.objects.link(o)
    o.visible_camera = False   # 뒤쪽 림 조명이 모서리로 비쳐 선처럼 보이지 않게
    return o
area('key', (0, -10, 9), (math.radians(48), 0, 0), 12, 700, (1.0, 0.97, 0.93))
area('rimL', (-9, 4, 2), (math.radians(-100), 0, math.radians(-60)), 5, 420, (0.75, 0.85, 1.0))
area('rimR', (9, 4, 2), (math.radians(-100), 0, math.radians(60)), 5, 420, (1.0, 0.9, 0.78))

# 크롬 앞면에 비칠 그라데이션 판(카메라 뒤, 카메라에는 안 보임): 위는 밝고 아래로 어두워지는 고전적인 크롬 반사
card_mat = bpy.data.materials.new('card'); card_mat.use_nodes = True
cn = card_mat.node_tree.nodes; cn.clear()
ctc = cn.new('ShaderNodeTexCoord'); csep = cn.new('ShaderNodeSeparateXYZ'); cramp = cn.new('ShaderNodeValToRGB')
# 앞면 반사가 닿는 판 높이(Generated Y): 글자 아래 ≈0.15 ~ 위 ≈0.30(--debug-card 색 띠로 측정). 그 안에 지평선을 둔다:
# 아래 = 바닥 반사(회색) → 지평선 바로 아래 가장 어둡고 → 위 = 하늘(흰색). 고전적인 크롬 띠.
ramp = cramp.color_ramp
ramp.elements[0].position = 0.19; ramp.elements[0].color = (0.34, 0.35, 0.38, 1)
ramp.elements[1].position = 0.31; ramp.elements[1].color = (1, 1, 1, 1)
# 측정: 지평선 0.212 가 글자 위에서 82% 지점 → 글자 ≈ 0.193(아래) ~ 0.30(위). 지평선은 위에서 55%(0.243)에
for pos, col in [(0.226, (0.05, 0.053, 0.06, 1)), (0.243, (0.012, 0.014, 0.017, 1)), (0.251, (0.62, 0.65, 0.70, 1)), (0.275, (0.92, 0.94, 0.97, 1))]:
    e = ramp.elements.new(pos); e.color = col
if '--debug-card' in argv:   # 진단: 판 높이를 0.05 간격 색 띠로
    ramp.interpolation = 'CONSTANT'
    while len(ramp.elements) > 1: ramp.elements.remove(ramp.elements[-1])
    import colorsys
    ramp.elements[0].position = 0; ramp.elements[0].color = (*colorsys.hsv_to_rgb(0, 1, 1), 1)
    for k in range(1, 20): e = ramp.elements.new(k * 0.05); e.color = (*colorsys.hsv_to_rgb((k * 0.05 * 0.8), 1, 1 if k % 2 else 0.4), 1)
cem = cn.new('ShaderNodeEmission'); cem.inputs['Strength'].default_value = 2.6
cout = cn.new('ShaderNodeOutputMaterial')
L_ = card_mat.node_tree.links
L_.new(ctc.outputs['Generated'], csep.inputs['Vector']); L_.new(csep.outputs['Y'], cramp.inputs['Fac'])
L_.new(cramp.outputs['Color'], cem.inputs['Color']); L_.new(cem.outputs['Emission'], cout.inputs['Surface'])
bpy.ops.mesh.primitive_plane_add(size=1)
card = bpy.context.active_object; card.name = 'card'
card.scale = (60, 26, 1); card.location = (0, -34, 1.5); card.rotation_euler = (math.radians(90), 0, 0)
card.data.materials.append(card_mat); card.visible_camera = False; card.visible_shadow = False

# 빛줄기: 카메라에는 안 보이고 반사(광택)로만 보인다
sweep_mat = bpy.data.materials.new('sweep'); sweep_mat.use_nodes = True
sn = sweep_mat.node_tree.nodes; sn.clear()
em = sn.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 30; em.inputs['Color'].default_value = (1, 0.98, 0.94, 1)
so = sn.new('ShaderNodeOutputMaterial'); sweep_mat.node_tree.links.new(em.outputs['Emission'], so.inputs['Surface'])
bpy.ops.mesh.primitive_plane_add(size=1)
sweep = bpy.context.active_object; sweep.name = 'sweep'
sweep.scale = (0.22, 14, 1); sweep.rotation_euler = (math.radians(90), math.radians(-18), 0); sweep.data.materials.append(sweep_mat)
sweep.visible_camera = False; sweep.visible_shadow = False

# ---------- 카메라 ----------
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scn.collection.objects.link(cam); scn.camera = cam
cam.data.lens = 70; cam.location = (0.4, -24, 3.2)
tgt = bpy.data.objects.new('tgt', None); scn.collection.objects.link(tgt)
c = cam.constraints.new('TRACK_TO'); c.target = tgt; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'

# ---------- 움직임(프레임마다 직접 값 — 반복 이음매 없음) ----------
def smooth(e0, e1, x):
    t = min(1, max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t)
def pose(f):
    ph = 2 * math.pi * f / N
    root.rotation_euler = (math.radians(90 + 0.3 * math.sin(ph + math.pi / 2)), 0, math.radians(-7 + 3.0 * math.sin(ph)))
    u = smooth(18, 132, f)
    sweep.location = (-13 + 26 * u, -7, 1.2)

# ---------- 렌더 설정 ----------
r = scn.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'; r.image_settings.color_depth = '8'
cy_ = scn.cycles; cy_.device = 'GPU'; cy_.samples = SAMPLES; cy_.use_adaptive_sampling = True; cy_.use_denoising = True
cy_.max_bounces = 10; cy_.glossy_bounces = 6
prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
for dv in prefs.devices: dv.use = dv.type == 'OPTIX'
scn.view_settings.view_transform = 'AgX'
try: scn.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass

os.makedirs(OUT, exist_ok=True)
if arg('--still') is not None:
    frames = [int(x) for x in arg('--still').split(',')]
else:
    a, b = (arg('--frames', f'0-{N - 1}')).split('-'); frames = range(int(a), int(b) + 1)
for f in frames:
    scn.frame_set(f); pose(f)
    r.filepath = os.path.join(OUT, f'{f:04d}.png')
    bpy.ops.render.render(write_still=True)
    print(f'frame {f} done', flush=True)
