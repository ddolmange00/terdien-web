# 녹조누리 대표 영상 — 스타일 프레임(블렌더 헤드리스).
# 실제 자료만으로 장면을 만든다: 지형 = Copernicus DEM GLO-30(대청호 회남수역), 땅 색 = 그날 드론 정사영상(2023-09-04 06:13~06:39),
# 수면의 녹조 = 같은 날 AI 판정 층. 드론·물안개·촬영 범위 선은 연출.
# 사용: blender -b --factory-startup -P tools/film/algae_lookdev.py -- --data <index 폴더> --dem <dem.tif> --out <png> [--pct 50] [--samples 64] [--cam main|rev|high|top] [--time 06:39] [--density 0.07] [--exposure 0.35] [--masks <png>]
import bpy, bmesh, math, sys, os, argparse
import numpy as np
from mathutils import Vector, Euler

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--data', required=True)
ap.add_argument('--dem', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--date', default='20230904')
ap.add_argument('--pct', type=int, default=50)
ap.add_argument('--samples', type=int, default=64)
ap.add_argument('--trees', type=int, default=600000)       # 나무 수 상한
ap.add_argument('--density', type=float, default=0.07)    # 화면 안 숲의 나무 밀도(그루/m²)
ap.add_argument('--cam', default='main')
ap.add_argument('--time', default='06:39')            # 해 위치 = 그날 이 시각(KST). 비행 06:13~06:39
ap.add_argument('--save', default='')
ap.add_argument('--exposure', type=float, default=0.35)
ap.add_argument('--masks', default='')                # 물·땅 판정 점검 그림만 쓰고 끝낸다
a = ap.parse_args(argv)

# ---------- 지리 → 장면 좌표 ----------
LON0, LAT0 = 127.5778, 36.4356                      # 정사영상 가운데 근처
KX = 111320.0 * math.cos(math.radians(LAT0))         # 경도 1도 = m
KY = 110950.0                                        # 위도 1도 = m
def xy(lon, lat): return ((lon - LON0) * KX, (lat - LAT0) * KY)
AOI = (127.548, 36.412, 127.607, 36.459)             # 장면 범위(서, 남, 동, 북)

def load_img(path, name, data=False):
    img = bpy.data.images.load(path, check_existing=False)
    img.name = name
    if data: img.colorspace_settings.name = 'Non-Color'   # 고도 같은 값 자료는 색 변환 금지
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    return img, px.reshape(h, w, 4)            # 0행 = 아래(남)

def mem_img(arr, name):
    # 값 그대로 쓰는 메모리 그림(Non-Color를 먼저 정하고 픽셀을 넣는다). 파일로 저장한 뒤 색 공간을 바꾸면
    # 블렌더가 디스크에서 다시 읽으며 감마가 걸린 값(0.11 → 0.366)이 들어간다 — 땅이 3배 밝아져 흰 얼룩이 됐던 원인
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((h, w, 4), np.float32)
    if arr.ndim == 2: rgba[..., 0] = rgba[..., 1] = rgba[..., 2] = arr
    else: rgba[..., :3] = arr
    img.pixels.foreach_set(rgba.ravel())
    return img


# ---------- 지형 ----------
dem_img, dem = load_img(a.dem, 'dem', data=True)
H, W = dem.shape[:2]                                 # 3600 x 3600, N36~37 E127~128
r0 = int((AOI[1] - 36.0) * H); r1 = int((AOI[3] - 36.0) * H) + 1
c0 = int((AOI[0] - 127.0) * W); c1 = int((AOI[2] - 127.0) * W) + 1
Z = dem[r0:r1, c0:c1, 0].astype(np.float64)
lats = 36.0 + (np.arange(r0, r1) + 0.5) / H
lons = 127.0 + (np.arange(c0, c1) + 0.5) / W
print('DEM crop', Z.shape, 'z', Z.min(), Z.max())
bpy.data.images.remove(dem_img); del dem               # 전체 DEM(약 400 MB)은 자른 뒤 바로 놓는다

# 정사영상·AI 층(같은 격자, 경위도 등간격)
meta = __import__('json').load(open(os.path.join(a.data, a.date + '.json'), encoding='utf-8'))
B = meta['rgb_bounds']                               # 서, 남, 동, 북
rgb_img, rgb = load_img(os.path.join(a.data, a.date + '_rgb.png'), 'ortho')
ai_img, ai = load_img(os.path.join(a.data, a.date + '_ai.png'), 'ai')
oh, ow = rgb.shape[:2]
print('ortho', ow, oh, 'bounds', B)

# 녹조 세기 = AI 색(파랑 낮음 → 빨강 높음). AI 층은 비행이 고르게 덮은 물길만 판정한다(덮인 비율 약 49%)
ai_water = ai[..., 3] > 0.05
r_, g_, b_ = ai[..., 0], ai[..., 1], ai[..., 2]
mx_ = np.maximum(np.maximum(r_, g_), b_); mn_ = np.minimum(np.minimum(r_, g_), b_); dl_ = np.maximum(mx_ - mn_, 1e-6)
hue = np.where(mx_ == r_, ((g_ - b_) / dl_) % 6, np.where(mx_ == g_, (b_ - r_) / dl_ + 2, (r_ - g_) / dl_ + 4)) / 6.0
tnd = np.clip((0.62 - hue) / 0.62, 0, 1)                      # 0 = 맑음(파랑) … 1 = 심각(빨강)
inten = np.clip((tnd - 0.40) / 0.50, 0, 1) ** 1.3 * ai_water
have = (rgb[..., :3].sum(-1) > 0.02).astype(np.float32)       # 정사영상이 있는 곳
R, G, Bc = rgb[..., 0], rgb[..., 1], rgb[..., 2]
lum = 0.3 * R + 0.59 * G + 0.11 * Bc

def grow(m, n):                                                # 4이웃 팽창 n번
    m = m.copy()
    for _ in range(n):
        m[1:-1, 1:-1] = np.maximum.reduce([m[1:-1, 1:-1], m[:-2, 1:-1], m[2:, 1:-1], m[1:-1, :-2], m[1:-1, 2:]])
    return m
def shrink(m, n): return 1 - grow(1 - m, n)

# 물 = AI 판정 + AI가 다루지 않은 호수 몸통(정사영상의 옅은 청록 물빛 · DEM의 평평한 수면)
orow = ((B[1] + (np.arange(oh) + 0.5) / oh * (B[3] - B[1]) - 36.0) * H).astype(int) - r0
ocol = ((B[0] + (np.arange(ow) + 0.5) / ow * (B[2] - B[0]) - 127.0) * W).astype(int) - c0
Zo = Z[np.clip(orow, 0, Z.shape[0] - 1)][:, np.clip(ocol, 0, Z.shape[1] - 1)]   # 정사영상 화소마다 DEM 높이
WL = float(np.median(Zo[ai_water])) if ai_water.any() else float(np.percentile(Z, 5))   # 수위 = AI 물 자리의 DEM 높이
# 물빛인데 DEM으로는 산비탈(수위 + 15 m 넘음)인 큰 덩어리 = 모자이크의 안개·무효 조각(서쪽 끝, 해발 130~207 m) → 정사영상 없음으로
haze = ((Bc > R + 0.08) & (G > R + 0.08) & (lum > 0.45) & (Zo > WL + 15.0)).astype(np.float32) * have
haze = grow(grow(shrink(haze, 4), 4), 6)
have = have * (1 - haze)
cand = ((Bc > R + 0.08) & (G > R + 0.08) & (lum > 0.45) & (Zo < WL + 15.0)).astype(np.float32) * have
cand = grow(shrink(cand, 2), 2) > 0.5                          # 물빛 후보. 작은 점(지붕·비닐하우스)은 지운다
flat = ((Zo < WL + 0.5).astype(np.float32)) * have             # DEM의 평평한 수면(30 m 칸이라 물가가 계단 모양 — 씨앗으로만 쓴다)
reg = (ai_water | (flat > 0.5)) & cand                         # 아는 물에 이어진 물빛만 물로(산 위 하늘색 지붕은 빠진다)
for it in range(3000):
    g_ = reg.copy()
    g_[1:, :] |= reg[:-1, :]; g_[:-1, :] |= reg[1:, :]; g_[:, 1:] |= reg[:, :-1]; g_[:, :-1] |= reg[:, 1:]
    g_ &= cand
    if (it & 31) == 31 and np.array_equal(g_, reg): break
    reg = g_
o_water = shrink(grow(reg.astype(np.float32), 3), 3)           # 물결 무늬 사이 빈틈 메우기
water = np.maximum(ai_water.astype(np.float32), o_water)
# 물이 아닌데 물빛인 작은 조각(산 위 하늘색 지붕·물가 반사)도 정사영상 없음으로 — 흰 얼룩이 되지 않게
pale = ((Bc > R + 0.08) & (G > R + 0.08) & (lum > 0.45)).astype(np.float32) * have * (1 - water)
have = have * (1 - grow(pale, 2))
print('water level', WL, 'water px ai', int(ai_water.sum()), 'ortho', int(o_water.sum()), 'flat', int(flat.sum()), 'union', int(water.sum()))
print('algae share', float((inten > 0.2).sum()) / max(1.0, float(ai_water.sum())))
# 녹조 덩어리(스컴) = 같은 날 판정 층(14.86 ha). 가장자리만 부드럽게
scum_img, scum = load_img(os.path.join(a.data, a.date + '_scum.png'), 'scum')
sm = (scum[..., 3] > 0.05).astype(np.float32) * water
for _ in range(3):
    sm[1:-1, 1:-1] = (sm[1:-1, 1:-1] * 2 + sm[:-2, 1:-1] + sm[2:, 1:-1] + sm[1:-1, :-2] + sm[1:-1, 2:]) / 6
# 숲 = 정사영상의 짙은 초록(길·밭·집은 빼고)
forest_o = ((G > R * 1.05) & (lum < 0.50)).astype(np.float32) * have * (1 - water)
mem_img(water, 'water_mask')
mem_img(inten, 'algae_mask')
mem_img(sm, 'scum_mask')
mem_img(have, 'have_mask')
# 숲 마스크는 조금 넓혀서(숲 가장자리 위색이 새지 않게)
fo = grow(forest_o, 4)
mem_img(fo, 'forest_mask')
# 땅 색 = 정사영상. 보기용 합성이라 푸른 기가 세다(물 청록·길 분홍) → 파랑을 덜고, 분홍 길·지붕은 무채색,
# 풀빛은 채도를 조금 살리고, 실제 반사율 범위(밭·풀 0.05~0.10)로 낮춘다
srgb = np.clip(rgb[..., :3], 0, 1) * np.array([1.0, 1.0, 0.80])
lin = srgb ** 2.2
pink = np.clip((np.minimum(lin[..., 0], lin[..., 2]) - lin[..., 1]) / 0.08, 0, 1)[..., None]
lin = lin * (1 - pink) + lin.mean(-1, keepdims=True) * pink * np.array([1.0, 0.97, 0.92])
mean_ = lin.mean(-1, keepdims=True); lin = np.clip(mean_ + (lin - mean_) * 1.35, 0, 1)
alb = np.clip(lin * 0.26, 0, 0.11) * (1 - pink * 0.45)          # 길(아스팔트)은 0.06 안팎
alb_img = mem_img(alb, 'ortho_albedo')
_chk = np.empty(ow * oh * 4, np.float32); alb_img.pixels.foreach_get(_chk)
print('albedo buffer max', round(float(_chk.reshape(oh, ow, 4)[..., :3].max()), 3), '(numpy', round(float(alb.max()), 3), ')'); del _chk
del lin, pink
if a.masks:
    # 점검용: 땅 색 바탕 위에 물 판정 출처를 색으로(초록 = AI, 파랑 = 정사영상 물빛, 빨강 = DEM은 수면인데 물로 안 본 곳)
    dbg = np.ones((oh, ow, 4), np.float32); dbg[..., :3] = np.clip(alb / 0.16, 0, 1) * 0.6
    dbg[ai_water, :3] = (0.1, 0.8, 0.2)
    dbg[(o_water > 0) & ~ai_water, :3] = (0.2, 0.5, 1.0)
    dbg[(flat > 0) & (water == 0), :3] = (1.0, 0.15, 0.15)
    dbg[haze > 0, :3] = (0.9, 0.2, 0.9)
    di = bpy.data.images.new('dbg', ow, oh); di.pixels.foreach_set(dbg.ravel()); di.filepath_raw = a.masks; di.file_format = 'PNG'; di.save()
    print('MASKS', a.masks); sys.exit(0)

def sample_ortho(arr, lon, lat):
    u = (lon - B[0]) / (B[2] - B[0]); v = (lat - B[1]) / (B[3] - B[1])
    if u < 0 or u >= 1 or v < 0 or v >= 1: return None
    return arr[int(v * oh), int(u * ow)]

# 격자 메시(DEM 1칸 = 1 정점) — 섭디비전으로 매끈하게
nr, nc = Z.shape
verts, faces, land = [], [], []
for i in range(nr):
    for j in range(nc):
        x, y = xy(lons[j], lats[i]); z = Z[i, j] - WL
        wv0 = sample_ortho(water, lons[j], lats[i])
        is_water = (wv0 is not None and wv0 > 0.5) or (wv0 is None and z < 1.8)
        if is_water: z = min(z, -4.0)
        else: z = max(z, 0.8)                       # 물 밖 땅은 수면 위로(물가 땅이 수면 아래로 꺼져 하늘이 비친 '웅덩이'가 되지 않게)
        land.append(0.0 if is_water else 1.0)
        verts.append((x, y, z))
for i in range(nr - 1):
    for j in range(nc - 1):
        k = i * nc + j; faces.append((k, k + 1, k + nc + 1, k + nc))
me = bpy.data.meshes.new('terrain'); me.from_pydata(verts, [], faces); me.update()
# UV = 정사영상 좌표(밖이면 0~1 밖)
uv = me.uv_layers.new(name='ortho')
for poly in me.polygons:
    for li in poly.loop_indices:
        vi = me.loops[li].vertex_index; i, j = divmod(vi, nc)
        uv.data[li].uv = ((lons[j] - B[0]) / (B[2] - B[0]), (lats[i] - B[1]) / (B[3] - B[1]))
for poly in me.polygons: poly.use_smooth = True
terrain = bpy.data.objects.new('terrain', me); bpy.context.scene.collection.objects.link(terrain)
sub = terrain.modifiers.new('sub', 'SUBSURF'); sub.levels = 3; sub.render_levels = 3

# 물가선: 정사영상 범위 안에서는 AI 물 판정으로 땅을 수면 아래로 깎고 물 밖은 수면 위로 올린다
tex = bpy.data.textures.new('shore', 'IMAGE'); tex.image = bpy.data.images['water_mask']; tex.extension = 'CLIP'
dsp = terrain.modifiers.new('shore', 'DISPLACE'); dsp.texture = tex; dsp.texture_coords = 'UV'; dsp.uv_layer = 'ortho'
dsp.direction = 'Z'; dsp.strength = -9.0; dsp.mid_level = 0.0
# 미세 기복(30m 격자를 넘는 질감)
ntex = bpy.data.textures.new('fine', 'CLOUDS'); ntex.noise_scale = 40.0; ntex.noise_depth = 3   # 크기 약 40 m의 완만한 굴곡
vgl = terrain.vertex_groups.new(name='land')
for vi, f in enumerate(land): vgl.add([vi], f, 'REPLACE')
d2 = terrain.modifiers.new('fine', 'DISPLACE'); d2.texture = ntex; d2.texture_coords = 'GLOBAL'; d2.direction = 'Z'; d2.strength = 5.0; d2.mid_level = 0.0; d2.vertex_group = 'land'      # 위쪽으로만

# ---------- 재질 ----------
def nodes_of(mat):
    mat.use_nodes = True; nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    return nt, nt.nodes, nt.links
def principled(nodes):
    return nodes.new('ShaderNodeBsdfPrincipled')

# 땅: 정사영상(색 보정) + 범위 밖은 절차적 숲 바닥
mg = bpy.data.materials.new('ground'); nt, N, L = nodes_of(mg)
out = N.new('ShaderNodeOutputMaterial'); bs = principled(N); L.new(bs.outputs[0], out.inputs[0])
bs.inputs['Roughness'].default_value = 0.92
uvn = N.new('ShaderNodeUVMap'); uvn.uv_map = 'ortho'
oimg = N.new('ShaderNodeTexImage'); oimg.image = alb_img; oimg.extension = 'CLIP'; oimg.interpolation = 'Linear'
L.new(uvn.outputs[0], oimg.inputs[0])
# 절차적 숲 바닥(범위 밖)
nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.004; nz.inputs['Detail'].default_value = 8
gco = N.new('ShaderNodeTexCoord'); L.new(gco.outputs['Object'], nz.inputs['Vector'])
ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color = (0.012, 0.020, 0.010, 1); ramp.color_ramp.elements[1].color = (0.030, 0.042, 0.020, 1)
L.new(nz.outputs[0], ramp.inputs[0])
have_n = N.new('ShaderNodeTexImage'); have_n.image = bpy.data.images['have_mask']; have_n.extension = 'CLIP'; have_n.interpolation = 'Linear'
L.new(uvn.outputs[0], have_n.inputs[0])
for_n = N.new('ShaderNodeTexImage'); for_n.image = bpy.data.images['forest_mask']; for_n.extension = 'CLIP'; for_n.interpolation = 'Linear'
L.new(uvn.outputs[0], for_n.inputs[0])
inner = N.new('ShaderNodeMix'); inner.data_type = 'RGBA'
L.new(for_n.outputs[0], inner.inputs[0]); L.new(oimg.outputs[0], inner.inputs[6]); L.new(ramp.outputs[0], inner.inputs[7])
mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
L.new(have_n.outputs[0], mix.inputs[0]); L.new(ramp.outputs[0], mix.inputs[6]); L.new(inner.outputs[2], mix.inputs[7])
L.new(mix.outputs[2], bs.inputs['Base Color'])
bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.35
n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 0.6; n2.inputs['Detail'].default_value = 6
L.new(gco.outputs['Object'], n2.inputs['Vector']); L.new(n2.outputs[0], bump.inputs['Height']); L.new(bump.outputs[0], bs.inputs['Normal'])
terrain.data.materials.append(mg)

# 물: 반사 + 잔물결 + 녹조(같은 날 AI 판정 세기 × 줄무늬)
size = 7000
bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0.0)); wplane = bpy.context.active_object; wplane.name = 'water'
# 물 평면에도 정사영상 UV
wme = wplane.data; wuv = wme.uv_layers.new(name='ortho')
for poly in wme.polygons:
    for li in poly.loop_indices:
        co = wme.vertices[wme.loops[li].vertex_index].co
        lon = LON0 + co.x / KX; lat = LAT0 + co.y / KY
        wuv.data[li].uv = ((lon - B[0]) / (B[2] - B[0]), (lat - B[1]) / (B[3] - B[1]))
