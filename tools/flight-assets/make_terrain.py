# 비행 장면 지형: Copernicus GLO-30 타일에서 30km 정사각 구역을 골라 고도 PNG(16bit)·절차적 질감·체크포인트를 만든다.
import json, math, heapq, sys
from pathlib import Path
import numpy as np, tifffile
from PIL import Image, ImageFilter

HERE = Path(__file__).parent
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
LAT0, LON0 = 47.0, 11.0          # 타일 왼쪽 위 모서리 (N46~47, E11~12)
WIDTH_M = 30000.0
N = 1024

dem = tifffile.imread(HERE / "dl" / "dem.tif").astype(np.float32)
H, W = dem.shape
dy = 111320.0 / H                                   # 행 간격(m)

def window(r0, c0):
    lat = LAT0 - (r0 + WIDTH_M / dy / 2) / H
    dx = 111320.0 * math.cos(math.radians(lat)) / W
    return int(WIDTH_M / dy), int(WIDTH_M / dx), lat

# 후보 창 중 기복(표준편차)이 크고 골짜기 바닥(낮은 땅)이 충분한 곳
best = None
for r0 in range(0, H - 1000, 150):
    for c0 in range(0, W - 1450, 150):
        nr, nc, lat = window(r0, c0)
        sub = dem[r0:r0 + nr:8, c0:c0 + nc:8]
        if sub.min() < 50:  # 바다·빈값 제외
            continue
        lo = (sub < np.percentile(sub, 12)).mean()
        score = sub.std() * (1 if (sub.max() - sub.min()) > 1800 else 0.3)
        if best is None or score > best[0]:
            best = (score, r0, c0, nr, nc, lat)
score, r0, c0, nr, nc, lat = best
crop = dem[r0:r0 + nr, c0:c0 + nc]
img = Image.fromarray(crop, mode="F").resize((N, N), Image.BICUBIC)
h = np.asarray(img, dtype=np.float32)
hmin, hmax = float(h.min()), float(h.max())
q = np.round((h - hmin) / (hmax - hmin) * 65535).astype(np.uint16)
Image.fromarray(q, mode="I;16").save(OUT / "terrain-height.png", optimize=True)

