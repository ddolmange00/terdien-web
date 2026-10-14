# 비행 경로·시각표 — 실제 지형(terrain-h) 위에서 골짜기·고개를 따라 짠다. 결과 = public/films/flight3d/route.json
#  경로: 기지(동쪽 골짜기) → 큰 산 남쪽 사면 순찰 → 능선 헬기장 착륙 훈련(접지 후 이륙) → 남서쪽 물돌이(해 짐) → 남쪽 골짜기로 돌아 기지 귀환(야간)
#  시각: 2026-10-13(화) KST. 해 위치 = NOAA 태양 위치식(기지 경위도). 속도·시간·거리는 서로 맞게(평균 약 80 kt 순찰).
#  지명은 모두 가상(실제 지명·좌표는 화면에 쓰지 않는다, D-12).
# 사용: python -I tools/flight3d/plan_route.py --dir public/films/flight3d [--preview <dir>]
import argparse, gzip, json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from geo import Grid  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--dir', required=True)
ap.add_argument('--preview', default='')
a = ap.parse_args()
meta = json.load(open(os.path.join(a.dir, 'terrain.json'), encoding='utf-8'))
NW, NH = meta['size']; SP = meta['spacing']
raw = gzip.open(os.path.join(a.dir, 'terrain-h.bin.gz')).read()
d2 = np.zeros((NH, NW), np.int32)
d2[0] = np.frombuffer(raw[:NW * 2], '<i2'); d2[1:, 0] = np.frombuffer(raw[NW * 2:NW * 2 + (NH - 1) * 2], '<i2')
d2[1:, 1:] = np.frombuffer(raw[NW * 2 + (NH - 1) * 2:], np.int8).reshape(NH - 1, NW - 1)
HGT = (meta['h_lo'] + np.cumsum(np.cumsum(d2, 0), 1) * meta['h_step']).astype(np.float32)
G = Grid(meta['center'][0], meta['center'][1], NW * SP, NH * SP)


def hat(x, z):
    """지형 고도(m) — 쌍선형."""
    fx = (np.asarray(x) + NW * SP / 2) / SP - 0.5; fz = (np.asarray(z) + NH * SP / 2) / SP - 0.5
    fx = np.clip(fx, 0, NW - 1.001); fz = np.clip(fz, 0, NH - 1.001)
    i, j = fz.astype(int), fx.astype(int); tz, tx = fz - i, fx - j
    return HGT[i, j] * (1 - tx) * (1 - tz) + HGT[i, j + 1] * tx * (1 - tz) + HGT[i + 1, j] * (1 - tx) * tz + HGT[i + 1, j + 1] * tx * tz


def local_max(x, z, r):
    best = (-1, x, z)
    for dx in np.linspace(-r, r, 41):
        for dz in np.linspace(-r, r, 41):
            hh = float(hat(x + dx, z + dz))
            if hh > best[0]: best = (hh, x + dx, z + dz)
    return best


# ---------------------------------------------------------------- 지점(가상 이름)
BASE = (12800.0, -1880.0)            # 기지 헬기장(강 동쪽 넓은 들 — 가상 시설). 서북서로 보면 강·숲 산·최고봉이 겹친다
PEAK = local_max(4500, -4700, 600)    # 큰 산 꼭대기(구역 최고봉)
TRAIN = local_max(-2400, -1200, 700)  # 능선 헬기장(산 위 비상 착륙장 — 가상)
print('base h', float(hat(*BASE)), 'peak', PEAK, 'train', TRAIN)
# (이름, x, z, 종류, AGL 또는 0, 구간 속도 kt) — 종류: 'pad' 이착륙·머묾 · 'tgo' 접지 후 바로 이륙 · 'agl' 지형 위 높이
# 카메라는 기지 뒤에서 서북서(285°)만 본다 — 순찰 고리를 기지에서 본 방위 270~315° 안에 두어(큰봉을 북쪽으로 돌아 서쪽 고개 → 바람재 → 큰봉 남사면)
# 높은 카메라가 거의 움직이지 않아도 궤적 전체가 화면 안에서 그려지게 한다. 귀환(남쪽 물돌이)은 화면 밖 왼쪽 — 그동안 카메라는 기지로 내려앉는다.
# 황금빛 순찰 → 능선 헬기장에 곧장 접근해 착륙 → 머무는 중 일몰 → 박명 귀환
def at_brg(brg, km):
    return (BASE[0] + km * 1000 * math.sin(math.radians(brg)), BASE[1] - km * 1000 * math.cos(math.radians(brg)))