mw = bpy.data.materials.new('water'); nt, N, L = nodes_of(mw)
out = N.new('ShaderNodeOutputMaterial')
clean = principled(N); clean.inputs['Base Color'].default_value = (0.006, 0.016, 0.015, 1); clean.inputs['Roughness'].default_value = 0.08
clean.inputs['IOR'].default_value = 1.333
alg = principled(N); alg.inputs['Base Color'].default_value = (0.12, 0.265, 0.05, 1); alg.inputs['Roughness'].default_value = 0.66
uvw = N.new('ShaderNodeUVMap'); uvw.uv_map = 'ortho'
aimg = N.new('ShaderNodeTexImage'); aimg.image = bpy.data.images['algae_mask']; aimg.extension = 'CLIP'; aimg.interpolation = 'Cubic'
L.new(uvw.outputs[0], aimg.inputs[0])
co = N.new('ShaderNodeTexCoord')
# 녹조 줄무늬: 바람 방향으로 늘인 노이즈를 한 번 비튼다
mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (0.006, 0.024, 0.02); mp.inputs['Rotation'].default_value = (0, 0, math.radians(40))
L.new(co.outputs['Object'], mp.inputs['Vector'])
warp = N.new('ShaderNodeTexNoise'); warp.inputs['Scale'].default_value = 1.6; warp.inputs['Detail'].default_value = 3
L.new(mp.outputs[0], warp.inputs['Vector'])
st = N.new('ShaderNodeTexWave'); st.wave_type = 'BANDS'; st.inputs['Scale'].default_value = 7.0; st.inputs['Distortion'].default_value = 9.0; st.inputs['Detail'].default_value = 6; st.inputs['Detail Scale'].default_value = 1.6
add = N.new('ShaderNodeVectorMath'); add.operation = 'ADD'; L.new(mp.outputs[0], add.inputs[0]); L.new(warp.outputs['Color'], add.inputs[1])
L.new(add.outputs[0], st.inputs['Vector'])
patch = N.new('ShaderNodeTexNoise'); patch.inputs['Scale'].default_value = 2.4; patch.inputs['Detail'].default_value = 4; L.new(add.outputs[0], patch.inputs['Vector'])
mulp = N.new('ShaderNodeMath'); mulp.operation = 'MULTIPLY'; L.new(st.outputs[1], mulp.inputs[0]); L.new(patch.outputs[0], mulp.inputs[1])
sr = N.new('ShaderNodeMapRange'); sr.inputs['From Min'].default_value = 0.14; sr.inputs['From Max'].default_value = 0.44; sr.inputs['To Min'].default_value = 0.34
L.new(mulp.outputs[0], sr.inputs['Value'])
mm = N.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; L.new(aimg.outputs[0], mm.inputs[0]); L.new(sr.outputs[0], mm.inputs[1])
# 짙은 덩어리 = 그날의 스컴 판정 자리(줄무늬로 결을 준다) + 판정 세기에 비례한 옅은 줄무늬
simg = N.new('ShaderNodeTexImage'); simg.image = bpy.data.images['scum_mask']; simg.extension = 'CLIP'; simg.interpolation = 'Cubic'
L.new(uvw.outputs[0], simg.inputs[0])
ma_ = N.new('ShaderNodeMath'); ma_.operation = 'MULTIPLY_ADD'; ma_.inputs[1].default_value = 1.14; ma_.inputs[2].default_value = -0.14; ma_.use_clamp = True   # 덩어리 안에도 바람결 줄무늬가 보이게; L.new(sr.outputs[0], ma_.inputs[0])
fs_ = N.new('ShaderNodeMath'); fs_.operation = 'MULTIPLY'; L.new(simg.outputs[0], fs_.inputs[0]); L.new(ma_.outputs[0], fs_.inputs[1])
mm2 = N.new('ShaderNodeMath'); mm2.operation = 'MULTIPLY_ADD'; mm2.use_clamp = True; mm2.inputs[1].default_value = 0.45; L.new(mm.outputs[0], mm2.inputs[0]); L.new(fs_.outputs[0], mm2.inputs[2])
# 넓게 옅은 초록 기운(녹조가 있는 곳은 물빛 자체가 탁해진다)
tint = N.new('ShaderNodeMix'); tint.data_type = 'RGBA'; tint.inputs[6].default_value = (0.008, 0.016, 0.017, 1); tint.inputs[7].default_value = (0.020, 0.040, 0.020, 1)
L.new(aimg.outputs[0], tint.inputs[0]); L.new(tint.outputs[2], clean.inputs['Base Color'])
msh = N.new('ShaderNodeMixShader'); L.new(mm2.outputs[0], msh.inputs[0]); L.new(clean.outputs[0], msh.inputs[1]); L.new(alg.outputs[0], msh.inputs[2])
L.new(msh.outputs[0], out.inputs[0])
# 잔물결
wv = N.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 0.9; wv.inputs['Distortion'].default_value = 6; wv.inputs['Detail'].default_value = 6
rn = N.new('ShaderNodeTexNoise'); rn.inputs['Scale'].default_value = 0.35; rn.inputs['Detail'].default_value = 12
mpw = N.new('ShaderNodeMapping'); mpw.inputs['Scale'].default_value = (1, 1, 1); L.new(co.outputs['Object'], mpw.inputs['Vector']); L.new(mpw.outputs[0], wv.inputs['Vector']); L.new(mpw.outputs[0], rn.inputs['Vector'])
mx = N.new('ShaderNodeMath'); mx.operation = 'ADD'; L.new(wv.outputs[1], mx.inputs[0]); L.new(rn.outputs[0], mx.inputs[1])
bw = N.new('ShaderNodeBump'); bw.inputs['Strength'].default_value = 0.06; bw.inputs['Distance'].default_value = 0.4
L.new(mx.outputs[0], bw.inputs['Height']); L.new(bw.outputs[0], clean.inputs['Normal'])
wplane.data.materials.append(mw)