# ---- 절차적 질감 (2048) : 고도·경사·노이즈. 방향성 음영은 굽지 않는다(장면에서 해 방향이 돈다)
M = 2048
hh = np.asarray(Image.fromarray(h, mode="F").resize((M, M), Image.BICUBIC), dtype=np.float32)
px = WIDTH_M / M
gy, gx = np.gradient(hh, px)
slope = np.degrees(np.arctan(np.hypot(gx, gy)))
rng = np.random.default_rng(7)
def noise(scale, amp):
    small = rng.random((M // scale + 2, M // scale + 2)).astype(np.float32)
    return np.asarray(Image.fromarray(small, mode="F").resize((M, M), Image.BICUBIC), dtype=np.float32)[:M, :M] * amp
nz = noise(256, 1.0) * 0.5 + noise(64, 1.0) * 0.3 + noise(8, 1.0) * 0.2   # 0~1
e = hh + (nz - 0.5) * 260                                                   # 경계 흐트리기
def col(*c): return np.array(c, np.float32) / 255
valley = col(118, 132, 78); meadow = col(104, 124, 66); forest = col(42, 62, 36)
alp = col(126, 128, 92); rock = col(128, 122, 114); rock2 = col(96, 92, 88); snow = col(236, 238, 242)
rgb = np.zeros((M, M, 3), np.float32)
def mix(a, b, t): return a + (b - a) * np.clip(t, 0, 1)[..., None]
t_forest = (e - 900) / 250 - (slope < 8) * 0.8 * ((e < 1300))            # 골짜기 평지는 밭·초지
base = mix(valley[None, None] * np.ones((M, M, 1)), forest[None, None], t_forest)
base = mix(base, alp, (e - 1850) / 200)
base = mix(base, mix(rock[None, None] * np.ones((M, M, 1)), rock2, nz), np.maximum((slope - 34) / 10, (e - 2350) / 300))
snow_t = (e - 2750) / 200 - np.maximum(0, slope - 34) / 6
base = mix(base, snow, snow_t)
# 밭 무늬(골짜기 평지): 작은 사각 조각 밝기 변화
fields = np.asarray(Image.fromarray(rng.random((M // 10, M // 10)).astype(np.float32), mode='F').resize((M, M), Image.NEAREST), dtype=np.float32)
fields = fields * 0.6 + nz * 0.4
flat_low = np.clip((1250 - e) / 150, 0, 1) * np.clip((10 - slope) / 6, 0, 1)
base *= (1 + (fields - 0.5) * 0.14 * flat_low)[..., None]
# 오목한 곳 어둡게(가벼운 AO) — 방향성 없음
blur = np.asarray(Image.fromarray(hh, mode="F").resize((M // 32, M // 32), Image.BILINEAR).resize((M, M), Image.BICUBIC), dtype=np.float32)
ao = np.clip(1 + (hh - blur) / 600, 0.78, 1.12)
base *= ao[..., None]
base *= (0.94 + nz * 0.12)[..., None]
Image.fromarray((np.clip(base, 0, 1) * 255).astype(np.uint8)).save(OUT / "terrain-color.webp", quality=82, method=6)

# ---- 체크포인트: 낮은 골짜기 두 곳을 능선 하나 너머로 잇는 최소-최대(고개) 경로
S = 128
g = np.asarray(Image.fromarray(h, mode="F").resize((S, S), Image.BILINEAR), dtype=np.float32)
# 헬기는 골짜기를 따라 가다 능선 하나를 넘는다: 직선 위 최고점이 양 끝보다 0.8~1.5km 높은 골짜기 두 지점을 고른다
m = 20
inner = g[m:S - m, m:S - m]
low = np.argwhere(inner < np.percentile(inner, 22)) + m
pick = [tuple(int(x) for x in p) for p in low[:: max(1, len(low) // 120)]]
def line(a, b, n=64):
    return [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for t in np.linspace(0, 1, n)]
def gv(p):
    return float(g[min(S - 1, max(0, int(round(p[0])))), min(S - 1, max(0, int(round(p[1]))))])
cell_m = WIDTH_M / S
def col_of(a, b, k):
    L0 = line(a, b); ridge = L0[k]
    dr, dc = b[0] - a[0], b[1] - a[1]; ln = math.hypot(dr, dc); nr_, nc_ = -dc / ln, dr / ln
    cells = 700 / cell_m
    return L0, min(((ridge[0] + nr_ * t, ridge[1] + nc_ * t) for t in np.linspace(-cells, cells, 15)), key=gv)
cand = None
for a in pick:
    for b in pick:
        d = math.hypot(a[0] - b[0], a[1] - b[1])
        if not (S * 0.45 <= d <= S * 0.7): continue
        prof = [gv(p) for p in line(a, b)]
        k = int(np.argmax(prof))
        if not (0.3 < k / 63 < 0.7): continue
        L0, col = col_of(a, b, k)
        rise = gv(col) - max(prof[0], prof[-1])
        sc = -abs(rise - 850) - 4 * (abs((a[0] + b[0]) / 2 - S / 2) + abs((a[1] + b[1]) / 2 - S / 2))
        if cand is None or sc > cand[0]: cand = (sc, a, b, k, rise)
_, a, b, k, rise = cand
L0, col = col_of(a, b, k)
q1 = L0[k // 2]; q3 = L0[(k + 63) // 2]
pts = [a, q1, col, q3, b]
print("rise", round(rise), "col", round(gv(col)), "ends", gv(a), gv(b))
path = []
for i in range(4):
    path += line(pts[i], pts[i + 1], 24)[:-1]
path.append(b)
idx = None
names = ["이륙장 H", "솔내골", "바람재", "큰골 마을", "착륙장 H2"]
def to_pt(p, name):
    u, v = float((p[1] + 0.5) / S), float((p[0] + 0.5) / S)
    ri, ci = min(N - 1, int(v * N)), min(N - 1, int(u * N))
    return {"name": name, "u": round(u, 4), "v": round(v, 4),
            "x_m": round((u - 0.5) * WIDTH_M, 1), "z_m": round((v - 0.5) * WIDTH_M, 1),
            "elev_m": round(float(h[ri, ci]), 1)}
cps = [to_pt(p, names[i]) for i, p in enumerate(pts)]
route = [[round((p[1] + 0.5) / S, 4), round((p[0] + 0.5) / S, 4)] for p in path]

meta = {
    "source": "Copernicus DEM GLO-30 (tile N46 E011), cropped 30km and resampled",
    "crop": {"row0": r0, "col0": c0, "rows": nr, "cols": nc, "center_lat": round(lat, 3)},
    "width_m": WIDTH_M, "depth_m": WIDTH_M,
    "height": {"file": "terrain-height.png", "size": N, "format": "PNG 16-bit gray, 0=min_m 65535=max_m",
               "min_m": round(hmin, 1), "max_m": round(hmax, 1)},
    "color": {"file": "terrain-color.webp", "size": M, "kind": "procedural (elevation+slope+noise), no directional shading baked"},
    "axes": "u = 왼→오(동쪽), v = 위→아래(남쪽), 0~1. x_m/z_m = 구역 중심 기준 미터(x 동쪽+, z 남쪽+). 웹 Three.js: x=x_m, y=elev_m-min_m(×과장), z=z_m",
    "checkpoints": cps,
    "route_uv": route,
    "note": "지명은 가상. 실제 지역 이름·좌표는 화면에 쓰지 않는다.",
}
(OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps({k: meta[k] for k in ("crop", "height")}, ensure_ascii=False), len(path), cps)
