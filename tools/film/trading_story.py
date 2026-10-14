# 트레이딩 대표 영상 — 홈페이지 트레이딩 15비트를 블렌더 3D 모션그래픽으로(대표님 2026-10-12: "썸네일 품질 그대로, 자체 생성 모션그래픽, 맨 끝에서만 실제 연결").
# 한 3D 공간에 장마다 무대를 두고 카메라가 이어 날아간다.
#   A 수집(0~7초)    : 유리 터미널(TUI)에 API 로그 → 등락률 캡슐이 떨어져 시장별 레일 → 선 → 엔진으로
#   B 스캔·등급(7~16): 엔진에서 원판으로 퍼진 점(종목) → 고리 둘이 좁혀지며 걸러짐 → 스캔 빔 → A·B·C 유리 기둥, 금색 하나
#   C 시나리오(16~22): 금색이 날아가 유리 봉 차트로(봉 모양 = 실제 BTC 4시간봉 공개 시세) → '지금' 선 → 경로 셋(돌파·눌림·무효화)
#   D 매매(22~28)   : 지금 오른쪽 봉이 돌파 경로를 따라 자라고 → 1·2차 매수 물결 → 목표가 매도 → 매수~매도 띠
#   E 24시간(28~33) : 차트가 점으로 접혀 24시간 고리로 → 국장·미장·코인 호, 금색 바늘
#   F 실제(33~35)   : 유리판에 실제 데스크 화면(코인 데스크 정지 화면) → 화면을 채움(편집에서 실제 화면으로 이어 붙임)
# 숫자·종목명·코드는 넣지 않는다(AGENTS 안전선). 로그 글은 개수·주소만.
# 사용: blender -b --factory-startup -P tools/film/trading_story.py -- --out <png 또는 폴더/> [--frame 360] [--range 0-839] [--pct 50] [--samples 64] [--engine cycles|eevee]
import bpy, bmesh, math, sys, os, argparse, random, re
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True)
ap.add_argument('--frame', type=int, default=-1)
ap.add_argument('--frames', default='')           # 여러 장면 정지 화면을 한 번에: 36,96,158 → <out>/0036.png …
ap.add_argument('--range', default='')
ap.add_argument('--pct', type=int, default=50)
ap.add_argument('--samples', type=int, default=64)
ap.add_argument('--engine', default='cycles')
ap.add_argument('--bars', default='')             # data/film/trading/bars.js (BTC 4시간봉 공개 시세)
ap.add_argument('--real', default='')             # 실제 데스크 정지 화면(마지막 유리판)
ap.add_argument('--save', default='')
ap.add_argument('--build-only', action='store_true')   # 장면만 짓고 끝(렌더 없음 · 문법 점검)
a = ap.parse_args(argv)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
BARS_JS = a.bars or os.path.join(ROOT, 'data', 'film', 'trading', 'bars.js')
REAL_PNG = a.real or os.path.join(ROOT, 'data', 'film', 'trading', 'coin-still2.png')
FONT_MONO = 'C:/Windows/Fonts/consola.ttf'
FONT_KO = 'C:/Windows/Fonts/malgunbd.ttf'

FPS = 24
def F(t): return int(round(t * FPS))
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
sc.render.fps = FPS; sc.frame_start = 0; sc.frame_end = F(35.0) - 1
rng = random.Random(11)

def srgb(h, a=1.0):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (a,)
KRX, US, COIN, GOLD = srgb('4fb3a6'), srgb('8f7ee6'), srgb('e8c89a'), srgb('e2b45c')
UP, DN, ORANGE, WHITE, GREY = srgb('ff5a6a'), srgb('4d8fff'), srgb('ff9a3c'), (0.92, 0.92, 0.93, 1), srgb('8a8780')
MKT = [KRX, US, COIN]

# ───────── 재질 ─────────
def nodes_of(m):
    m.use_nodes = True; nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    return nt, nt.nodes, nt.links
_mats = {}
def glow(name, col, strength):
    # 물체 색(obj.color)의 RGB를 곱하고 A로 투명도를 섞는 발광 재질 — 물체마다 색·나타남을 따로 키프레임
    key = (name, tuple(round(c, 4) for c in col), strength)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new(name); nt, N, L = nodes_of(m)
    o = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader')
    info = N.new('ShaderNodeObjectInfo'); mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1.0
    mul.inputs[6].default_value = col; L.new(info.outputs['Color'], mul.inputs[7]); L.new(mul.outputs[2], e.inputs['Color']); e.inputs['Strength'].default_value = strength
    L.new(info.outputs['Alpha'], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(e.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs[0])
    try: m.surface_render_method = 'BLENDED'
    except Exception: pass
    _mats[key] = m; return m
def glass(name, tint=(0.86, 0.88, 0.92, 1), rough=0.08, edge=None):
    m = bpy.data.materials.new(name); nt, N, L = nodes_of(m)
    o = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); info = N.new('ShaderNodeObjectInfo')
    b.inputs['Base Color'].default_value = tint; b.inputs['Roughness'].default_value = rough; b.inputs['Transmission Weight'].default_value = 1.0; b.inputs['IOR'].default_value = 1.45
    if edge: b.inputs['Emission Color'].default_value = edge[0]; b.inputs['Emission Strength'].default_value = edge[1]
    L.new(info.outputs['Alpha'], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs[0])
    try: m.surface_render_method = 'BLENDED'
    except Exception: pass
    return m
def solid(name, col, rough=0.3, metal=0.0, emit=None):
    m = bpy.data.materials.new(name); nt, N, L = nodes_of(m)
    o = N.new('ShaderNodeOutputMaterial'); b = N.new('ShaderNodeBsdfPrincipled'); L.new(b.outputs[0], o.inputs[0])
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = emit[0]; b.inputs['Emission Strength'].default_value = emit[1]
    return m

# ───────── 키프레임 도우미 ─────────
def key(obj, path, t, val, interp='BEZIER', index=-1):
    setattr(obj, path, val) if not isinstance(val, (tuple, list, Vector)) or path not in ('color',) else None
    if path == 'color': obj.color = val
    elif isinstance(val, (tuple, list, Vector)): setattr(obj, path, val)
    obj.keyframe_insert(path, frame=F(t), index=index)
    ad = obj.animation_data
    if ad and ad.action:
        for fc in fcurves_of(ad.action):
            if fc.data_path == path:
                for kp in fc.keyframe_points:
                    if abs(kp.co[0] - F(t)) < 0.5: kp.interpolation = interp