# ---------- 나무(입자) ----------
def make_tree(name, kind, h):
    import random
    rnd = random.Random(hash(name) & 0xffff)
    blobs = []
    if kind == 'pine':
        # 소나무: 줄기 위쪽에 납작한 잎 뭉치 여러 개(우산형) — 원뿔 크리스마스트리가 아니다
        for k in range(rnd.randint(6, 8)):
            ang = rnd.uniform(0, 6.283); rr = h * rnd.uniform(0.0, 0.20)
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=h * rnd.uniform(0.10, 0.16), location=(math.cos(ang) * rr, math.sin(ang) * rr, h * rnd.uniform(0.58, 0.92)))
            ob = bpy.context.active_object; ob.scale = (1, 1, 0.5); blobs.append(ob)
    else:
        # 활엽수(참나무류): 수관 안에 잎 뭉치 12~16개, 바깥쪽으로 치우치게
        for k in range(rnd.randint(12, 16)):
            ang = rnd.uniform(0, 6.283); u = rnd.random() ** 0.4
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=h * rnd.uniform(0.10, 0.17),
                location=(math.cos(ang) * h * 0.20 * u, math.sin(ang) * h * 0.20 * u, h * (0.64 + rnd.uniform(-0.14, 0.14) * (1 - 0.4 * u))))
            ob = bpy.context.active_object; ob.scale = (1, 1, 0.8); blobs.append(ob)
    for ob in blobs: ob.select_set(True)
    bpy.context.view_layer.objects.active = blobs[0]
    bpy.ops.object.join(); crown = bpy.context.active_object
    # 잎 뭉치 결: 둥근 혹(보로노이 거리² 반전) → 큰 굴곡(구름)
    vtex = bpy.data.textures.new('clump_' + name, 'VORONOI'); vtex.noise_scale = h * 0.045; vtex.distance_metric = 'DISTANCE_SQUARED'; vtex.weight_1 = -1.0
    dv = crown.modifiers.new('clump', 'DISPLACE'); dv.texture = vtex; dv.strength = h * 0.06; dv.mid_level = 0.0
    bpy.ops.object.modifier_apply(modifier='clump')
    ctex = bpy.data.textures.new('leafy_' + name, 'CLOUDS'); ctex.noise_scale = h * 0.09; ctex.noise_depth = 2
    dm = crown.modifiers.new('leafy', 'DISPLACE'); dm.texture = ctex; dm.strength = h * 0.08; dm.mid_level = 0.5
    bpy.ops.object.modifier_apply(modifier='leafy')
    for pl in crown.data.polygons: pl.use_smooth = True
    tr_h = h * (0.62 if kind == 'pine' else 0.4)
    bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=h * 0.03, depth=tr_h, location=(0, 0, tr_h / 2))
    trunk = bpy.context.active_object
    for o in (crown, trunk): o.select_set(True)
    bpy.context.view_layer.objects.active = crown
    bpy.ops.object.join(); t = bpy.context.active_object; t.name = name
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    m = bpy.data.materials.new('leaf_' + name); nt, N, L = nodes_of(m)
    o2 = N.new('ShaderNodeOutputMaterial'); b2 = principled(N); L.new(b2.outputs[0], o2.inputs[0]); b2.inputs['Roughness'].default_value = 0.85
    info = N.new('ShaderNodeObjectInfo'); rp = N.new('ShaderNodeValToRGB')
    base = (0.020, 0.050, 0.018, 1) if kind == 'pine' else (0.032, 0.070, 0.022, 1)
    hi = (0.050, 0.085, 0.030, 1) if kind == 'pine' else (0.080, 0.120, 0.035, 1)
    rp.color_ramp.elements[0].color = base; rp.color_ramp.elements[1].color = hi
    rp.color_ramp.elements.new(0.5); rp.color_ramp.elements[1].color = ((base[0] + hi[0]) / 2 * 1.1, (base[1] + hi[1]) / 2, (base[2] + hi[2]) / 2 * 0.9, 1)
    L.new(info.outputs['Random'], rp.inputs[0])
    # 뭉치 사이 오목한 곳은 어둡게(빛이 덜 드는 안쪽 잎)
    geo_ = N.new('ShaderNodeNewGeometry'); pr = N.new('ShaderNodeValToRGB')
    pr.color_ramp.elements[0].position = 0.42; pr.color_ramp.elements[0].color = (0.35, 0.35, 0.35, 1)
    pr.color_ramp.elements[1].position = 0.56; pr.color_ramp.elements[1].color = (1, 1, 1, 1)
    L.new(geo_.outputs['Pointiness'], pr.inputs[0])
    mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1.0
    L.new(rp.outputs[0], mul.inputs[6]); L.new(pr.outputs[0], mul.inputs[7]); L.new(mul.outputs[2], b2.inputs['Base Color'])
    b2.inputs['Subsurface Weight'].default_value = 0.10
    # 낮은 해가 잎을 비쳐 가장자리가 밝아지게(투과 22%)
    tl = N.new('ShaderNodeBsdfTranslucent'); L.new(mul.outputs[2], tl.inputs['Color'])
    msh_ = N.new('ShaderNodeMixShader'); msh_.inputs[0].default_value = 0.22
    L.new(b2.outputs[0], msh_.inputs[1]); L.new(tl.outputs[0], msh_.inputs[2]); L.new(msh_.outputs[0], o2.inputs[0])
    lb = N.new('ShaderNodeBump'); lb.inputs['Strength'].default_value = 0.55; lnz = N.new('ShaderNodeTexNoise'); lnz.inputs['Scale'].default_value = 2.2; lnz.inputs['Detail'].default_value = 6
    lco = N.new('ShaderNodeTexCoord'); L.new(lco.outputs['Object'], lnz.inputs['Vector']); L.new(lnz.outputs[0], lb.inputs['Height']); L.new(lb.outputs[0], b2.inputs['Normal'])
    t.data.materials.append(m)
    t.location = (0, 0, -500)
    return t
