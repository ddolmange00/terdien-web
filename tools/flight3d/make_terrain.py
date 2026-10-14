# 비행 장면 지형 자산 — 실제 자료 셋을 같은 격자로 맞춘다.
#  고도: Copernicus DEM GLO-30(© DLR e.V. 2010-2014, © Airbus DS 2014-2018, Copernicus·EU·ESA) — data/film/copernicus_glo30_*.tif + 먼 산은 원격 COG 줄인 판
#  색:   Sentinel-2 L2A(2025-10-28, 타일 52SDG, Copernicus Sentinel data 2025) B04·B03·B02 10 m — 원격 COG 에서 창만 읽음(L2A 는 이미 지형 그늘 보정)
#  덮개: ESA WorldCover 10 m 2021 v200(CC BY 4.0) — 나무·밭·마을·물 자리
# 구역: 강원 산간(정선·평창 일대) — 앱 시험 경로(경기 남양주·가평)와 무관. 지명은 화면에 쓰지 않는다(D-12).
# 사용: python -I tools/flight3d/make_terrain.py --out public/films/flight3d [--preview <dir>]
import argparse, gzip, json, math, os, sys, time
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cog import COG          # noqa: E402
from geo import Grid, ll2utm  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True)
ap.add_argument('--preview', default='')
ap.add_argument('--data', default=os.path.join(HERE, '..', '..', 'data', 'film'))
a = ap.parse_args()
CACHE = os.path.join(a.data, 'cache'); os.makedirs(CACHE, exist_ok=True)

def cread(c, x0, y0, x1, y1):
    import hashlib
    key = hashlib.md5(f'{c.url}|{c.lv}|{x0},{y0},{x1},{y1}'.encode()).hexdigest()[:16]
    fn = os.path.join(CACHE, key + '.npy')
    if os.path.exists(fn):
        return np.load(fn)
    arr = c.read(x0, y0, x1, y1)
    np.save(fn, arr)
    return arr
os.makedirs(a.out, exist_ok=True)

LAT0, LON0 = 37.420, 128.512          # 구역 중심
NW, NH = 2048, 1600                   # 고도 격자
SP = 27.5                             # 고도 칸(m)
TW, TH = 4096, 3200                   # 색 질감
G = Grid(LAT0, LON0, NW * SP, NH * SP)
print('region', G.bounds_ll(), 'size', G.w, G.h)
S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/52/S/DG/2025/10/S2C_52SDG_20251028_0_L2A/'
SUN_AZ, SUN_EL = 166.767, 38.407      # 촬영 시각의 해(STAC view:sun_*)
WC = 'https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N36E126_Map.tif'
DEM = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_{t}_DEM/Copernicus_DSM_COG_10_{t}_DEM.tif'


def bilinear(img, fx, fy):
    h, w = img.shape[:2]
    fx = np.clip(fx, 0, w - 1.0001); fy = np.clip(fy, 0, h - 1.0001)
    x0 = fx.astype(np.int64); y0 = fy.astype(np.int64); tx = fx - x0; ty = fy - y0
    if img.ndim == 3:
        tx = tx[..., None]; ty = ty[..., None]
    return (img[y0, x0] * (1 - tx) * (1 - ty) + img[y0, x0 + 1] * tx * (1 - ty) + img[y0 + 1, x0] * (1 - tx) * ty + img[y0 + 1, x0 + 1] * tx * ty)


def grid_xz(nw, nh, sp_x, sp_z):
    x = (np.arange(nw) + 0.5) * sp_x - nw * sp_x / 2
    z = (np.arange(nh) + 0.5) * sp_z - nh * sp_z / 2
    return np.meshgrid(x, z)


# ---------------------------------------------------------------- 고도(안쪽, 27.5 m)
t0 = time.time()
dem = np.asarray(Image.open(os.path.join(a.data, 'copernicus_glo30_N37E128.tif')), np.float32)   # 3600², 행 0 = 38°N
X, Z = grid_xz(NW, NH, SP, SP)
lat, lon = G.ll(X, Z)
hgt = bilinear(dem, (lon - 128.0) * 3600 - 0.5, (38.0 - lat) * 3600 - 0.5).astype(np.float32)
del dem
print('height', hgt.min(), hgt.max(), f'{time.time() - t0:.1f}s')