def fcurves_of(act):
    if hasattr(act, 'fcurves'):
        try: return list(act.fcurves)
        except Exception: pass
    out = []
    for layer in getattr(act, 'layers', []):
        for strip in layer.strips:
            for cb in getattr(strip, 'channelbags', []): out += list(cb.fcurves)
    return out
def show(obj, t_in, t_out=None, col=None, fade=0.25):
    # obj.color 의 A(투명도)로 나타났다 사라짐
    c = list(col or obj.color); c[3] = 0; key(obj, 'color', max(0, t_in - fade), tuple(c)); c[3] = 1; key(obj, 'color', t_in, tuple(c))
    if t_out is not None: key(obj, 'color', t_out, tuple(c)); c[3] = 0; key(obj, 'color', t_out + fade, tuple(c))
def hide_all_but(obj, t0, t1):
    obj.hide_render = True; obj.keyframe_insert('hide_render', frame=0)
    if t0 > 0: obj.keyframe_insert('hide_render', frame=max(0, F(t0) - 1))
    obj.hide_render = False; obj.keyframe_insert('hide_render', frame=F(t0))
    obj.hide_render = False; obj.keyframe_insert('hide_render', frame=F(t1))
    obj.hide_render = True; obj.keyframe_insert('hide_render', frame=F(t1) + 1)
    for fc in fcurves_of(obj.animation_data.action):
        if fc.data_path == 'hide_render':
            for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'

def link(o, coll=None): (coll or sc.collection).objects.link(o); return o
def cube(name, loc, size, mat, bevel=0.0):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bm.to_mesh(me); bm.free()
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.scale = size; me.materials.append(mat)
    if bevel: bv = o.modifiers.new('bv', 'BEVEL'); bv.width = bevel; bv.segments = 3
    return o