coll = bpy.data.collections.new('trees'); bpy.context.scene.collection.children.link(coll)
for nm, kd, hh in (('tA', 'broad', 13), ('tB', 'broad', 10), ('tC', 'pine', 15), ('tD', 'broad', 9), ('tE', 'pine', 12), ('tF', 'broad', 11)):
    t = make_tree(nm, kd, hh)
    for c in list(t.users_collection): c.objects.unlink(t)
    coll.objects.link(t)
coll.hide_render = False
# 카메라 자리(나무를 화면에 보이는 곳에만 두려고 먼저 정한다)
def at(lon, lat, z): x, y = xy(lon, lat); return Vector((x, y, z))
CAMS = {
    # 이름: (카메라 위치, 바라보는 점, 렌즈mm, 드론 앞거리m, 오른쪽m, 아래m, 드론 진행 방향°)
    'main': (Vector((860, -260, 135)), Vector((-260, 980, -120)), 35, 12.5, -2.6, 1.4, 318),
    'rev': (Vector((-420, 520, 140)), Vector((900, -420, -110)), 35, 12.5, 2.6, 1.4, 128),
    'high': (at(127.5930, 36.4250, 320), at(127.5720, 36.4400, -30), 32, 22.0, 4.0, 3.5, 312),
}
VIEW = CAMS.get(a.cam)
if VIEW:
    cp_, fw_ = VIEW[0], (VIEW[1] - VIEW[0]).normalized()
    rt_ = fw_.cross(Vector((0, 0, 1))).normalized(); upv_ = rt_.cross(fw_).normalized()
    th_ = 18.0 / VIEW[2]; tv_ = th_ * 9 / 16