WPS = [
    ('기지', BASE[0], BASE[1], 'pad', 0, 92),
    ('솔내골', *at_brg(300, 4.5), 'agl', 260, 92),
    ('큰골', *at_brg(312, 9.5), 'agl', 280, 92),
    ('북쪽 능선', *at_brg(303, 15.0), 'agl', 300, 92),
    ('서쪽 고개', *at_brg(290, 19.0), 'agl', 300, 92),
    ('바람재', *at_brg(280, 14.0), 'agl', 280, 80),
    ('큰봉 남사면', 4500, -3300, 'agl', 250, 75),
    ('갈림골', -3200, -2600, 'agl', 250, 75),
    # 능선 헬기장: 곧장 접근해 한 번 내려앉는다(2026-10-14 — 장주 2회는 압축된 시간에서 헬기가 빙빙 도는 것처럼 보여 뺐다, 대표님 지적)
    ('능선 헬기장', TRAIN[1], TRAIN[2], 'pad', 0, 115),
    ('물돌이', -10600, 4300, 'agl', 380, 115),
    ('안골', -5200, 7600, 'agl', 330, 115),
    ('너른들', 1800, 6200, 'agl', 300, 115),
    ('동쪽 고개', 7800, 2600, 'agl', 300, 115),
    ('기지', BASE[0], BASE[1], 'pad', 0, 115),
]

# ---------------------------------------------------------------- 시각표(분, KST 17:00 기준)
DATE = (2026, 10, 13)
LAT, LON = G.ll(BASE[0], BASE[1])
LAT, LON = float(LAT), float(LON)