def sphere(name, loc, r, mat, seg=16):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(8, seg // 2), radius=r); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new(name, me)); o.location = loc; me.materials.append(mat); return o
def text(name, body, loc, size, mat, font=FONT_MONO, align='LEFT', rot=(math.radians(90), 0, 0)):
    cu = bpy.data.curves.new(name, 'FONT'); cu.body = body; cu.font = bpy.data.fonts.load(font, check_existing=True); cu.size = size; cu.align_x = align
    o = link(bpy.data.objects.new(name, cu)); o.location = loc; o.rotation_euler = rot; cu.materials.append(mat); return o
def curve_line(name, pts, mat, width=0.02, closed=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = width; cu.bevel_resolution = 3; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts): sp.points[i].co = (p[0], p[1], p[2], 1)
    sp.use_cyclic_u = closed
    o = link(bpy.data.objects.new(name, cu)); cu.materials.append(mat); return o
def draw_on(o, t0, t1, interp='BEZIER'):
    # 곡선이 처음부터 끝까지 그려지는 연출(bevel_factor_end 0 → 1)
    cu = o.data; cu.bevel_factor_end = 0.0; cu.keyframe_insert('bevel_factor_end', frame=F(t0)); cu.bevel_factor_end = 1.0; cu.keyframe_insert('bevel_factor_end', frame=F(t1))
    for fc in fcurves_of(cu.animation_data.action):
        for kp in fc.keyframe_points: kp.interpolation = interp

# ───────── 데이터: 실제 BTC 4시간봉(공개 시세) — 봉 모양만 쓴다(숫자는 화면에 없다) ─────────
raw = open(BARS_JS, encoding='utf-8').read()
BARS = [list(map(float, m.split(','))) for m in re.findall(r'\[([0-9.,\-]+)\]', raw[raw.index('['):])]
BARS = [b for b in BARS if len(b) >= 6]
print('bars', len(BARS))

# ───────── 세계: 어두운 반사 바닥 + 옅은 산란 + 위에서 떨어지는 좁은 빛 ─────────
bpy.ops.mesh.primitive_plane_add(size=600, location=(30, 0, -2.6)); floor = bpy.context.active_object
floor.data.materials.append(solid('floor', (0.012, 0.012, 0.014, 1), rough=0.24))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; wn = w.node_tree.nodes; wl = w.node_tree.links
for n in list(wn): wn.remove(n)
wo = wn.new('ShaderNodeOutputWorld'); bg = wn.new('ShaderNodeBackground'); bg.inputs[0].default_value = (0.0012, 0.0012, 0.0014, 1); bg.inputs[1].default_value = 1.0
vs = wn.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = 0.0028; vs.inputs['Anisotropy'].default_value = 0.72
wl.new(bg.outputs[0], wo.inputs['Surface']); wl.new(vs.outputs[0], wo.inputs['Volume'])
for x in (0, 20, 44):
    bpy.ops.object.light_add(type='SPOT', location=(x, -1.0, 13)); s = bpy.context.active_object; s.data.energy = 700; s.data.spot_size = math.radians(28); s.data.spot_blend = 0.6; s.data.color = (0.9, 0.92, 1.0)

# ═══════════ A. 수집 — 유리 터미널(TUI) ═══════════
PA = Vector((0, 0, 1.6))
term = cube('term', PA, (3.2, 0.04, 2.0), glass('term_glass', (0.06, 0.065, 0.075, 1), 0.18, edge=(WHITE, 0.0)), bevel=0.03)
frame_edge = cube('term_edge', PA, (3.2, 0.041, 2.0), glow('edge', (0.75, 0.77, 0.82, 1), 0.6))
wf = frame_edge.modifiers.new('wf', 'WIREFRAME'); wf.thickness = 0.012
txt_dim = glow('txt_dim', (0.55, 0.56, 0.6, 1), 1.6); txt_hi = glow('txt_hi', (0.92, 0.92, 0.94, 1), 2.4)
X0, ZT = PA.x - 3.0, PA.z + 1.72
for o in (text('hdr', 'terdien-feed', (X0, -0.06, ZT), 0.17, txt_hi), text('hdr_live', '● LIVE', (X0 + 1.75, -0.06, ZT), 0.17, glow('live', UP, 3.0)),
          text('hdr_r', '국장 · 미장 · 코인', (PA.x + 3.0, -0.06, ZT), 0.15, txt_dim, font=FONT_KO, align='RIGHT')):
    o.color = (1, 1, 1, 1)
cube('div_h', (PA.x, -0.05, ZT - 0.18), (3.0, 0.002, 0.004), glow('line', (0.4, 0.41, 0.45, 1), 1.5))
cube('div_v', (PA.x + 0.25, -0.05, PA.z - 0.1), (0.004, 0.002, 1.62), glow('line', (0.4, 0.41, 0.45, 1), 1.5))
LOGS = ['GET  kr/quotes      2,714   200  12ms', 'WS   crypto/trades  1,284/s  OPEN', 'GET  us/bars-1m     5,321   200  31ms', 'GET  kr/orderbook   10 lv   200   8ms',
        'WS   kr/ticks       3,402/s  OPEN', 'GET  us/quotes      5,321   200  27ms', 'GET  fx/usdkrw      1       200   4ms', 'WS   us/trades      2,118/s  OPEN',
        'GET  kr/bars-1m     2,714   200  19ms', 'WS   crypto/book    20 lv    OPEN']
for i, s in enumerate(LOGS):
    o = text(f'log{i}', s, (X0, -0.06, ZT - 0.42 - i * 0.29), 0.125, txt_dim if i % 3 else txt_hi); o.color = (1, 1, 1, 0)
    show(o, 0.45 + i * 0.2, fade=0.12)
# 오른쪽 칸: 시장 표 — 시장 점 · 거래량 막대 · 등락률 칸(종목명·숫자 없이)
cells = []
for r in range(10):
    z = ZT - 0.42 - r * 0.29; m = r % 3; up = rng.random() > 0.45
    d = sphere(f'mk{r}', (PA.x + 0.5, -0.07, z + 0.05), 0.045, glow('mk', MKT[m], 4.0), 10); d.color = (1, 1, 1, 0); show(d, 0.6 + r * 0.12, fade=0.15)
    bw = 0.35 + rng.random() * 0.9
    b = cube(f'vb{r}', (PA.x + 0.7 + bw / 2, -0.06, z + 0.05), (bw / 2, 0.004, 0.035), glow('vb', (0.35, 0.36, 0.4, 1), 1.4)); b.color = (1, 1, 1, 0); show(b, 0.7 + r * 0.12, fade=0.2)
    c = cube(f'cell{r}', (PA.x + 2.55, -0.065, z + 0.05), (0.32, 0.012, 0.085), glow('cell', UP if up else DN, 2.2), bevel=0.02); c.color = (1, 1, 1, 0); show(c, 0.8 + r * 0.12, fade=0.15)
    cells.append((c, m, up, z))
# 레일 셋(시장별) — 터미널 앞 아래에서 오른쪽 엔진(x=20)으로. 1분 눈금
RAIL_Z = [0.15, -0.55, -1.25]; RAIL_Y = -1.6; RAIL_X0, RAIL_X1 = 1.0, 17.6
for m in range(3):
    r = curve_line(f'rail{m}', [(RAIL_X0, RAIL_Y, RAIL_Z[m]), (RAIL_X1, RAIL_Y, RAIL_Z[m])], glow('rail', MKT[m], 1.2), width=0.008); draw_on(r, 2.3, 3.4)
    for k in range(28):
        x = RAIL_X0 + 0.6 * k
        tk = cube(f'tick{m}_{k}', (x, RAIL_Y, RAIL_Z[m] + 0.05), (0.004, 0.004, 0.05), glow('tick', MKT[m], 1.0)); tk.color = (1, 1, 1, 0); show(tk, 2.5 + k * 0.03, fade=0.15)
# 등락률 칸이 캡슐로 떨어져 나와 레일로 → 레일을 따라 오른쪽으로(눈금에 맞춰 톡톡) → 엔진으로 빨려 듦
for i, (c, m, up, z) in enumerate(cells):
    for j in range(2):
        t0 = 2.4 + i * 0.11 + j * 0.55
        cap = sphere(f'cap{i}_{j}', c.location.copy(), 0.07, glow('cap', UP if up else DN, 3.2), 14); cap.scale = (2.4, 1, 1); cap.color = (1, 1, 1, 0)
        show(cap, t0, fade=0.1)
        key(cap, 'location', t0, c.location.copy())
        key(cap, 'location', t0 + 0.35, c.location + Vector((0.1, -0.9, -0.15)))
        xg = RAIL_X0 + 0.6 * (1 + (i * 2 + j) % 6)
        key(cap, 'location', t0 + 0.85, Vector((xg, RAIL_Y, RAIL_Z[m] + 0.09)))
        key(cap, 'location', t0 + 2.6, Vector((RAIL_X1 - 1.2 - rng.random(), RAIL_Y, RAIL_Z[m] + 0.09)), interp='LINEAR')
        key(cap, 'location', t0 + 3.3, Vector((20.0, 0.0, 0.8)))
        key(cap, 'scale', t0 + 2.6, (2.4, 1, 1)); key(cap, 'scale', t0 + 3.3, (0.2, 0.2, 0.2))
# 시장별 선(등락률이 같은 1분 눈금에 찍혀 선이 됨) — 레일 위로 그려졌다가 엔진 쪽으로 풀려 나감
for m in range(3):
    pts, v = [], 0.0
    for k in range(60):
        v += rng.gauss(0, 0.06); v *= 0.96
        pts.append((RAIL_X0 + k * (RAIL_X1 - RAIL_X0) / 59, RAIL_Y + 0.02, RAIL_Z[m] + 0.32 + v))
    ln = curve_line(f'mline{m}', pts, glow('mline', MKT[m], 3.0), width=0.012); draw_on(ln, 3.6, 5.4, 'LINEAR')
    cu = ln.data; cu.bevel_factor_start = 0.0; cu.keyframe_insert('bevel_factor_start', frame=F(5.6)); cu.bevel_factor_start = 1.0; cu.keyframe_insert('bevel_factor_start', frame=F(7.0))

# ═══════════ B. 엔진 · 스캔 · 등급 ═══════════
PE = Vector((20.0, 0.0, 0.8))
core = sphere('core', PE, 0.22, glow('core', (1, 0.97, 0.92, 1), 22.0), 24); core.color = (1, 1, 1, 1)
for t, s in ((5.6, 0.6), (6.2, 1.25), (6.5, 0.95), (6.9, 1.3), (7.2, 1.0), (7.6, 0.0)): key(core, 'scale', t, (s, s, s))
# 세 줄기(엔진으로 빨려 드는 입자 띠) — 5.4~7.4초
for m, (p0, p1) in enumerate(((Vector((9, -1.6, 0.2)), Vector((14, -0.8, 0.6))), (Vector((9, -1.6, -0.6)), Vector((14, -0.9, 0.3))), (Vector((9, -1.6, -1.3)), Vector((14, -1.0, 0.1))))):
    for k in range(70):
        u = k / 69; q = p0.lerp(p1, u) + Vector((rng.gauss(0, 0.25), rng.gauss(0, 0.15), rng.gauss(0, 0.2))) * (1 - u)
        d = sphere(f'st{m}_{k}', q, 0.028, glow('st', MKT[m], 5.0), 8); d.color = (1, 1, 1, 0)
        t0 = 5.3 + u * 0.8 + rng.random() * 0.3; show(d, t0, fade=0.1)
        key(d, 'location', t0, q); key(d, 'location', t0 + 0.9, PE.copy(), interp='BEZIER'); key(d, 'scale', t0 + 0.9, (0.3, 0.3, 0.3))
        d.color = (1, 1, 1, 0); key(d, 'color', t0 + 0.92, (1, 1, 1, 0))
# 원판: 점 1개 = 1종목(시장색). 엔진에서 퍼져 나간다
DISK = []
for k in range(330):
    r = 3.1 * math.sqrt(rng.random()); ang = rng.random() * 6.283; m = rng.randrange(3)
    tgt = PE + Vector((math.cos(ang) * r, -0.2, math.sin(ang) * r * 0.62))
    d = sphere(f'dot{k}', PE.copy(), 0.045, glow('dot', MKT[m], 3.4), 8); d.color = (1, 1, 1, 0)
    t0 = 7.4 + r / 3.1 * 0.6 + rng.random() * 0.2
    key(d, 'color', t0 - 0.05, (1, 1, 1, 0)); key(d, 'color', t0 + 0.1, (1, 1, 1, 1))
    key(d, 'location', t0, PE.copy()); key(d, 'location', t0 + 0.8, tgt)
    DISK.append((d, r, tgt, m))
# 고리 둘: 시총·거래대금·가격(바깥) → 데이터 품질(안쪽)
ring_mat = glass('ring', (0.9, 0.92, 0.95, 1), 0.06)
for i, (r0, r1, t0) in enumerate(((3.4, 2.35, 8.6), (2.35, 1.6, 10.2))):
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.03, major_segments=160, minor_segments=20, location=PE + Vector((0, -0.25, 0)), rotation=(math.radians(90), 0, 0))
    rg = bpy.context.active_object; rg.data.materials.append(ring_mat)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.006, major_segments=160, minor_segments=8, location=PE + Vector((0, -0.29, 0)), rotation=(math.radians(90), 0, 0))
    ed = bpy.context.active_object; ed.data.materials.append(glow('ring_edge', (0.85, 0.88, 0.95, 1), 2.2)); ed.color = (1, 1, 1, 1)
    for o in (rg, ed):
        o.scale = (r0, r0, r0 * 0.62); key(o, 'scale', t0 - 0.9, (r0 * 1.15, r0 * 1.15, r0 * 0.62 * 1.15)); key(o, 'scale', t0, (r0, r0, r0 * 0.62)); key(o, 'scale', t0 + 1.1, (r1, r1, r1 * 0.62))
        hide_all_but(o, t0 - 0.9, 15.4)
    lab = text(f'ringlab{i}', ('시총 · 거래대금 · 가격' if i == 0 else '데이터 품질'), PE + Vector((0, -0.3, r1 * 0.62 + 0.18)), 0.16, txt_dim, font=FONT_KO, align='CENTER')
    lab.color = (1, 1, 1, 0); show(lab, t0 + 0.2, t0 + 1.6, fade=0.2)