def view_w(p):
    # 화면 안(여유 포함)이면 1, 가까울수록 빽빽하게. 화면 밖은 0
    if not VIEW: return 1.0
    d = p - cp_; fz = d.dot(fw_)
    if fz < 5: return 0.0
    if abs(d.dot(rt_)) > th_ * 1.15 * fz + 80 or abs(d.dot(upv_)) > tv_ * 1.3 * fz + 80: return 0.0
    dist = d.length
    return 1.0 if dist < 1500 else max(0.45, 1.0 - (dist - 1500) / 3000 * 0.55)
# 숲 밀도 = 정점 그룹(정사영상 숲 · 범위 밖은 경사·높이) × 화면 안 가중
vg = terrain.vertex_groups.new(name='forest')
wsum = 0.0
for vi in range(len(me.vertices)):
    i, j = divmod(vi, nc)
    f = sample_ortho(forest_o, lons[j], lats[i])
    if f is None or (sample_ortho(have, lons[j], lats[i]) or 0) < 0.5:
        z = Z[i, j] - WL
        f = 1.0 if z > 4 else 0.0
    else:
        wv_ = sample_ortho(water, lons[j], lats[i]) or 0
        f = 0.0 if wv_ > 0.5 else min(1.0, f * 1.4 + 0.15)
    f *= view_w(Vector(verts[vi]))
    wsum += f
    vg.add([vi], float(f), 'REPLACE')