# ---------------------------------------------------------------- 먼 산(바깥 고리) — 200 km 사방, 200 m (원격 COG 줄인 판 level 2 = 약 120 m)
FW = FH = 1000; FSP = 200.0
GF = Grid(LAT0, LON0, FW * FSP, FH * FSP)
XF, ZF = grid_xz(FW, FH, FSP, FSP)
latf, lonf = GF.ll(XF, ZF)
far = np.zeros((FH, FW), np.float32)
for la in (36, 37, 38):
    for lo in (127, 128, 129):
        m = (latf >= la) & (latf < la + 1) & (lonf >= lo) & (lonf < lo + 1)
        if not m.any():
            continue
        t = f'N{la:02d}_00_E{lo:03d}_00'
        try:
            c = COG(DEM.format(t=t)).level(2)
            arr = cread(c, 0, 0, c.width, c.height)[..., 0].astype(np.float32)
            arr[arr < -100] = 0
            far[m] = bilinear(arr, (lonf[m] - lo) * c.width - 0.5, (la + 1 - latf[m]) * c.height - 0.5)
            print('far tile', t, arr.shape)
        except Exception as e:
            print('far tile missing', t, e)     # 바다 등
far = np.maximum(far, 0)

# ---------------------------------------------------------------- 질감 격자 좌표는 행 묶음마다 계산(메모리 절약)
CH = 256
tx1 = (np.arange(TW) + 0.5) * (G.w / TW) - G.w / 2
def rows_ll(r):
    tz1 = (np.arange(r, min(TH, r + CH)) + 0.5) * (G.h / TH) - G.h / 2
    TXc, TZc = np.meshgrid(tx1, tz1)
    return TXc, TZc, *G.ll(TXc, TZc)

# ---------------------------------------------------------------- ESA WorldCover(색 질감 격자, 가장 가까운 칸)
wc = COG(WC)
la_s, lo_w, la_n, lo_e = G.bounds_ll()
c0 = int((lo_w - 126.0) * 12000) - 4; c1 = int((lo_e - 126.0) * 12000) + 5
r0 = int((39.0 - la_n) * 12000) - 4; r1 = int((39.0 - la_s) * 12000) + 5
t0 = time.time()
wcw = cread(wc, c0, r0, c1, r1)[..., 0]
print('worldcover window', wcw.shape, f'{time.time() - t0:.1f}s')
cls = np.empty((TH, TW), np.uint8)
for r in range(0, TH, CH):
    _, _, la, lo = rows_ll(r)
    cls[r:r + CH] = wcw[np.clip(((39.0 - la) * 12000 - r0).astype(np.int64), 0, wcw.shape[0] - 1),
                        np.clip(((lo - 126.0) * 12000 - c0).astype(np.int64), 0, wcw.shape[1] - 1)]
del wcw
print('classes', {int(k): int(v) for k, v in zip(*np.unique(cls, return_counts=True))})

# ---------------------------------------------------------------- Sentinel-2 색(10 m → 13.75 m, 해 그늘 걷기)
x0u, y0u, pxu, _ = COG(S2 + 'B04.tif').geo()
cx_, cy_ = ll2utm(np.array([la_s, la_s, la_n, la_n]), np.array([lo_w, lo_e, lo_w, lo_e]), 52)
cc0 = int((cx_.min() - x0u) / pxu) - 4; cc1 = int((cx_.max() - x0u) / pxu) + 5
rr0 = int((y0u - cy_.max()) / pxu) - 4; rr1 = int((y0u - cy_.min()) / pxu) + 5
def rows_px(r):
    _, _, la, lo = rows_ll(r)
    ux, uy = ll2utm(la, lo, 52)
    return (ux - x0u) / pxu - cc0 - 0.5, (y0u - uy) / pxu - rr0 - 0.5
rgb = np.empty((TH, TW, 3), np.float32)
for k, b in enumerate(('B04', 'B03', 'B02')):
    t0 = time.time()
    c = COG(S2 + b + '.tif')
    w = cread(c, cc0, rr0, cc1, rr1)[..., 0]
    nod = w == 0
    # 이 자료(Earth Search 사본)의 DN 은 +1000 더함이 없다: 숲 붉은 띠 평균 DN ≈ 390 → 반사율 0.039(더함이 있다면 음수). STAC 의 offset −0.1 은 쓰지 않는다
    wf = w.astype(np.float32) * 0.0001; del w
    wf[nod] = 0.0
    # 13.75 m 로 줄이기 전에 살짝 흐려 계단 무늬를 막는다
    wf = gaussian_filter(wf, 0.55)
    nodf = nod.astype(np.float32); del nod
    for r in range(0, TH, CH):
        fx, fy = rows_px(r)
        v = bilinear(wf, fx, fy)
        v[bilinear(nodf, fx, fy) > 0.01] = np.nan
        rgb[r:r + CH, :, k] = v
    print('band', b, wf.shape, f'{time.time() - t0:.1f}s')
    del wf, nodf