# 걸러짐: 첫 고리 밖 점은 밀려나 가라앉고, 둘째 고리에서 일부는 주황으로 깜빡이고 빠진다
survivors = []
for (d, r, tgt, m) in DISK:
    if r > 2.35:
        t0 = 9.1 + rng.random() * 0.4; key(d, 'location', t0, tgt); key(d, 'location', t0 + 1.1, tgt + Vector((0, 0.6, -2.6)))
        key(d, 'color', t0 + 0.2, (1, 1, 1, 1)); key(d, 'color', t0 + 1.0, (0.4, 0.4, 0.45, 0))
    elif r > 1.6 or rng.random() < 0.12:
        t0 = 10.7 + rng.random() * 0.35
        key(d, 'color', t0, (1, 1, 1, 1)); key(d, 'color', t0 + 0.12, (2.2, 1.2, 0.3, 1)); key(d, 'color', t0 + 0.28, (1, 1, 1, 1)); key(d, 'color', t0 + 0.4, (2.2, 1.2, 0.3, 1))
        key(d, 'location', t0 + 0.4, tgt); key(d, 'location', t0 + 1.3, tgt + Vector((0, 0.5, -2.4))); key(d, 'color', t0 + 1.2, (0.5, 0.3, 0.1, 0))
    else: survivors.append((d, r, tgt, m))
# 스캔: 남은 점이 가로 띠로 → 빛줄이 지나가며 기준을 넘은 점만 떠오른다(아래에 거래량 막대)
survivors.sort(key=lambda s: s[2].x)
picked = []
for k, (d, r, tgt, m) in enumerate(survivors):
    x = PE.x - 3.3 + 6.6 * k / max(1, len(survivors) - 1); band = Vector((x, -0.2, PE.z - 0.6))
    key(d, 'location', 11.6, tgt); key(d, 'location', 12.4, band)
    passed = (k % 3 == 0)
    tpass = 12.6 + 1.0 * k / max(1, len(survivors) - 1)
    if passed:
        key(d, 'location', tpass, band); key(d, 'location', tpass + 0.35, band + Vector((0, 0, 0.95)))
        bar = cube(f'volbar{k}', band + Vector((0, 0, 0.45)), (0.012, 0.012, 0.45), glow('vol', MKT[m], 2.0)); bar.color = (1, 1, 1, 0); show(bar, tpass + 0.05, 14.0, fade=0.15)
        bar.scale = (0.012, 0.012, 0.0); key(bar, 'scale', tpass, (0.012, 0.012, 0.0)); key(bar, 'scale', tpass + 0.35, (0.012, 0.012, 0.45))
        picked.append((d, band + Vector((0, 0, 0.95)), m))
    else:
        key(d, 'color', tpass, (1, 1, 1, 1)); key(d, 'color', tpass + 0.5, (0.5, 0.5, 0.55, 0.0))