CELL = (KY / 3600) * (KX / 3600) * 1.15                     # DEM 한 칸 면적(경사 보정)
n_trees = int(min(a.trees, a.density * CELL * wsum))
print('trees', n_trees, 'weighted area km2', round(CELL * wsum / 1e6, 2))
ps_mod = terrain.modifiers.new('trees', 'PARTICLE_SYSTEM'); psys = ps_mod.particle_system
pset = psys.settings; pset.type = 'HAIR'; pset.use_advanced_hair = True; pset.count = n_trees; pset.hair_length = 1.0
pset.render_type = 'COLLECTION'; pset.instance_collection = coll; pset.use_collection_pick_random = True
pset.particle_size = 1.1; pset.size_random = 0.30; pset.use_rotations = True; pset.rotation_mode = 'GLOB_Z'; pset.phase_factor_random = 2.0
pset.distribution = 'RAND'; pset.use_even_distribution = True
psys.vertex_group_density = 'forest'
# 수정자 순서: 섭디 → 물가 → 미세 → 나무
bpy.context.view_layer.objects.active = terrain

# ---------- 드론(산업용 쿼드콥터, 대각 약 0.9m) ----------
def add(op, **kw):
    getattr(bpy.ops.mesh, op)(**kw); return bpy.context.active_object
def mat(name, col, rough=0.45, metal=0.0, emit=None):
    m = bpy.data.materials.new(name); nt, N, L = nodes_of(m)
    o = N.new('ShaderNodeOutputMaterial'); b = principled(N); L.new(b.outputs[0], o.inputs[0])
    b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = emit; b.inputs['Emission Strength'].default_value = 8
    return m
m_body = mat('drone_body', (0.055, 0.058, 0.062, 1), 0.38)
m_arm = mat('drone_arm', (0.018, 0.018, 0.02, 1), 0.3)
m_motor = mat('drone_motor', (0.07, 0.07, 0.075, 1), 0.25, 0.6)
m_prop = mat('drone_prop', (0.02, 0.02, 0.022, 1), 0.35)
m_disc = bpy.data.materials.new('prop_disc'); nt, N, L = nodes_of(m_disc)
o_ = N.new('ShaderNodeOutputMaterial'); tr = N.new('ShaderNodeBsdfTransparent'); pb = principled(N); pb.inputs['Base Color'].default_value = (0.03, 0.03, 0.034, 1); pb.inputs['Roughness'].default_value = 0.4
gr = N.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; tco = N.new('ShaderNodeTexCoord')
mpd = N.new('ShaderNodeMapping'); mpd.inputs['Scale'].default_value = (2.6, 2.6, 2.6); L.new(tco.outputs['Object'], mpd.inputs['Vector']); L.new(mpd.outputs[0], gr.inputs['Vector'])
rr = N.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value = 0.0; rr.inputs['From Max'].default_value = 0.9; rr.inputs['To Min'].default_value = 0.30; rr.inputs['To Max'].default_value = 0.55
L.new(gr.outputs[0], rr.inputs['Value'])
ms_ = N.new('ShaderNodeMixShader'); L.new(rr.outputs[0], ms_.inputs[0]); L.new(tr.outputs[0], ms_.inputs[1]); L.new(pb.outputs[0], ms_.inputs[2]); L.new(ms_.outputs[0], o_.inputs[0])
try: m_disc.surface_render_method = 'BLENDED'
except Exception: pass
m_lens = mat('drone_lens', (0.005, 0.005, 0.006, 1), 0.05)
m_led = mat('drone_led', (0.6, 0.05, 0.02, 1), 0.3, 0.0, (1.0, 0.08, 0.02, 1))
m_led2 = mat('drone_led2', (0.05, 0.6, 0.1, 1), 0.3, 0.0, (0.1, 1.0, 0.2, 1))
parts = []
body = add('primitive_cube_add', size=1); body.scale = (0.30, 0.20, 0.075); bpy.ops.object.transform_apply(scale=True)
bv = body.modifiers.new('bv', 'BEVEL'); bv.width = 0.03; bv.segments = 4; body.data.materials.append(m_body); parts.append(body)
top = add('primitive_cylinder_add', vertices=24, radius=0.06, depth=0.02, location=(0, 0, 0.055)); top.data.materials.append(m_body); parts.append(top)
mast = add('primitive_cylinder_add', vertices=12, radius=0.008, depth=0.10, location=(-0.06, 0, 0.11)); mast.data.materials.append(m_arm); parts.append(mast)
gps = add('primitive_cylinder_add', vertices=24, radius=0.045, depth=0.018, location=(-0.06, 0, 0.165)); gps.data.materials.append(m_body); parts.append(gps)
for k, ang in enumerate((45, 135, 225, 315)):
    r = math.radians(ang); L_ = 0.42
    cx, cy = math.cos(r) * L_ / 2, math.sin(r) * L_ / 2
    arm = add('primitive_cylinder_add', vertices=12, radius=0.022, depth=L_, location=(cx, cy, 0.01))
    arm.rotation_euler = (0, math.radians(90), r); arm.data.materials.append(m_arm); parts.append(arm)
    mx_, my_ = math.cos(r) * L_, math.sin(r) * L_
    motor = add('primitive_cylinder_add', vertices=20, radius=0.042, depth=0.055, location=(mx_, my_, 0.03)); motor.data.materials.append(m_motor); parts.append(motor)
    led = add('primitive_uv_sphere_add', segments=8, ring_count=6, radius=0.012, location=(mx_ * 0.92, my_ * 0.92, -0.015)); led.data.materials.append(m_led if ang in (45, 315) else m_led2); parts.append(led)
    # 프로펠러: 모터 축에 두 날 한 줄. 회전 흐림은 렌더의 움직임 흐림으로
    blade = add('primitive_cylinder_add', vertices=48, radius=0.19, depth=0.002, location=(0, 0, 0))
    blade.data.materials.append(m_disc); blade['prop'] = (mx_, my_); parts.append(blade)