scl = COG(S2 + 'SCL.tif')
sw = cread(scl, cc0 // 2, rr0 // 2, cc1 // 2 + 1, rr1 // 2 + 1)[..., 0]
sclt = np.empty((TH, TW), np.uint8)
for r in range(0, TH, CH):
    fx, fy = rows_px(r)
    sclt[r:r + CH] = sw[np.clip(((fy + rr0) / 2 - rr0 // 2).astype(np.int64), 0, sw.shape[0] - 1), np.clip(((fx + cc0) / 2 - cc0 // 2).astype(np.int64), 0, sw.shape[1] - 1)]
del sw
bad = np.isin(sclt, [0, 1, 3, 8, 9, 10]) | ~np.isfinite(rgb).all(-1)
print('cloud/shadow/nodata share', float(bad.mean()))

# 해 그늘 걷기: 질감 격자 고도 → 법선 → 촬영 시각 해의 입사각 cos(i)
TXg, TZg = np.meshgrid(tx1.astype(np.float32), ((np.arange(TH) + 0.5) * (G.h / TH) - G.h / 2).astype(np.float32))
th = bilinear(hgt, (TXg + G.w / 2) / SP - 0.5, (TZg + G.h / 2) / SP - 0.5).astype(np.float32)
del TXg, TZg
thb = gaussian_filter(th, 0.8)
gz, gx = np.gradient(thb, G.h / TH, G.w / TW)              # gz: 남쪽(+z) 기울기
nx, ny, nz = -gx, np.ones_like(gx), -gz                      # x 동, y 위, z 남
nn = np.sqrt(nx * nx + ny * ny + nz * nz); nx /= nn; ny /= nn; nz /= nn
saz, sel = math.radians(SUN_AZ), math.radians(SUN_EL)
lx, ly, lz = math.sin(saz) * math.cos(sel), math.sin(sel), -math.cos(saz) * math.cos(sel)   # 방위: 북 0 → 동 90
cosi = nx * lx + ny * ly + nz * lz
cosz = math.sin(sel)
# L2A 반사율은 ESA 처리(Sen2Cor)에서 이미 지형 그늘이 보정돼 있다 — 원본 밝기와 촬영 시각 해 입사각의 상관이 0 에 가깝다.
# 그래서 여기서는 보정하지 않고, 확인용 상관만 찍는다(덧보정하면 북사면이 밝아지는 과보정이 된다: 상관 −0.21).
lum = rgb.mean(-1)
ok = np.isfinite(lum) & (cls == 10)
sub = np.flatnonzero(ok.ravel())[::41]
print('corr(L2A luminance, cos i at acquisition) =', float(np.corrcoef(lum.ravel()[sub], cosi.ravel()[sub])[0, 1]))
del lum
del cosi, nx, ny, nz, gx, gz, thb
# 구름·그늘·빈칸 = 같은 덮개 종류의 중앙값 색
for k_cls in np.unique(cls):
    m = (cls == k_cls)
    good = m & ~bad
    if good.sum() > 100:
        med = np.nanmedian(rgb[good], axis=0)
        rgb[m & bad] = med
rgb = np.nan_to_num(np.clip(rgb, 0, 1))
print('albedo mean', rgb.reshape(-1, 3).mean(0))

# ---------------------------------------------------------------- 저장
def pack2d(q):
    """2차원 차분(왼쪽 + 위 − 왼쪽위 예측) → [첫 행 int16][첫 열 int16][나머지 int8] gzip. 되돌리기: 열 방향 누적 → 행 방향 누적."""
    q = q.astype(np.int32)
    d1 = q.copy(); d1[:, 1:] = q[:, 1:] - q[:, :-1]
    d2 = d1.copy(); d2[1:, :] = d1[1:, :] - d1[:-1, :]
    inner = d2[1:, 1:]
    assert inner.min() >= -127 and inner.max() <= 127, (inner.min(), inner.max())
    return gzip.compress(d2[0, :].astype('<i2').tobytes() + d2[1:, 0].astype('<i2').tobytes() + inner.astype(np.int8).tobytes(), 9)

q_lo = float(np.floor(hgt.min())) - 5; QS = 0.5
q = np.round((hgt - q_lo) / QS)
open(os.path.join(a.out, 'terrain-h.bin.gz'), 'wb').write(pack2d(q))
FQ = 2.0
open(os.path.join(a.out, 'terrain-far.bin.gz'), 'wb').write(pack2d(np.round(far / FQ)))
srgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(rgb, 1 / 2.4) - 0.055)
Image.fromarray((np.clip(srgb, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(a.out, 'terrain-c.webp'), 'WEBP', quality=84, method=6)
# 덮개: 0 기타 1 나무 2 풀·관목 3 밭 4 마을 5 맨땅 6 물 7 습지
lut = np.zeros(256, np.uint8)
lut[10] = 1; lut[20] = 2; lut[30] = 2; lut[40] = 3; lut[50] = 4; lut[60] = 5; lut[80] = 6; lut[90] = 7; lut[100] = 2
lc = lut[cls]
open(os.path.join(a.out, 'terrain-lc.bin.gz'), 'wb').write(gzip.compress(lc.astype(np.uint8).tobytes(), 9))   # 번호 바이트 그대로 — 재생기가 캔버스 없이 일꾼에서 푼다
meta = {
    'center': [LAT0, LON0], 'size': [NW, NH], 'spacing': SP, 'h_lo': q_lo, 'h_step': QS,
    'tex': [TW, TH], 'far': {'size': [FW, FH], 'spacing': FSP, 'h_step': FQ},
    'lc': {'size': [int(lc.shape[1]), int(lc.shape[0])], '0': 'other', '1': 'tree', '2': 'grass/shrub', '3': 'crop', '4': 'built', '5': 'bare', '6': 'water', '7': 'wetland', 'format': 'gzip(번호 바이트 W×H, 행 0 = 북쪽)'},
    'axes': 'x = 동쪽 +, z = 남쪽 +, 원점 = 구역 중심. 행 0 = 북쪽 끝. 고도 = gzip([첫 행 int16][첫 열 int16][2차원 차분 int8]) → 열 누적·행 누적 → h_lo + q × h_step (m)',
    'sources': {
        'dem': 'Copernicus DEM GLO-30 (N37E128 + COG overviews for far ring)',
        'color': 'Sentinel-2 L2A S2C_MSIL2A_20251028T021821_N0511_R003_T52SDG B04/B03/B02 (L2A already terrain-corrected; no extra correction)',
        'landcover': 'ESA WorldCover 10m 2021 v200 (N36E126)',
    },
}
json.dump(meta, open(os.path.join(a.out, 'terrain.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for fn in ('terrain-h.bin.gz', 'terrain-far.bin.gz', 'terrain-c.webp', 'terrain-lc.bin.gz'):
    print(fn, os.path.getsize(os.path.join(a.out, fn)) // 1024, 'KB')

if a.preview:
    # 계획용: 해 그늘 걷은 색 + 오후 해 음영(남서 240°, 15°)
    hs_small = np.asarray(Image.fromarray(hgt, 'F').resize((NW // 2, NH // 2)), np.float32)
    gz2, gx2 = np.gradient(hs_small, SP * 2, SP * 2)
    n2 = np.stack([-gx2, np.ones_like(gx2), -gz2], -1); n2 /= np.linalg.norm(n2, axis=-1, keepdims=True)
    s = np.radians(240); e = np.radians(15)
    L = np.array([math.sin(s) * math.cos(e), math.sin(e), -math.cos(s) * math.cos(e)])
    sh = np.clip(n2 @ L, 0, 1)
    col = np.asarray(Image.fromarray((np.clip(srgb, 0, 1) * 255).astype(np.uint8)).resize((NW // 2, NH // 2)), np.float32) / 255
    pv = np.clip(col * (0.35 + 1.1 * sh[..., None]) * 1.5, 0, 1)
    Image.fromarray((pv * 255).astype(np.uint8)).save(os.path.join(a.preview, 'terrain_preview.jpg'), quality=88)
    print('preview written')