beam = cube('beam', PE + Vector((-3.6, -0.25, 0.2)), (0.01, 0.01, 1.6), glow('beam', (0.92, 0.92, 0.94, 1), 6.0)); beam.color = (1, 1, 1, 0)
show(beam, 12.6, 13.7, fade=0.15); key(beam, 'location', 12.6, PE + Vector((-3.6, -0.25, 0.0))); key(beam, 'location', 13.65, PE + Vector((3.6, -0.25, 0.0)), interp='LINEAR')
# 등급: A·B·C 유리 기둥에 아래부터 쌓이고 A 맨 위 하나만 금색
COLS = {'A': (Vector((25.4, 0.0, -2.2)), 11), 'B': (Vector((27.1, -0.6, -2.2)), 7), 'C': (Vector((28.8, -1.2, -2.2)), 4)}
blk_glass = glass('block', (0.82, 0.84, 0.88, 1), 0.12); blk_wire = glow('blk_wire', (0.8, 0.82, 0.88, 1), 0.9)
gold_body = solid('gold', GOLD, rough=0.26, metal=1.0, emit=(GOLD, 0.6)); gold_edge = glow('gold_edge', GOLD, 7.0)
slots = [(name, base + Vector((0, 0, 0.42 * i)), name == 'A' and i == n - 1) for name, (base, n) in COLS.items() for i in range(n)]
slots.sort(key=lambda s: (s[1].z, s[0]))
for k, (name, pos, top) in enumerate(slots):
    t0 = 14.0 + 0.055 * k
    b = cube(f'blk{name}{k}', pos + Vector((0, 0, 3.0)), (0.45, 0.45, 0.17), gold_body if top else blk_glass, bevel=0.03)
    wfo = cube(f'blkw{name}{k}', pos + Vector((0, 0, 3.0)), (0.45, 0.45, 0.17), gold_edge if top else blk_wire)
    wm = wfo.modifiers.new('wf', 'WIREFRAME'); wm.thickness = 0.012 if top else 0.008
    for o in (b, wfo):
        o.color = (1, 1, 1, 0); key(o, 'color', t0 - 0.01, (1, 1, 1, 0)); key(o, 'color', t0 + 0.15, (1, 1, 1, 1))
        key(o, 'location', t0, pos + Vector((0, 0, 3.0))); key(o, 'location', t0 + 0.55, pos.copy())
        if top: key(o, 'color', 15.2, (1, 1, 1, 1)); key(o, 'color', 15.45, (2.2, 2.2, 2.2, 1)); key(o, 'color', 15.8, (1, 1, 1, 1))
    if top: GOLD_BLOCK = (b, wfo, pos)
for (d, p, m) in picked:   # 떠오른 후보 점은 기둥으로 날아가며 사라진다
    tgt = slots[rng.randrange(len(slots))][1] + Vector((0, 0, 2.0))
    key(d, 'location', 14.0, p); key(d, 'location', 14.6, tgt); key(d, 'color', 14.5, (1, 1, 1, 1)); key(d, 'color', 14.7, (1, 1, 1, 0))
gl = bpy.data.lights.new('goldlight', 'POINT'); gl.energy = 0; gl.color = GOLD[:3]; gl.shadow_soft_size = 0.2
glo = link(bpy.data.objects.new('goldlight', gl)); glo.location = GOLD_BLOCK[2] + Vector((0, -0.4, 0.5)); glo.visible_volume_scatter = False
gl.keyframe_insert('energy', frame=F(15.1)); gl.energy = 40; gl.keyframe_insert('energy', frame=F(15.5)); gl.keyframe_insert('energy', frame=F(16.6)); gl.energy = 0; gl.keyframe_insert('energy', frame=F(17.2))

# ═══════════ C·D. 시나리오 · 매매 — 유리 봉 차트(실제 BTC 4시간봉 모양) ═══════════
PC = Vector((44.0, 0.0, -0.4))
seg_bars = BARS[-160:-40]                       # 과거 120봉(실제 모양)
lo = min(b[3] for b in seg_bars); hi = max(b[2] for b in seg_bars)
SPX, H = 0.105, 3.2                              # 봉 간격(m) · 가격 높이(m)
def yz(p): return PC.z + (p - lo) / (hi - lo) * H
XS = PC.x - 0.65 * 120 * SPX                     # 왼쪽 끝 = '지금'이 65% 자리에 오게
NOWX = XS + 120 * SPX
base = cube('chart_base', Vector((PC.x + 0.8, 0.0, PC.z - 0.35)), (8.6, 1.4, 0.02), glass('base', (0.08, 0.085, 0.1, 1), 0.2, edge=None), bevel=0.02)
base.color = (1, 1, 1, 0); show(base, 16.6, 28.6, fade=0.4)
up_glass = glass('c_up', (*UP[:3], 1), 0.14, edge=(UP, 0.35)); dn_glass = glass('c_dn', (*DN[:3], 1), 0.14, edge=(DN, 0.35))
wick_up, wick_dn = glow('w_up', UP, 3.5), glow('w_dn', DN, 3.5)
chart_parts = []
for i, b in enumerate(seg_bars):
    o, h, l, c = b[1], b[2], b[3], b[4]; x = XS + i * SPX; upc = c >= o
    zb, zt = yz(min(o, c)), yz(max(o, c)); hb = max(0.012, (zt - zb) / 2)
    body = cube(f'cb{i}', Vector((x, 0, (zb + zt) / 2)), (SPX * 0.34, SPX * 0.34, hb), up_glass if upc else dn_glass)
    wick = cube(f'cw{i}', Vector((x, 0, (yz(l) + yz(h)) / 2)), (0.006, 0.006, max(0.01, (yz(h) - yz(l)) / 2)), wick_up if upc else wick_dn)
    t0 = 17.0 + 1.5 * i / 119
    for ob in (body, wick):
        ob.color = (1, 1, 1, 0); full = ob.scale.copy(); ob.scale = (full.x, full.y, 0.001)
        key(ob, 'scale', t0, (full.x, full.y, 0.001)); key(ob, 'scale', t0 + 0.25, tuple(full)); key(ob, 'color', t0, (1, 1, 1, 0)); key(ob, 'color', t0 + 0.1, (1, 1, 1, 1))
        chart_parts.append(ob)