gim = add('primitive_cube_add', size=1, location=(0.20, 0, -0.10)); gim.scale = (0.09, 0.10, 0.07); gim.data.materials.append(m_body); parts.append(gim)
lens = add('primitive_cylinder_add', vertices=24, radius=0.03, depth=0.03, location=(0.255, 0, -0.10)); lens.rotation_euler = (0, math.radians(90), 0); lens.data.materials.append(m_lens); parts.append(lens)
for sy in (-0.13, 0.13):
    leg = add('primitive_cylinder_add', vertices=10, radius=0.012, depth=0.22, location=(0, sy, -0.12)); leg.data.materials.append(m_arm); parts.append(leg)
    skid = add('primitive_cylinder_add', vertices=10, radius=0.012, depth=0.36, location=(0, sy, -0.23)); skid.rotation_euler = (0, math.radians(90), 0); skid.data.materials.append(m_arm); parts.append(skid)
drone = bpy.data.objects.new('drone', None); bpy.context.scene.collection.objects.link(drone)
props = []
for o in parts:
    if 'prop' in o.keys():
        piv = bpy.data.objects.new('piv', None); bpy.context.scene.collection.objects.link(piv)
        piv.parent = drone; piv.location = (o['prop'][0], o['prop'][1], 0.065)
        o.parent = piv; o.location = (0, 0, 0); props.append(piv)
    else:
        o.parent = drone
SC = 1.6   # 화면에서 읽히게 실제보다 조금 크게(대각 약 1.4m)
drone.scale = (SC, SC, SC)

# ---------- 촬영 범위 선(셔터 순간) ----------
def footprint(cx, cy, w, h, yaw):
    bm = bmesh.new()
    corners = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    v = [bm.verts.new((cx + x * math.cos(yaw) - y * math.sin(yaw), cy + x * math.sin(yaw) + y * math.cos(yaw), 0.35)) for x, y in corners]
    for k in range(4): bm.edges.new((v[k], v[(k + 1) % 4]))
    m_ = bpy.data.meshes.new('fp'); bm.to_mesh(m_); bm.free()
    o = bpy.data.objects.new('footprint', m_); bpy.context.scene.collection.objects.link(o)
    sk = o.modifiers.new('sk', 'SKIN')
    for vv in o.data.skin_vertices[0].data: vv.radius = (0.35, 0.35)
    em = bpy.data.materials.new('fp'); nt, N, L = nodes_of(em)
    o_ = N.new('ShaderNodeOutputMaterial'); e_ = N.new('ShaderNodeEmission'); e_.inputs['Color'].default_value = (1, 0.98, 0.92, 1); e_.inputs['Strength'].default_value = 3.0
    L.new(e_.outputs[0], o_.inputs[0]); o.data.materials.append(em)
    o.visible_shadow = False
    return o

# ---------- 물안개(물 위 낮게, 듬성듬성) ----------
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 9)); fog = bpy.context.active_object; fog.name = 'mist'; fog.scale = (6400, 6400, 18)
mf = bpy.data.materials.new('mist'); nt, N, L = nodes_of(mf)
o_ = N.new('ShaderNodeOutputMaterial'); pv = N.new('ShaderNodeVolumePrincipled'); L.new(pv.outputs[0], o_.inputs['Volume'])
pv.inputs['Color'].default_value = (0.95, 0.93, 0.90, 1); pv.inputs['Anisotropy'].default_value = 0.55
tc = N.new('ShaderNodeTexCoord'); geo = N.new('ShaderNodeNewGeometry'); fn = N.new('ShaderNodeTexNoise'); fn.inputs['Scale'].default_value = 0.0035; fn.inputs['Detail'].default_value = 5
L.new(geo.outputs['Position'], fn.inputs['Vector'])
sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sep.inputs[0])
hz = N.new('ShaderNodeMapRange'); hz.inputs['From Min'].default_value = 0.0; hz.inputs['From Max'].default_value = 1.0; hz.inputs['To Min'].default_value = 1.0; hz.inputs['To Max'].default_value = 0.0
L.new(sep.outputs['Z'], hz.inputs['Value'])
fr = N.new('ShaderNodeMapRange'); fr.inputs['From Min'].default_value = 0.54; fr.inputs['From Max'].default_value = 0.76
L.new(fn.outputs[0], fr.inputs['Value'])
m1 = N.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'; L.new(hz.outputs[0], m1.inputs[0]); L.new(fr.outputs[0], m1.inputs[1])
m2 = N.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; m2.inputs[1].default_value = 0.0045; L.new(m1.outputs[0], m2.inputs[0])
L.new(m2.outputs[0], pv.inputs['Density'])
fog.data.materials.append(mf)

# 대기 원근(아주 옅은 산란)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 900)); air = bpy.context.active_object; air.name = 'air'; air.scale = (18000, 18000, 1820)
ma = bpy.data.materials.new('air'); nt, N, L = nodes_of(ma)
o_ = N.new('ShaderNodeOutputMaterial'); vs = N.new('ShaderNodeVolumePrincipled'); vs.inputs['Density'].default_value = 0.00005
vs.inputs['Color'].default_value = (0.78, 0.84, 0.95, 1); vs.inputs['Anisotropy'].default_value = 0.6; L.new(vs.outputs[0], o_.inputs['Volume'])
air.data.materials.append(ma)

# ---------- 하늘 · 해(2023-09-04 06시대, 동쪽 낮은 해) ----------
sc = bpy.context.scene
world = bpy.data.worlds.new('sky'); sc.world = world; world.use_nodes = True
wn = world.node_tree.nodes; wl = world.node_tree.links
for n in list(wn): wn.remove(n)
wo = wn.new('ShaderNodeOutputWorld'); bg = wn.new('ShaderNodeBackground'); sky = wn.new('ShaderNodeTexSky')
kinds = [it.identifier for it in bpy.types.ShaderNodeTexSky.bl_rna.properties['sky_type'].enum_items]
print('sky types', kinds)
for want in ('MULTIPLE_SCATTERING', 'NISHITA', 'SINGLE_SCATTERING'):
    if want in kinds: sky.sky_type = want; break