def sun_pos(minutes_after_17):
    """NOAA 태양 위치(고도·방위, 도). 대기 굴절 보정 포함."""
    y, mo, dd = DATE
    hh = 17 + minutes_after_17 / 60.0
    jd = 367 * y - (7 * (y + (mo + 9) // 12)) // 4 + (275 * mo) // 9 + dd + 1721013.5 + (hh - 9) / 24.0
    T = (jd - 2451545.0) / 36525.0
    L0 = (280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360
    M = 357.52911 + T * (35999.05029 - 0.0001537 * T)
    e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T)
    C = (math.sin(math.radians(M)) * (1.914602 - T * (0.004817 + 0.000014 * T)) + math.sin(math.radians(2 * M)) * (0.019993 - 0.000101 * T) + math.sin(math.radians(3 * M)) * 0.000289)
    true_long = L0 + C
    omega = 125.04 - 1934.136 * T
    lam = true_long - 0.00569 - 0.00478 * math.sin(math.radians(omega))
    eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60
    eps = eps0 + 0.00256 * math.cos(math.radians(omega))
    decl = math.degrees(math.asin(math.sin(math.radians(eps)) * math.sin(math.radians(lam))))
    yv = math.tan(math.radians(eps / 2)) ** 2
    eqt = 4 * math.degrees(yv * math.sin(2 * math.radians(L0)) - 2 * e * math.sin(math.radians(M)) + 4 * e * yv * math.sin(math.radians(M)) * math.cos(2 * math.radians(L0)) - 0.5 * yv * yv * math.sin(4 * math.radians(L0)) - 1.25 * e * e * math.sin(2 * math.radians(M)))
    tst = ((hh - 9) * 60 + eqt + 4 * LON) % 1440
    ha = tst / 4 - 180
    zen = math.degrees(math.acos(math.sin(math.radians(LAT)) * math.sin(math.radians(decl)) + math.cos(math.radians(LAT)) * math.cos(math.radians(decl)) * math.cos(math.radians(ha))))
    el = 90 - zen
    # 굴절
    if el > 85: r = 0
    elif el > 5: r = 58.1 / math.tan(math.radians(el)) - 0.07 / math.tan(math.radians(el)) ** 3 + 0.000086 / math.tan(math.radians(el)) ** 5
    elif el > -0.575: r = 1735 + el * (-518.2 + el * (103.4 + el * (-12.79 + el * 0.711)))
    else: r = -20.774 / math.tan(math.radians(el))
    el += r / 3600
    az = (math.degrees(math.atan2(math.sin(math.radians(ha)), math.cos(math.radians(ha)) * math.sin(math.radians(LAT)) - math.tan(math.radians(decl)) * math.cos(math.radians(LAT)))) + 180) % 360
    return el, az


def moon_pos(minutes_after_17):
    """달 위치(고도·방위, 도) — Meeus 47장 주요 항(정확도 약 0.3°) + 지구 중심 → 관측자 시차."""
    y, mo, dd = DATE
    hh = 17 + minutes_after_17 / 60.0
    jd = 367 * y - (7 * (y + (mo + 9) // 12)) // 4 + (275 * mo) // 9 + dd + 1721013.5 + (hh - 9) / 24.0
    T = (jd - 2451545.0) / 36525.0
    r = math.radians
    Lp = 218.3164477 + 481267.88123421 * T
    D = 297.8501921 + 445267.1114034 * T
    M = 357.5291092 + 35999.0502909 * T
    Mp = 134.9633964 + 477198.8675055 * T
    Fa = 93.2720950 + 483202.0175233 * T
    lon = Lp + 6.288774 * math.sin(r(Mp)) + 1.274027 * math.sin(r(2 * D - Mp)) + 0.658314 * math.sin(r(2 * D)) + 0.213618 * math.sin(r(2 * Mp)) \
        - 0.185116 * math.sin(r(M)) - 0.114332 * math.sin(r(2 * Fa)) + 0.058793 * math.sin(r(2 * D - 2 * Mp)) + 0.057066 * math.sin(r(2 * D - M - Mp)) \
        + 0.053322 * math.sin(r(2 * D + Mp)) + 0.045758 * math.sin(r(2 * D - M))
    lat = 5.128122 * math.sin(r(Fa)) + 0.280602 * math.sin(r(Mp + Fa)) + 0.277693 * math.sin(r(Mp - Fa)) + 0.173237 * math.sin(r(2 * D - Fa))
    dist = 385000.56 - 20905.355 * math.cos(r(Mp)) - 3699.111 * math.cos(r(2 * D - Mp)) - 2955.968 * math.cos(r(2 * D))
    eps = 23.4392911 - 0.0130042 * T
    ra = math.atan2(math.sin(r(lon)) * math.cos(r(eps)) - math.tan(r(lat)) * math.sin(r(eps)), math.cos(r(lon)))
    dec = math.asin(math.sin(r(lat)) * math.cos(r(eps)) + math.cos(r(lat)) * math.sin(r(eps)) * math.sin(r(lon)))
    gmst = (280.46061837 + 360.98564736629 * (jd - 2451545.0)) % 360
    ha = r(gmst + LON) - ra
    alt = math.asin(math.sin(r(LAT)) * math.sin(dec) + math.cos(r(LAT)) * math.cos(dec) * math.cos(ha))
    az = math.atan2(math.sin(ha), math.cos(ha) * math.sin(r(LAT)) - math.tan(dec) * math.cos(r(LAT)))
    alt_deg = math.degrees(alt) - math.degrees(math.asin(6378.14 / dist)) * math.cos(alt)    # 시차
    return alt_deg, (math.degrees(az) + 180) % 360, (lon - (280.46646 + 36000.76983 * T)) % 360   # 해와 달의 황경 차(월령 각)


# 일몰 = 해 윗가장자리가 지평선(굴절 포함 고도 −0.833° 기하) — 여기선 굴절 포함 고도 −0.267°(반지름)로 찾는다
lo, hi = 20.0, 80.0
for _ in range(60):
    mid = (lo + hi) / 2
    (lo, hi) = (mid, hi) if sun_pos(mid)[0] > -0.267 else (lo, mid)
SUNSET = (lo + hi) / 2
print('sunset 17:%05.2f' % SUNSET, 'az', sun_pos(SUNSET)[1])

# ---------------------------------------------------------------- 경로 다듬기(Catmull–Rom) + 고도
P = np.array([(w[1], w[2]) for w in WPS])


def cr_path(P, n=60):
    out, wp_idx = [], []
    Q = np.vstack([P[0] * 2 - P[1], P, P[-1] * 2 - P[-2]])
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        # 구간 길이에 비례한 표본 수
        L = np.linalg.norm(p2 - p1); k = max(8, int(L / 40))
        wp_idx.append(len(out))
        for t in np.linspace(0, 1, k, endpoint=False):
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    wp_idx.append(len(out)); out.append(P[-1])
    return np.array(out), wp_idx


xz, wpi = cr_path(P)
seg = np.hypot(*np.diff(xz, axis=0).T)
s = np.concatenate([[0], np.cumsum(seg)])
LEN = s[-1]
ground = hat(xz[:, 0], xz[:, 1])
# 순항 고도: 앞뒤 1.2 km 안 지형 최고 + 여유(구간마다 다른 AGL), 부드럽게
agl_target = np.interp(s, [s[i] for i in wpi], [w[4] if w[3] == 'agl' else 0 for w in WPS])
win = 1200
ceil_ = np.array([ground[(s > si - win) & (s < si + win)].max() for si in s])
alt = np.maximum(ceil_ + 150, ground + np.maximum(agl_target, 200))
k = np.ones(31) / 31
alt_s = np.convolve(np.pad(alt, 15, mode='edge'), k, mode='valid')
alt_s = np.maximum(alt_s, ground + 150)
# 패드(기지·능선 헬기장): 착륙·이륙 구간은 패드 고도로 부드럽게 내려앉는다
pad_alt = np.copy(alt_s)
for wi, w in zip(wpi, WPS):
    if w[3] not in ('pad', 'tgo'):
        continue
    gp = float(hat(w[1], w[2]))
    d = np.abs(s - s[wi])
    R_ = 1800 if w[0] == '기지' else 1300
    blend = np.clip(1 - d / R_, 0, 1) ** 1.6       # 접근·출발 경사(능선 헬기장 = 장주 높이 약 500 ft)
    pad_alt = pad_alt * (1 - blend) + (gp + 2.5 + (d / R_) ** 1.3 * 300) * blend
alt_f = np.maximum(pad_alt, ground + 2.4)
clr = alt_f - ground
print('length km', round(LEN / 1000, 2), 'min AGL in cruise', round(float(clr[(s > 2500) & (s < LEN - 2500)].min()), 1))

# 속도 계획(kt): 구간마다(순찰 92 · 남사면 75 · 장주 70 · 귀환 115), 이착륙 근처는 느리게
KT = 0.514444
leg_kt = np.interp(s, [s[i] for i in wpi], [w[5] for w in WPS])
leg_kt = np.array([WPS[max(0, int(np.searchsorted(wpi, i, side='right')) - 1)][5] for i in range(len(s))], float)
spd = leg_kt * KT
for wi, w in zip(wpi, WPS):
    if w[3] not in ('pad', 'tgo'):
        continue
    d = np.abs(s - s[wi]); R_ = 1800 if w[0] == '기지' else 1100
    spd = np.minimum(spd, np.clip(4 + d / R_ * spd, 4, spd))
dt = seg / ((spd[:-1] + spd[1:]) / 2)
tt = np.concatenate([[0], np.cumsum(dt)]) / 60.0          # 분(움직이는 시간만)
# 능선 헬기장: 장주 접지(9초씩) 두 번 → 마지막 접지는 해 지기 3.5분 전 → 일몰 지나 이륙(머무는 시간은 계산)
# 머묾 = 착륙대 점을 하나 더 넣고(같은 자리·고도) 두 점 사이에만 시간이 흐르게 — 머무는 동안 헬기가 미끄러지지 않는다


def hold_at(idx, minutes, arrs, tt, wpi):
    arrs = [np.insert(v, idx + 1, v[idx], axis=0) for v in arrs]
    tt = np.insert(tt, idx + 1, tt[idx]); tt[idx + 1:] += minutes
    return arrs, tt, [w + 1 if w > idx else w for w in wpi]


ridge_k = [k for k, w in enumerate(WPS) if w[0] == '능선 헬기장']
arrs = [xz, alt_f, ground, s, spd]
for k in ridge_k[:-1]:
    arrs, tt, wpi = hold_at(wpi[k], 0.15, arrs, tt, wpi)
i_train = wpi[ridge_k[-1]]
T_LAND = SUNSET + 14.0
ret = tt[-1] - tt[i_train]                                  # 귀환에 걸리는 시간(움직임)
HOLD_TRAIN = float(np.clip((T_LAND - (SUNSET - 3.5)) - ret, 2.0, 9.0))
arrs, tt, wpi = hold_at(i_train, HOLD_TRAIN, arrs, tt, wpi)
xz, alt_f, ground, s, spd = arrs
T_FLY = tt[-1]
T_TAKEOFF = T_LAND - T_FLY
T_START = T_TAKEOFF - 4.5
T_STOP = T_LAND + 2.8
TGO = [float(T_TAKEOFF + tt[wpi[k]]) for k in ridge_k[:-1]]          # 접지 순간
print('flight min', round(T_FLY, 2), 'hold', round(HOLD_TRAIN, 2), 'start 17:%05.2f takeoff 17:%05.2f land %s' % (T_START, T_TAKEOFF, '18:%05.2f' % (T_LAND - 60)))
print('touch-and-go at', ['17:%05.2f' % t for t in TGO], 'final touch 17:%05.2f lift 17:%05.2f sunset 17:%05.2f' % (T_TAKEOFF + tt[i_train], T_TAKEOFF + tt[i_train + 1], SUNSET))
# 일몰 순간의 위치
t_abs = T_TAKEOFF + tt
i_sun = int(np.searchsorted(t_abs, SUNSET))
print('at sunset: s km', round(s[i_sun] / 1000, 2), 'near', min(range(len(WPS)), key=lambda j: abs(wpi[j] - i_sun)))
# 계기 비행: 일몰 직후 남쪽 골짜기 구간(구름 아래 아님 — 훈련으로 계기 시작/끝을 누른다)
T_INSTR_ON = SUNSET + 2.0
T_INSTR_OFF = T_LAND - 4.0

route = {
    'date': '2026-10-13', 'weekday': '화', 'tz': 'KST', 'base_ll': [round(LAT, 4), round(LON, 4)],
    'note': '경로·지명은 가상(실제 지형 위). 시각 = 17:00 기준 분.',
    'times': {'start': T_START, 'takeoff': T_TAKEOFF, 'train_touch': T_TAKEOFF + tt[i_train], 'train_lift': T_TAKEOFF + tt[i_train + 1], 'tgo': TGO,
              'sunset': SUNSET, 'instr_on': T_INSTR_ON, 'instr_off': T_INSTR_OFF, 'land': T_LAND, 'stop': T_STOP},
    'length_m': float(LEN),
    'waypoints': [{'name': w[0], 'x': float(w[1]), 'z': float(w[2]), 'kind': w[3], 'i': int(wi), 'elev': float(hat(w[1], w[2])), 'kt': w[5]} for w, wi in zip(WPS, wpi)],
    'peak': {'name': '큰봉', 'x': PEAK[1], 'z': PEAK[2], 'elev': PEAK[0]},
    'path': {'x': np.round(xz[:, 0], 1).tolist(), 'z': np.round(xz[:, 1], 1).tolist(), 'alt': np.round(alt_f, 1).tolist(),
             'ground': np.round(ground, 1).tolist(), 's': np.round(s, 1).tolist(), 't': np.round(T_TAKEOFF + tt, 4).tolist(), 'kt': np.round(spd / KT, 1).tolist()},
    'sun': [[round(m, 2), *map(lambda v: round(v, 3), sun_pos(m))] for m in np.arange(0, 75.01, 0.5)],
    'moon': [[round(m, 2), *map(lambda v: round(v, 3), moon_pos(m))] for m in np.arange(0, 75.01, 2.5)],
}
print('moon at sunset', moon_pos(SUNSET))
json.dump(route, open(os.path.join(a.dir, 'route.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('route.json', os.path.getsize(os.path.join(a.dir, 'route.json')) // 1024, 'KB', 'points', len(xz))

if a.preview:
    from PIL import Image, ImageDraw
    import math as m_
    hs = HGT[::2, ::2]
    gz, gx = np.gradient(hs, SP * 2, SP * 2)
    n = np.stack([-gx, np.ones_like(gx), -gz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    sv = np.array([m_.sin(m_.radians(240)) * m_.cos(m_.radians(20)), m_.sin(m_.radians(20)), -m_.cos(m_.radians(240)) * m_.cos(m_.radians(20))])
    col = np.asarray(Image.open(os.path.join(a.dir, 'terrain-c.webp')).resize((NW // 2, NH // 2)), np.float32) / 255
    pv = np.clip(col * (0.3 + 1.2 * np.clip(n @ sv, 0, 1))[..., None] * 1.8, 0, 1)
    im = Image.fromarray((pv * 255).astype(np.uint8)); dr = ImageDraw.Draw(im)
    to = lambda x, z: ((x + NW * SP / 2) / (SP * 2), (z + NH * SP / 2) / (SP * 2))
    pts = [to(x, z) for x, z in xz]
    dr.line(pts, fill=(80, 230, 210), width=3)
    if i_sun < len(xz):
        X, Z = to(*xz[i_sun]); dr.ellipse([X - 6, Z - 6, X + 6, Z + 6], outline=(255, 160, 40), width=3)
    for w in WPS:
        X, Z = to(w[1], w[2]); dr.ellipse([X - 4, Z - 4, X + 4, Z + 4], fill=(255, 255, 255))
    X, Z = to(PEAK[1], PEAK[2]); dr.polygon([(X, Z - 7), (X - 6, Z + 5), (X + 6, Z + 5)], fill=(255, 120, 120))
    # 카메라 방향(285°) 표시
    X, Z = to(*BASE); ang = m_.radians(285)
    dr.line([(X, Z), (X + m_.sin(ang) * 120, Z - m_.cos(ang) * 120)], fill=(255, 80, 80), width=2)
    im.save(os.path.join(a.preview, 'route_plan.jpg'), quality=90)
    # 고도 단면
    W2, H2 = 1400, 360
    pr = Image.new('RGB', (W2, H2), (16, 20, 26)); dp = ImageDraw.Draw(pr)
    mx = max(alt_f.max(), 1600)
    fx = lambda v: v / LEN * (W2 - 20) + 10; fy = lambda h: H2 - 10 - h / mx * (H2 - 20)
    dp.polygon([(fx(0), fy(0))] + [(fx(si), fy(g)) for si, g in zip(s, ground)] + [(fx(LEN), fy(0))], fill=(60, 80, 60))
    dp.line([(fx(si), fy(h)) for si, h in zip(s, alt_f)], fill=(80, 230, 210), width=2)
    pr.save(os.path.join(a.preview, 'route_profile.png'))
    print('preview written')