last_c = seg_bars[-1][4]
# 금색 후보가 날아와 차트로 펼쳐진다
gb, gw, gp = GOLD_BLOCK
for o in (gb, gw):
    key(o, 'location', 16.0, gp.copy()); key(o, 'location', 16.9, Vector((XS - 0.3, 0, yz(seg_bars[0][4]))))
    key(o, 'scale', 16.6, (0.45, 0.45, 0.17)); key(o, 'scale', 17.1, (0.05, 0.05, 0.05)); key(o, 'color', 17.0, (1, 1, 1, 1)); key(o, 'color', 17.2, (1, 1, 1, 0))
# '지금' 세로선
nowl = cube('now', Vector((NOWX + SPX * 0.5, 0.0, PC.z + H / 2)), (0.006, 0.006, H * 0.62), glow('now', (0.92, 0.92, 0.94, 1), 4.0)); nowl.color = (1, 1, 1, 0); show(nowl, 18.4, 28.4, fade=0.3)
nowlab = text('nowlab', '지금', Vector((NOWX + SPX * 0.5, -0.05, PC.z + H + 0.25)), 0.16, txt_hi, font=FONT_KO, align='CENTER'); nowlab.color = (1, 1, 1, 0); show(nowlab, 18.6, 28.2, fade=0.3)
# 경로 셋: 돌파(금) · 눌림(청록) · 무효화(회색). 숫자 없이 진입·손절·목표 점선
z0 = yz(last_c); xr = NOWX + SPX * 0.5
paths = {
    'gold': [(xr + k * 0.12, 0.0, z0 + 0.012 * k + 0.35 * math.sin(k / 14) * (k > 10)) for k in range(40)],
    'teal': [(xr + k * 0.12, 0.0, z0 - 0.5 * math.sin(min(k, 18) / 18 * math.pi / 1.1) + max(0, k - 18) * 0.03) for k in range(40)],
    'grey': [(xr + k * 0.12, 0.0, z0 - 0.026 * k) for k in range(40)],
}
pcol = {'gold': GOLD, 'teal': KRX, 'grey': GREY}
ribbons = {}
for kname, pts in paths.items():
    rb = curve_line(f'path_{kname}', pts, glow(f'path_{kname}', pcol[kname], 3.6), width=0.022); rb.color = (1, 1, 1, 1); draw_on(rb, 18.9, 20.4)
    halo = curve_line(f'halo_{kname}', pts, glow(f'halo_{kname}', pcol[kname], 0.7), width=0.11); halo.color = (1, 1, 1, 0.55); draw_on(halo, 18.9, 20.4)
    ribbons[kname] = (rb, halo)
LEVELS = {'entry': z0 + 0.22, 'stop': z0 - 0.62, 'target': z0 + 1.15}
for kname, zl in LEVELS.items():
    for d in range(16):
        seg = cube(f'lv_{kname}{d}', Vector((xr + 0.1 + d * 0.3, 0.0, zl)), (0.08, 0.004, 0.004), glow('lv', GOLD if kname != 'stop' else GREY, 2.2))
        seg.color = (1, 1, 1, 0); show(seg, 20.2 + d * 0.03, 28.2, fade=0.2)
# 매매: 지금 오른쪽 봉이 금색 경로를 따라 자라고(빨리 감기), 나머지 경로는 투명해진다
for kname in ('teal', 'grey'):
    for o in ribbons[kname]: key(o, 'color', 22.2, tuple(o.color)); key(o, 'color', 23.0, (1, 1, 1, 0.12))
fut = []
prev = last_c
for k in range(32):
    tz = paths['gold'][min(39, int(k * 1.2))][2]; target = lo + (tz - PC.z) / H * (hi - lo)
    o_ = prev; c_ = target + rng.gauss(0, (hi - lo) * 0.004); h_ = max(o_, c_) + abs(rng.gauss(0, (hi - lo) * 0.006)); l_ = min(o_, c_) - abs(rng.gauss(0, (hi - lo) * 0.006)); prev = c_
    x = xr + 0.06 + k * SPX; upc = c_ >= o_
    zb, zt = yz(min(o_, c_)), yz(max(o_, c_))
    body = cube(f'fb{k}', Vector((x, 0, (zb + zt) / 2)), (SPX * 0.34, SPX * 0.34, max(0.012, (zt - zb) / 2)), up_glass if upc else dn_glass)
    wick = cube(f'fw{k}', Vector((x, 0, (yz(l_) + yz(h_)) / 2)), (0.006, 0.006, max(0.01, (yz(h_) - yz(l_)) / 2)), wick_up if upc else wick_dn)
    t0 = 22.4 + k * 0.11
    for ob in (body, wick):
        full = ob.scale.copy(); ob.scale = (full.x, full.y, 0.001); ob.color = (1, 1, 1, 0)
        key(ob, 'scale', t0, (full.x, full.y, 0.001)); key(ob, 'scale', t0 + 0.12, tuple(full)); key(ob, 'color', t0, (1, 1, 1, 0)); key(ob, 'color', t0 + 0.05, (1, 1, 1, 1))
        chart_parts.append(ob)
    fut.append((x, yz(c_), t0))
def ripple(name, pos, t0, col):
    bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.012, major_segments=96, minor_segments=8, location=pos, rotation=(math.radians(90), 0, 0))
    o = bpy.context.active_object; o.data.materials.append(glow(name, col, 4.0)); o.color = (1, 1, 1, 0)
    key(o, 'scale', t0, (0.05, 0.05, 0.05)); key(o, 'scale', t0 + 0.8, (0.7, 0.7, 0.7)); key(o, 'color', t0, (1, 1, 1, 1)); key(o, 'color', t0 + 0.8, (1, 1, 1, 0))
    dot = sphere(name + '_dot', pos, 0.05, glow(name + 'd', col, 6.0), 12); dot.color = (1, 1, 1, 0); show(dot, t0, 28.3, fade=0.08)
    return o