def sun_at(hhmm):
    # 2023-09-04 hh:mm KST, 정사영상 가운데에서의 해 고도·방위(천문 근사식, 대기 굴절 포함)
    import datetime
    hh, mm = map(int, hhmm.split(':'))
    t = datetime.datetime(2023, 9, 4, hh, mm) - datetime.timedelta(hours=9)
    n = (t - datetime.datetime(2000, 1, 1, 12)).total_seconds() / 86400
    Lm = (280.460 + 0.9856474 * n) % 360; g = math.radians((357.528 + 0.9856003 * n) % 360)
    lam = math.radians(Lm + 1.915 * math.sin(g) + 0.020 * math.sin(2 * g)); eps = math.radians(23.439 - 0.0000004 * n)
    ra = math.atan2(math.cos(eps) * math.sin(lam), math.cos(lam)); dec = math.asin(math.sin(eps) * math.sin(lam))
    ha = math.radians(((18.697374558 + 24.06570982441908 * n) % 24) * 15 + LON0) - ra; la = math.radians(LAT0)
    el = math.degrees(math.asin(math.sin(la) * math.sin(dec) + math.cos(la) * math.cos(dec) * math.cos(ha)))
    az = math.degrees(math.atan2(-math.sin(ha), math.tan(dec) * math.cos(la) - math.sin(la) * math.cos(ha))) % 360
    el += 1.02 / math.tan(math.radians(el + 10.3 / (el + 5.11))) / 60       # 굴절(Bennett)
    return el, az
el_, az_ = sun_at(a.time)
print('sun', a.time, 'el', round(el_, 2), 'az', round(az_, 2))
SUN_EL, SUN_AZ = math.radians(el_), math.radians(az_)
try:
    sky.sun_elevation = SUN_EL; sky.sun_rotation = math.radians(90) - SUN_AZ
    for k_, v_ in (('altitude', 150), ('air_density', 1.0), ('dust_density', 1.0), ('aerosol_density', 1.0), ('ozone_density', 1.4)):
        if hasattr(sky, k_): setattr(sky, k_, v_)
    try: sky.sun_disc = False
    except Exception: pass
except Exception as e: print('sky params', e)
wl.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 0.18; wl.new(bg.outputs[0], wo.inputs[0])
# 해 그림자를 또렷하게: 같은 방향의 해 조명
sun_dir = Vector((math.cos(SUN_EL) * math.sin(SUN_AZ), math.cos(SUN_EL) * math.cos(SUN_AZ), math.sin(SUN_EL)))
bpy.ops.object.light_add(type='SUN'); sun = bpy.context.active_object; sun.data.energy = 6.0; sun.data.angle = math.radians(0.6)
sun.data.color = (1.0, 0.70, 0.46)                                   # 고도 6° 안팎의 붉은 기운
sun.rotation_euler = sun_dir.to_track_quat('Z', 'Y').to_euler()

# ---------- 카메라 · 드론 배치(CAMS는 나무 배치 앞에서 정함) ----------
if a.cam == 'top':
    # 위에서 내려다본 지도(좌표 잡기용): 정사영상 범위, 안개·대기 끔, 100m 간격 눈금
    bx0, by0 = xy(B[0], B[1]); bx1, by1 = xy(B[2], B[3])
    bpy.ops.object.camera_add(location=((bx0 + bx1) / 2, (by0 + by1) / 2, 3000)); cam = bpy.context.active_object; sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(bx1 - bx0, by1 - by0) * 1.02; cam.data.clip_end = 6000
    for o in (fog, air, drone): o.hide_render = True
    for ch in drone.children_recursive: ch.hide_render = True
    print('TOP bounds m', round(bx0), round(by0), round(bx1), round(by1))
    CAMS['top'] = None
else:
  cpos, ctgt, lensmm, dfwd, drt, ddn, dhead = CAMS[a.cam]
  bpy.ops.object.camera_add(location=cpos); cam = bpy.context.active_object; sc.camera = cam
  cam.rotation_euler = (ctgt - cpos).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = lensmm; cam.data.clip_end = 30000; cam.data.clip_start = 0.5
  cam.data.sensor_width = 36
  fwd = (ctgt - cpos).normalized(); right = fwd.cross(Vector((0, 0, 1))).normalized(); up = right.cross(fwd).normalized()
  dpos = cpos + fwd * dfwd + right * drt - up * ddn
  drone.location = dpos; drone.rotation_euler = (math.radians(3), math.radians(-4), math.radians(90 - dhead))
  cam.data.dof.use_dof = True; cam.data.dof.focus_object = drone; cam.data.dof.aperture_fstop = 4.0
  print('camera', tuple(round(v, 1) for v in cpos), 'drone', tuple(round(v, 1) for v in dpos))
# 프로펠러 회전(움직임 흐림)
sc.frame_start, sc.frame_end = 0, 2
def all_fcurves(act):
    if hasattr(act, 'fcurves'):
        try: return list(act.fcurves)
        except Exception: pass
    out = []
    for layer in getattr(act, 'layers', []):
        for strip in layer.strips:
            for cb in getattr(strip, 'channelbags', []): out += list(cb.fcurves)
    return out
for i_, pv_ in enumerate(props):
    sgn = 1 if i_ % 2 == 0 else -1
    pv_.rotation_euler = (0, 0, 0); pv_.keyframe_insert('rotation_euler', frame=0)
    pv_.rotation_euler = (0, 0, sgn * math.radians(2600)); pv_.keyframe_insert('rotation_euler', frame=2)
    for fc in all_fcurves(pv_.animation_data.action):
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
sc.frame_set(1)

# ---------- 렌더 ----------
try:
    sc.render.engine = 'CYCLES'
except TypeError as e: print('engine', e)
prefs = bpy.context.preferences.addons['cycles'].preferences
for dev_type in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = dev_type; prefs.get_devices()
        if any(d.type == dev_type for d in prefs.devices):
            for d in prefs.devices: d.use = d.type == dev_type
            break
    except Exception as e: print('device', dev_type, e)
sc.cycles.device = 'GPU'
sc.cycles.samples = a.samples; sc.cycles.use_adaptive_sampling = True; sc.cycles.use_denoising = True
try: sc.cycles.denoiser = 'OPTIX'
except Exception: pass
sc.cycles.max_bounces = 6; sc.cycles.volume_bounces = 1; sc.cycles.transparent_max_bounces = 4
sc.cycles.volume_step_rate = 4.0; sc.cycles.volume_max_steps = 256
sc.render.use_motion_blur = False          # 프로펠러는 원판 재질로 회전을 표현 — 움직임 흐림은 나무 수십만 그루의 이동 정보를 만들어 메모리만 먹는다
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080; sc.render.resolution_percentage = a.pct
try:
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception as e: print('view', e)
sc.view_settings.exposure = a.exposure
sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = a.out
if a.save: bpy.ops.wm.save_as_mainfile(filepath=a.save)
bpy.ops.render.render(write_still=True)
print('WROTE', a.out)