b1, b2, sell = fut[9], fut[15], fut[31]
ripple('buy1', Vector((b1[0], -0.02, b1[1])), b1[2] + 0.1, WHITE); ripple('buy2', Vector((b2[0], -0.02, b2[1])), b2[2] + 0.1, WHITE); ripple('sell', Vector((sell[0], -0.02, sell[1])), sell[2] + 0.15, GOLD)
for nm, (bx, bz, bt) in (('1차 매수', b1), ('2차 매수', b2), ('목표가 매도', sell)):
    tl = text('lab_' + nm, nm, Vector((bx, -0.06, bz + 0.32)), 0.12, txt_hi, font=FONT_KO, align='CENTER'); tl.color = (1, 1, 1, 0); show(tl, bt + 0.2, 28.3, fade=0.2)
avg = (b1[1] + b2[1]) / 2
band = cube('pnl_band', Vector(((b1[0] + sell[0]) / 2, 0.02, (avg + sell[1]) / 2)), ((sell[0] - b1[0]) / 2, 0.01, max(0.02, (sell[1] - avg) / 2)), glow('band', UP, 0.55))
band.color = (1, 1, 1, 0); key(band, 'color', 27.2, (1, 1, 1, 0)); key(band, 'color', 27.8, (1, 1, 1, 0.45)); key(band, 'color', 28.3, (1, 1, 1, 0.45)); key(band, 'color', 28.7, (1, 1, 1, 0))
for ob in chart_parts: key(ob, 'color', 28.3, (1, 1, 1, 1)); key(ob, 'color', 28.9, (1, 1, 1, 0))
for kname in ribbons:
    for o in ribbons[kname]: key(o, 'color', 28.3, tuple(o.color)); key(o, 'color', 28.9, (1, 1, 1, 0))

# ═══════════ E. 24시간 — 차트가 점으로 접혀 시계로 ═══════════
PK = Vector((46.0, 0.0, 0.5))
spark = sphere('spark', PK, 0.1, glow('spark', (1, 0.97, 0.92, 1), 20.0), 20); spark.color = (1, 1, 1, 0)
key(spark, 'color', 28.4, (1, 1, 1, 0)); key(spark, 'color', 28.9, (1, 1, 1, 1)); key(spark, 'scale', 28.9, (1, 1, 1)); key(spark, 'scale', 29.3, (2.4, 2.4, 2.4)); key(spark, 'scale', 29.7, (0.6, 0.6, 0.6))
def arc(name, r, a0, a1, col, strength, width, t0):
    pts = [(PK.x + r * math.sin(math.radians(a0 + (a1 - a0) * k / 120)), 0.0, PK.z + r * math.cos(math.radians(a0 + (a1 - a0) * k / 120))) for k in range(121)]
    o = curve_line(name, pts, glow(name, col, strength), width=width); o.color = (1, 1, 1, 1); draw_on(o, t0, t0 + 0.9); return o
H2A = lambda hh, mm=0: (hh + mm / 60) / 24 * 360
ring_full = arc('clock_ring', 3.0, 0, 360, (0.6, 0.62, 0.68, 1), 1.2, 0.008, 29.3)
coin_arc = arc('arc_coin', 2.75, 0, 360, COIN, 3.0, 0.03, 29.6)
us_arc = arc('arc_us', 2.45, H2A(22, 30), H2A(29, 0), US, 3.6, 0.04, 29.8)
kr_arc = arc('arc_kr', 2.15, H2A(9), H2A(15, 30), KRX, 3.6, 0.04, 30.0)
for hh in range(24):
    ang = math.radians(hh * 15); r0 = 3.12 if hh % 6 else 3.05
    t = cube(f'hour{hh}', Vector((PK.x + r0 * math.sin(ang), 0, PK.z + r0 * math.cos(ang))), (0.006, 0.006, 0.07 if hh % 6 else 0.12), glow('hour', (0.7, 0.72, 0.78, 1), 1.8))
    t.rotation_euler = (0, ang, 0); t.color = (1, 1, 1, 0); show(t, 29.4 + hh * 0.02, fade=0.15)
for nm, hh in (('국장', 12.25), ('미장', 25.75), ('코인 24시간', 3.0)):
    ang = math.radians(H2A(hh)); r = {'국장': 1.75, '미장': 1.95, '코인 24시간': 3.45}[nm]
    tl = text('clk_' + nm, nm, Vector((PK.x + r * math.sin(ang), -0.05, PK.z + r * math.cos(ang) - 0.06)), 0.15, txt_hi, font=FONT_KO, align='CENTER'); tl.color = (1, 1, 1, 0); show(tl, 30.3, fade=0.3)
needle = cube('needle', PK + Vector((0, -0.06, 1.35)), (0.012, 0.012, 1.35), gold_edge); needle.color = (1, 1, 1, 0)
piv = link(bpy.data.objects.new('needle_piv', None)); piv.location = PK + Vector((0, -0.06, 0)); needle.parent = piv; needle.location = (0, 0, 1.35)
show(needle, 30.2, fade=0.3); key(piv, 'rotation_euler', 30.2, (0, 0, 0), 'LINEAR'); key(piv, 'rotation_euler', 33.6, (0, math.radians(300), 0), 'LINEAR')
for k in range(26):   # 열린 시장 호 위에서 톡톡 튀는 체결 점
    which = rng.choice([('coin', 2.75, 0, 360, COIN), ('us', 2.45, H2A(22, 30), H2A(29, 0), US), ('kr', 2.15, H2A(9), H2A(15, 30), KRX)])
    ang = math.radians(rng.uniform(which[2], which[3])); r = which[1]
    p = sphere(f'fill{k}', Vector((PK.x + r * math.sin(ang), -0.05, PK.z + r * math.cos(ang))), 0.05, glow('fill', which[4], 7.0), 10); p.color = (1, 1, 1, 0)
    t0 = 30.6 + rng.random() * 2.8; key(p, 'color', t0, (1, 1, 1, 0)); key(p, 'color', t0 + 0.08, (1, 1, 1, 1)); key(p, 'color', t0 + 0.6, (1, 1, 1, 0))
    key(p, 'scale', t0, (0.4, 0.4, 0.4)); key(p, 'scale', t0 + 0.25, (1.4, 1.4, 1.4)); key(p, 'scale', t0 + 0.6, (0.6, 0.6, 0.6))

# ═══════════ F. 실제 — 유리판에 실제 데스크 화면(편집에서 실제 화면으로 이어 붙인다) ═══════════
img = bpy.data.images.load(REAL_PNG, check_existing=True)
asp = img.size[0] / img.size[1]
PW_, PH_ = 3.2 * asp / 1.826 * 1.826, 3.2 / 1.0   # 높이 기준
PH_ = 3.6; PW_ = PH_ * asp
pm = bpy.data.materials.new('real'); nt, N, L = nodes_of(pm)
o_ = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); tx = N.new('ShaderNodeTexImage'); tx.image = img; tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); info = N.new('ShaderNodeObjectInfo')
L.new(tx.outputs[0], em.inputs['Color']); em.inputs['Strength'].default_value = 1.0
L.new(info.outputs['Alpha'], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(em.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o_.inputs[0])
try: pm.surface_render_method = 'BLENDED'
except Exception: pass
bpy.ops.mesh.primitive_plane_add(size=1, location=PK + Vector((0, -2.2, 0)), rotation=(math.radians(90), 0, 0))
panel = bpy.context.active_object; panel.scale = (PW_, PH_, 1); panel.data.materials.append(pm); panel.color = (1, 1, 1, 0)
key(panel, 'location', 33.0, PK + Vector((0, -2.2, -2.6))); key(panel, 'location', 33.9, PK + Vector((0, -2.2, 0)))
key(panel, 'color', 33.0, (1, 1, 1, 0)); key(panel, 'color', 33.5, (1, 1, 1, 1))

# ═══════════ 카메라: 장마다 무대를 따라 날아간다 ═══════════
cam_d = bpy.data.cameras.new('cam'); cam_d.lens = 40; cam_d.clip_end = 400; cam_d.sensor_width = 36
cam = link(bpy.data.objects.new('cam', cam_d)); sc.camera = cam
tgt = link(bpy.data.objects.new('cam_tgt', None))
tc = cam.constraints.new('TRACK_TO'); tc.target = tgt; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
cam_d.dof.use_dof = True; cam_d.dof.focus_object = tgt; cam_d.dof.aperture_fstop = 2.8
# 마지막 유리판이 화면을 꽉 채우는 거리(세로 화각 기준)
vfov = 2 * math.atan((36 * 9 / 16) / 2 / 40); dfill = (PH_ / 2) / math.tan(vfov / 2)
SHOT = [  # 시각, 카메라 위치, 바라보는 점
    (0.0, (-1.4, -4.6, 2.2), (-0.9, 0, 2.0)), (2.2, (0.4, -8.2, 1.5), (0.9, 0, 1.0)), (4.6, (7.5, -10.5, 0.8), (9.5, 0, -0.3)),
    (6.8, (16.0, -10.0, 1.4), (19.5, 0, 0.6)), (9.0, (20.0, -9.6, 1.4), (20.0, 0, 0.7)), (11.6, (20.3, -9.0, 1.2), (20.0, 0, 0.5)),
    (13.6, (23.0, -11.5, 0.9), (24.0, 0, -0.6)), (15.6, (27.5, -9.6, 1.1), (27.0, 0, -0.4)), (17.0, (40.0, -11.0, 1.6), (42.0, 0, 0.8)),
    (19.0, (43.5, -10.8, 1.5), (44.0, 0, 1.0)), (22.0, (45.8, -9.4, 1.6), (46.4, 0, 1.2)), (27.0, (47.6, -8.6, 1.9), (47.8, 0, 1.5)),
    (28.6, (46.0, -12.5, 1.2), (46.0, 0, 0.6)), (30.6, (46.0, -10.6, 0.7), (46.0, 0, 0.5)), (33.0, (46.0, -9.4, 0.55), (46.0, 0, 0.5)),
    (34.2, (46.0, -2.2 - dfill, 0.5), (46.0, -2.2, 0.5)), (35.0, (46.0, -2.2 - dfill, 0.5), (46.0, -2.2, 0.5)),
]
for t, cp, tp in SHOT: key(cam, 'location', t, Vector(cp)); key(tgt, 'location', t, Vector(tp))
cam_d.dof.keyframe_insert('aperture_fstop', frame=F(33.6)); cam_d.dof.aperture_fstop = 22; cam_d.dof.keyframe_insert('aperture_fstop', frame=F(34.2))

# ═══════════ 렌더 ═══════════
eng = 'BLENDER_EEVEE' if a.engine == 'eevee' else 'CYCLES'
try: sc.render.engine = eng
except TypeError as e: print('engine', e)
if eng == 'CYCLES':
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for dev_type in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = dev_type; prefs.get_devices()
            if any(d.type == dev_type for d in prefs.devices):
                for d in prefs.devices: d.use = d.type == dev_type
                break
        except Exception as e: print('device', e)
    sc.cycles.device = 'GPU'; sc.cycles.samples = a.samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPTIX'
    except Exception: pass
    sc.cycles.volume_bounces = 1; sc.cycles.max_bounces = 8; sc.cycles.transmission_bounces = 8; sc.cycles.transparent_max_bounces = 16
    sc.render.use_persistent_data = True
else:
    ee = sc.eevee
    for k_, v_ in (('taa_render_samples', max(16, a.samples)), ('use_raytracing', True), ('volumetric_tile_size', '4')):
        try: setattr(ee, k_, v_)
        except Exception as e: print('eevee', k_, e)
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080; sc.render.resolution_percentage = a.pct
try: sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print('view', e)
sc.render.image_settings.file_format = 'PNG'
if a.save: bpy.ops.wm.save_as_mainfile(filepath=a.save)
if a.build_only:
    print('BUILD OK objects', len(bpy.data.objects), 'frames', sc.frame_start, sc.frame_end); sys.exit(0)
if a.frames:
    import time
    os.makedirs(a.out, exist_ok=True)
    for f in [int(x) for x in a.frames.split(',') if x.strip()]:
        t0 = time.time(); sc.frame_set(f); sc.render.filepath = os.path.join(a.out, f'{f:04d}.png'); bpy.ops.render.render(write_still=True)
        print('WROTE', f, round(time.time() - t0, 2), 's', flush=True)
elif a.frame >= 0:
    sc.frame_set(a.frame); sc.render.filepath = a.out; bpy.ops.render.render(write_still=True); print('WROTE', a.out)
else:
    f0, f1 = (map(int, a.range.split('-')) if a.range else (sc.frame_start, sc.frame_end))
    sc.frame_start, sc.frame_end = f0, f1; sc.render.filepath = os.path.join(a.out, '')
    bpy.ops.render.render(animation=True); print('WROTE frames', f0, f1, '→', a.out)
