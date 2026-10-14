# Airbus H225(EC225LP) 형상 — 3면도(EC 225 Line Drawing, CC BY 3.0, Jetijones)와 실제 사진에서 잰 치수로 직접 만든 순수 numpy 형상.
# Blender(make_h225.py)와 일반 파이썬(겹쳐 보기 검수) 양쪽에서 같이 쓴다. 외부 모델·텍스처 없음.
#
# 좌표(미터): u = 앞(+) / 메인 로터 축 = 0, z = 땅에서 높이, x = 옆(좌현 +, 우현 −).
#   Blender: (x, −u, z) — 기수 −Y·위 +Z. glTF 로 내보내면 기수 +Z·위 +Y·좌현 +X.
# 기준 치수(Airbus·3면도): 메인 로터 지름 16.20 m(5엽, 위에서 보아 시계 방향), 꼬리 로터 3.15 m(4엽, 우현),
#   전장(로터 포함) 19.50 m, 높이 4.97 m, 동체 폭 약 2.35 m, 스폰슨 포함 폭 약 3.8 m, 수평 안정판 = 좌현 한쪽(약 2.4 m).
import math
import numpy as np

# ---------------------------------------------------------------- 보간
def pchip(xs, ys, x):
    """단조 3차(Fritsch–Carlson) 보간. xs 오름차순."""
    xs = np.asarray(xs, float); ys = np.asarray(ys, float); x = np.asarray(x, float)
    h = np.diff(xs); d = np.diff(ys) / h
    m = np.zeros_like(ys)
    m[1:-1] = np.where(d[:-1] * d[1:] > 0, 3 * (h[:-1] + h[1:]) / ((2 * h[1:] + h[:-1]) / np.where(d[:-1] == 0, 1, d[:-1]) + (h[1:] + 2 * h[:-1]) / np.where(d[1:] == 0, 1, d[1:])), 0)
    m[0], m[-1] = d[0], d[-1]
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    t = (x - xs[i]) / h[i]
    t2, t3 = t * t, t * t * t
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]


# ---------------------------------------------------------------- 동체 단면표
# u, zb(바닥), zr(지붕 모서리 높이), hw(최대 반폭), zw(최대 폭 높이), hb(바닥 반폭), rb(바닥 모서리), hr(지붕 반폭), rr(지붕 모서리),
# cw(덮개(엔진·기어박스) 반폭), ch(덮개 꼭대기)  — 덮개가 없으면 cw = 0
COLS = ['zb', 'zr', 'hw', 'zw', 'hb', 'rb', 'hr', 'rr', 'cw', 'ch']
BODY = [
    # 기수(둥근 레이돔) → 조종석
    (5.61, 1.385, 1.415, 0.02, 1.40, 0.012, 0.012, 0.012, 0.012, 0.0, 0.0),
    (5.575, 1.20, 1.57, 0.22, 1.385, 0.13, 0.11, 0.14, 0.12, 0.0, 0.0),
    (5.50, 1.13, 1.61, 0.34, 1.375, 0.21, 0.16, 0.22, 0.17, 0.0, 0.0),
    (5.40, 1.07, 1.65, 0.45, 1.365, 0.29, 0.21, 0.29, 0.22, 0.0, 0.0),
    (5.28, 1.00, 1.71, 0.56, 1.35, 0.38, 0.26, 0.36, 0.26, 0.0, 0.0),
    (5.11, 0.92, 1.79, 0.67, 1.33, 0.48, 0.30, 0.43, 0.30, 0.0, 0.0),
    (4.87, 0.82, 1.92, 0.78, 1.31, 0.61, 0.32, 0.51, 0.32, 0.0, 0.0),
    (4.67, 0.75, 2.08, 0.87, 1.31, 0.71, 0.33, 0.58, 0.34, 0.0, 0.0),
    (4.47, 0.69, 2.30, 0.93, 1.33, 0.80, 0.34, 0.64, 0.36, 0.0, 0.0),
    (4.28, 0.65, 2.52, 0.99, 1.36, 0.87, 0.34, 0.70, 0.38, 0.0, 0.0),
    (4.08, 0.61, 2.73, 1.04, 1.40, 0.93, 0.34, 0.76, 0.40, 0.0, 0.0),
    (3.88, 0.59, 2.89, 1.09, 1.45, 0.98, 0.34, 0.82, 0.40, 0.0, 0.0),
    (3.62, 0.58, 2.94, 1.13, 1.50, 1.03, 0.34, 0.86, 0.40, 0.0, 0.0),
    # 객실(덮개가 지붕 위에)
    (3.32, 0.58, 2.86, 1.15, 1.55, 1.05, 0.34, 0.90, 0.38, 0.42, 2.99),
    (3.10, 0.575, 2.79, 1.16, 1.58, 1.06, 0.34, 0.93, 0.37, 0.62, 3.04),
    (2.80, 0.57, 2.74, 1.17, 1.60, 1.07, 0.34, 0.95, 0.36, 0.69, 3.08),
    (2.00, 0.57, 2.72, 1.165, 1.60, 1.07, 0.34, 0.95, 0.35, 0.70, 3.10),
    (1.18, 0.57, 2.72, 1.14, 1.60, 1.05, 0.34, 0.94, 0.35, 0.70, 3.12),
    (1.08, 0.57, 2.72, 1.14, 1.60, 1.05, 0.34, 0.94, 0.35, 0.70, 3.45),
    (1.00, 0.57, 2.72, 1.135, 1.60, 1.05, 0.34, 0.94, 0.35, 0.70, 3.80),
    (0.90, 0.57, 2.72, 1.135, 1.60, 1.05, 0.34, 0.94, 0.35, 0.70, 3.90),
    (0.50, 0.57, 2.72, 1.13, 1.60, 1.04, 0.34, 0.94, 0.35, 0.70, 3.93),
    (-0.65, 0.57, 2.72, 1.11, 1.60, 1.02, 0.34, 0.93, 0.35, 0.70, 3.93),
    (-1.50, 0.57, 2.72, 1.06, 1.60, 0.98, 0.34, 0.90, 0.35, 0.69, 3.88),
    (-2.20, 0.58, 2.72, 0.95, 1.62, 0.88, 0.33, 0.82, 0.34, 0.66, 3.76),
    (-2.60, 0.59, 2.75, 0.87, 1.66, 0.80, 0.32, 0.76, 0.33, 0.62, 3.47),
    # 꼬리 원뿔 → 꼬리 붐(덮개가 붐 윗면으로 이어짐)
    (-3.00, 0.62, 2.83, 0.80, 1.75, 0.72, 0.31, 0.70, 0.32, 0.58, 3.13),
    (-3.50, 0.86, 2.96, 0.70, 1.95, 0.62, 0.30, 0.62, 0.30, 0.54, 3.08),
    (-4.00, 1.06, 3.03, 0.56, 2.10, 0.49, 0.28, 0.52, 0.28, 0.0, 0.0),
    (-4.40, 1.22, 3.05, 0.49, 2.22, 0.42, 0.26, 0.45, 0.26, 0.0, 0.0),
    (-5.00, 1.46, 3.02, 0.455, 2.32, 0.38, 0.25, 0.42, 0.25, 0.0, 0.0),
    (-5.60, 1.74, 2.98, 0.42, 2.40, 0.35, 0.24, 0.39, 0.24, 0.0, 0.0),
    (-6.50, 1.80, 2.94, 0.38, 2.40, 0.32, 0.22, 0.35, 0.22, 0.0, 0.0),
    (-7.50, 1.84, 2.89, 0.34, 2.39, 0.28, 0.20, 0.31, 0.20, 0.0, 0.0),
    (-8.32, 1.88, 2.85, 0.30, 2.38, 0.25, 0.18, 0.28, 0.18, 0.0, 0.0),
    (-8.80, 1.90, 2.82, 0.28, 2.37, 0.23, 0.17, 0.26, 0.17, 0.0, 0.0),
]
_BU = np.array([r[0] for r in BODY])[::-1]
_BV = np.array([r[1:] for r in BODY])[::-1]


def body_params(u):
    u = np.atleast_1d(np.asarray(u, float))
    out = {}
    for j, c in enumerate(COLS):
        out[c] = pchip(_BU, _BV[:, j], u)
    return out


def _cr_chain(P, n_per):
    """Catmull–Rom(centripetal 아님, 균일) — 양 끝은 대칭 거울점으로 접선이 x축 평행(가운데 이음)."""
    P = np.asarray(P, float)
    first = P[1] * np.array([-1, 1])           # 바닥 가운데 기준 거울
    last = P[-2] * np.array([-1, 1])           # 꼭대기 가운데 기준 거울
    Q = np.vstack([first, P, last])
    out = []
    for i in range(1, len(Q) - 2):
        p0, p1, p2, p3 = Q[i - 1], Q[i], Q[i + 1], Q[i + 2]
        t = np.linspace(0, 1, n_per, endpoint=False)[:, None]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-1][None])
    return np.vstack(out)


def half_section(p, M=40):
    """한 단면의 좌현 반쪽(x ≥ 0): 바닥 가운데 → 옆 → 지붕 → 덮개 → 꼭대기 가운데, M 점(호 길이 균등)."""
    zb, zr, hw, zw, hb, rb, hr, rr, cw, ch = (float(p[c]) for c in COLS)
    rb = min(rb, 0.45 * (zw - zb), 0.9 * hb)
    rr = min(rr, 0.45 * (zr - zw), 0.9 * hr)
    k = 0.29  # 모서리 45° 점 위치(원호 근사)
    P = [(0.0, zb), (max(hb - rb, 0.0) * 0.5, zb), (hb - rb, zb), (hb - rb * k, zb + rb * k), (hb, zb + rb),
         (hw, zw), (hr, zr - rr), (hr - rr * k, zr - rr * k), (hr - rr, zr)]
    crown = 0.04 * min(1.0, hr / 0.9)
    if cw > 0.05 and ch > zr + 0.04:
        cw = min(cw, hr - rr - 0.03)
        cf = min(0.10, 0.4 * (hr - rr - cw) + 0.02)
        cr = min(0.22, 0.45 * (ch - zr), 0.6 * cw)
        P += [(cw + cf, zr + 0.01), (cw, zr + cf), (cw, ch - cr), (cw - cr * k, ch - cr * k), (cw - cr, ch), (0.0, ch)]
    else:
        # 덮개 없음: 같은 개수의 점을 둥근 지붕 위에 고르게
        x0 = hr - rr
        for f in (0.82, 0.64, 0.46, 0.30, 0.15):
            P.append((x0 * f, zr + crown * (1 - f * f)))
        P.append((0.0, zr + crown))
    C = _cr_chain(P, 12)
    # 호 길이 균등 재표본
    seg = np.hypot(*np.diff(C, axis=0).T)
    s = np.concatenate([[0], np.cumsum(seg)])
    t = np.linspace(0, s[-1], M)
    return np.stack([np.interp(t, s, C[:, 0]), np.interp(t, s, C[:, 1])], 1)


def body_stations():
    """u 위치들(기수 끝 → 붐 끝). 기수·덮개 앞면처럼 빨리 변하는 곳은 촘촘히."""
    us = [5.61, 5.60, 5.59, 5.575, 5.555, 5.53, 5.50, 5.465, 5.425, 5.38, 5.33, 5.28]
    u = 5.28
    while u > -8.80 + 1e-6:
        step = 0.10
        if 0.85 < u < 1.25: step = 0.035          # 기어박스 덮개 앞면
        elif 3.0 < u < 3.5: step = 0.06           # 덮개 시작
        elif u < -4.5: step = 0.22                # 붐
        u = max(-8.80, u - step)
        us.append(round(u, 4))
    return np.array(us)


def body_mesh(M=40):
    """동체 한 덩어리: verts (N,3) [x,u,z], faces(사각), uv(N,2) — U = 길이 방향 0(기수)…1(붐 끝), V = 둘레 0(바닥, 우현 쪽으로)…1."""
    us = body_stations()
    P = body_params(us)
    rings = []
    for i, u in enumerate(us):
        hs = half_section({c: P[c][i] for c in COLS}, M)
        # 전체 고리: 바닥 가운데 → 우현(−x) → 꼭대기 → 좌현(+x) → 바닥 직전 (2M−2 점)
        right = hs * np.array([-1, 1])
        left = hs[::-1][1:-1]
        ring = np.vstack([right, left])
        rings.append(ring)
    R = len(rings[0])
    verts, uvs = [], []
    L = us[0] - us[-1]
    for i, u in enumerate(us):
        ring = rings[i]
        seg = np.hypot(*np.diff(np.vstack([ring, ring[:1]]), axis=0).T)
        s = np.concatenate([[0], np.cumsum(seg)])
        per = s[-1]
        for j in range(R + 1):             # 마지막 열은 V = 1 이음매(같은 위치)
            x, z = ring[j % R]
            verts.append((x, u, z))
            uvs.append(((us[0] - u) / L, s[j] / per))
    verts = np.array(verts); uvs = np.array(uvs)
    faces = []
    W = R + 1
    for i in range(len(us) - 1):
        for j in range(R):
            a, b = i * W + j, i * W + j + 1
            c, d = (i + 1) * W + j + 1, (i + 1) * W + j
            faces.append((a, d, c, b))
    # 붐 끝 막기(부채꼴)
    last = (len(us) - 1) * W
    cidx = len(verts)
    ring = rings[-1]
    verts = np.vstack([verts, [[0.0, us[-1], ring[:, 1].mean()]]])
    uvs = np.vstack([uvs, [[1.0, 0.5]]])
    for j in range(R):
        faces.append((last + j, last + j + 1, cidx))
    return verts, faces, uvs, us, rings


# ---------------------------------------------------------------- 공용 메시 도우미
class Mesh:
    """verts (N,3) [x,u,z] · faces(정수 튜플) · uv(선택) · 재질 이름."""
    def __init__(self, name, mat, verts=None, faces=None, uv=None, smooth=True):
        self.name, self.mat, self.smooth = name, mat, smooth
        self.v = np.zeros((0, 3)) if verts is None else np.asarray(verts, float)
        self.f = [] if faces is None else [tuple(int(i) for i in f) for f in faces]
        self.uv = None if uv is None else np.asarray(uv, float)

    def add(self, other):
        o = len(self.v)
        self.v = np.vstack([self.v, other.v])
        self.f += [tuple(i + o for i in f) for f in other.f]
        return self


def loft(rings, cap0=False, cap1=False, closed=True):
    """같은 점 개수의 고리들을 차례로 잇는다. rings: list of (K,3)."""
    K = len(rings[0])
    V = np.vstack(rings)
    F = []
    n = K if closed else K - 1
    for i in range(len(rings) - 1):
        for j in range(n):
            a, b = i * K + j, i * K + (j + 1) % K
            F.append((a, (i + 1) * K + j, (i + 1) * K + (j + 1) % K, b))
    if cap0:
        c = len(V); V = np.vstack([V, rings[0].mean(0)])
        F += [(c, (j + 1) % K, j) for j in range(K)]
    if cap1:
        c = len(V); V = np.vstack([V, rings[-1].mean(0)]); o = (len(rings) - 1) * K
        F += [(c, o + j, o + (j + 1) % K) for j in range(K)]
    return V, F


def revolve(profile, n=32, axis='z', center=(0, 0, 0), cap0=False, cap1=False):
    """(r, h) 윤곽을 축 둘레로 돌린다. axis = 'z'(위), 'x'(옆), 'u'(앞뒤)."""
    rings = []
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    for r, h in profile:
        c, s = r * np.cos(a), r * np.sin(a)
        if axis == 'z': ring = np.stack([c, s, np.full(n, h)], 1)
        elif axis == 'x': ring = np.stack([np.full(n, h), c, s], 1)
        else: ring = np.stack([c, np.full(n, h), s], 1)
        rings.append(ring + np.asarray(center, float))
    return loft(rings, cap0, cap1)


def superellipse_ring(cx, cu, cz, ax, az, n=24, p=2.6, plane='xz', rot=0.0):
    """단면 고리. plane='xz'(앞뒤로 이어지는 몸통), 'uz'(옆으로), 'xu'(위아래로)."""
    t = np.linspace(0, 2 * np.pi, n, endpoint=False) + rot
    c, s = np.cos(t), np.sin(t)
    a = ax * np.sign(c) * np.abs(c) ** (2 / p)
    b = az * np.sign(s) * np.abs(s) ** (2 / p)
    if plane == 'xz': return np.stack([cx + a, np.full(n, cu), cz + b], 1)
    if plane == 'uz': return np.stack([np.full(n, cx), cu + a, cz + b], 1)
    return np.stack([cx + a, cu + b, np.full(n, cz)], 1)


def airfoil(n=28, t=0.12):
    """대칭 NACA 00xx 윤곽(시위 0…1, 앞전 0). 반환 (n,2) [s, y] — 위면 뒤→앞 → 아래면 앞→뒤."""
    beta = np.linspace(0, np.pi, n // 2 + 1)
    s = (1 - np.cos(beta)) / 2
    y = 5 * t * (0.2969 * np.sqrt(s) - 0.1260 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1036 * s ** 4)
    up = np.stack([s[::-1], y[::-1]], 1)
    lo = np.stack([s[1:-1], -y[1:-1]], 1)
    return np.vstack([up, lo])


def tube(path, r, n=10):
    """경로(점 목록)를 따라가는 관."""
    path = np.asarray(path, float)
    rings = []
    for i in range(len(path)):
        tng = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
        tng /= np.linalg.norm(tng) + 1e-9
        ref = np.array([0, 0, 1.0]) if abs(tng[2]) < 0.9 else np.array([1.0, 0, 0])
        a1 = np.cross(tng, ref); a1 /= np.linalg.norm(a1); a2 = np.cross(tng, a1)
        ang = np.linspace(0, 2 * np.pi, n, endpoint=False)
        rr = r[i] if np.ndim(r) else r
        rings.append(path[i] + rr * (np.cos(ang)[:, None] * a1 + np.sin(ang)[:, None] * a2))
    return loft(rings, True, True)


def box(c, size, bevel=0.0):
    """축 정렬 상자 [x,u,z] 중심·크기."""
    cx, cu, cz = c; sx, su, sz = (s / 2 for s in size)
    V = np.array([[cx + dx * sx, cu + du * su, cz + dz * sz] for dz in (-1, 1) for du in (-1, 1) for dx in (-1, 1)])
    F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return V, F


def mirror_x(m, name=None):
    v = m.v * np.array([-1, 1, 1])
    f = [tuple(reversed(face)) for face in m.f]
    return Mesh(name or m.name, m.mat, v, f, smooth=m.smooth)


def rot_about(v, axis_pt, axis, ang):
    """점들을 축(axis_pt 를 지나는 단위 axis) 둘레로 ang 만큼 돌린다(오른손)."""
    k = np.asarray(axis, float); k /= np.linalg.norm(k)
    p = np.asarray(v, float) - axis_pt
    c, s = np.cos(ang), np.sin(ang)
    return axis_pt + p * c + np.cross(k, p) * s + np.outer(p @ k, k) * (1 - c)


# ---------------------------------------------------------------- 부품
NAC_X, NAC_Z, NAC_R = 0.365, 3.29, 0.325


def nacelles():
    """엔진 흡입구 두 개(덮개 앞쪽 위, 좌우 나란히) — 사진(D-HTPN 정면): 둥근 포드 앞면에 회색 그물망, 옆 위쪽에 격자 흡기창."""
    out = []
    for side in (1, -1):
        cx = NAC_X * side
        rings = []
        # 앞 입술(둥근 테) → 포드 몸통 → 덮개 속으로
        lip = [(3.235, 0.205), (3.248, 0.235), (3.252, 0.265), (3.244, 0.293), (3.222, 0.312), (3.19, 0.322)]
        prof = [(u, r, r) for u, r in lip] + [(3.05, NAC_R, NAC_R + 0.005), (2.70, NAC_R, NAC_R + 0.01), (2.20, NAC_R - 0.01, NAC_R),
                                            (1.60, NAC_R - 0.035, NAC_R - 0.02), (1.08, NAC_R - 0.05, NAC_R - 0.04)]
        for u, rx, rz in prof:
            rings.append(superellipse_ring(cx, u, NAC_Z, rx, rz, 32, 2.0))
        V, F = loft(rings, cap0=False, cap1=True)
        out.append(Mesh('nacelle', 'paint', V, F))
        # 입구 안쪽: 깔때기 → 회색 그물망 원판
        V2, F2 = revolve([(0.205, 3.235), (0.19, 3.18), (0.175, 3.12), (0.0, 3.12)], 32, axis='u', center=(cx, 0, NAC_Z))
        out.append(Mesh('intake_screen', 'intake', V2, F2))
        # 옆 위쪽 격자 흡기창(포드 표면을 따라 붙인 얇은 판) — 3면도 u 2.47~3.03, 바깥 위쪽
        rows = []
        for u in np.linspace(3.02, 2.48, 8):
            a = np.linspace(np.radians(18), np.radians(78), 7)        # 바깥쪽 위(0 = 바깥 수평, 90 = 꼭대기)
            x = cx + side * np.cos(a) * (NAC_R + 0.006)
            z = NAC_Z + np.sin(a) * (NAC_R + 0.011)
            rows.append(np.stack([x, np.full(7, u), z], 1))
        V3 = np.vstack(rows); F3 = []
        for i in range(7):
            for j in range(6):
                q = (i * 7 + j, i * 7 + j + 1, (i + 1) * 7 + j + 1, (i + 1) * 7 + j)
                F3.append(q if side > 0 else q[::-1])
        out.append(Mesh('intake_grille', 'grille', V3, F3))
    # 두 포드 아래 가운데 냉각 흡기 상자(사진: 포드 밑 사각 그물)
    V, F = box((0.0, 3.13, 3.03), (0.34, 0.10, 0.16))
    out.append(Mesh('cooler_box', 'paint', V, F, smooth=False))
    V, F = box((0.0, 3.183, 3.03), (0.26, 0.012, 0.10))
    out.append(Mesh('cooler_grille', 'intake', V, F, smooth=False))
    return out


def exhausts():
    """배기구 두 개(옆으로·조금 뒤로). 바깥 테 + 어두운 안쪽."""
    out = []
    for side in (1, -1):
        c = np.array([0.70 * side, 0.16, 3.24])
        d = np.array([side * 0.84, -0.54, 0.0]); d /= np.linalg.norm(d)        # 바깥·뒤
        # 관 단면을 d 방향으로 낸다
        ref = np.array([0, 0, 1.0]); a1 = np.cross(d, ref); a1 /= np.linalg.norm(a1); a2 = np.cross(d, a1)
        ang = np.linspace(0, 2 * np.pi, 32, endpoint=False)
        def ring(r1, r2, off):
            return c + d * off + (np.cos(ang)[:, None] * a1 * r1 + np.sin(ang)[:, None] * a2 * r2)
        rings = [ring(0.30, 0.25, -0.25), ring(0.31, 0.26, 0.02), ring(0.305, 0.255, 0.10), ring(0.27, 0.22, 0.115), ring(0.255, 0.205, 0.08)]
        V, F = loft(rings)
        out.append(Mesh('exhaust', 'exhaust', V, F))
        V2, F2 = loft([ring(0.255, 0.205, 0.08), ring(0.0, 0.0, -0.10)])
        out.append(Mesh('exhaust_in', 'dark', V2, F2))
    return out


def sponsons():
    """스폰슨(주 바퀴가 들어가는 옆 주머니) + 위쪽 접이 덮개."""
    out = []
    us = np.array([-0.93, -0.96, -1.02, -1.12, -1.26, -1.45, -1.8, -2.4, -3.0, -3.25, -3.35])
    sc = np.array([0.08, 0.35, 0.58, 0.76, 0.89, 0.96, 1.0, 1.0, 0.98, 0.95, 0.93])
    for side in (1, -1):
        rings = []
        for u, k in zip(us, sc):
            # 좌현 기준 단면 점(x, z): 안쪽 위 → 바깥 위 → 바깥 옆 → 바닥 → 안쪽 아래
            xi = 0.98
            pts = np.array([(xi, 1.50), (1.30, 1.36), (1.62, 1.24), (1.80, 1.17), (1.875, 1.02), (1.86, 0.82), (1.78, 0.68), (1.55, 0.625), (1.20, 0.62), (xi, 0.62)])
            ctr = np.array([1.42, 0.98])
            pts = ctr + (pts - ctr) * np.array([k, 0.55 + 0.45 * k])
            ring = np.stack([pts[:, 0] * side, np.full(len(pts), u), pts[:, 1]], 1)
            rings.append(ring)
        V, F = loft(rings, cap0=True, cap1=True, closed=True)
        if side < 0: F = [tuple(reversed(f)) for f in F]
        out.append(Mesh('sponson', 'paint', V, F))
        # 위쪽 덮개(옆에서 보면 지느러미처럼 솟은 부분)
        rings = []
        for u, h, w in [(-1.80, 0.0, 0.10), (-1.90, 0.30, 0.16), (-2.02, 0.55, 0.20), (-2.18, 0.66, 0.22), (-2.40, 0.62, 0.22), (-2.56, 0.40, 0.18), (-2.66, 0.08, 0.10)]:
            pts = np.array([(1.00, 1.30), (1.00 + w, 1.30), (1.00 + w, 1.30 + h * 0.75), (1.00 + w * 0.6, 1.30 + h), (1.00, 1.30 + h)])
            rings.append(np.stack([pts[:, 0] * side, np.full(5, u), pts[:, 1]], 1))
        V, F = loft(rings, cap0=True, cap1=True)
        if side < 0: F = [tuple(reversed(f)) for f in F]
        out.append(Mesh('sponson_fairing', 'paint', V, F))
    return out


def tail():
    out = []
    # 꼬리 핀(파일런): 수평 단면(에어포일)을 높이마다 — (z, 앞전 u, 뒷전 u, 두께)
    secs = [(1.88, -8.68, -9.40, 0.40), (2.40, -8.62, -9.80, 0.40), (2.84, -8.36, -10.15, 0.38), (3.02, -8.84, -10.30, 0.35),
            (3.40, -9.34, -10.62, 0.32), (3.72, -9.76, -10.88, 0.31)]
    af = airfoil(30, 0.24)
    rings = []
    for z, le, te, t in secs:
        c = le - te
        u = le - af[:, 0] * c
        x = af[:, 1] / 0.24 * (t / 2) / 0.6 * 1.0
        rings.append(np.stack([x, u, np.full(len(af), z)], 1))
    V, F = loft(rings, cap0=True, cap1=True)
    out.append(Mesh('fin', 'paint', V, F))
    # 꼬리 기어박스 덮개
    rings = []
    for k in np.linspace(0, 1, 15):
        ang = (k - 0.5) * np.pi
        u = -10.24 + 0.66 * np.sin(ang)
        rr = np.cos(ang) ** 0.75
        rings.append(superellipse_ring(0.0, u, 3.64 + 0.06 * np.sin(ang), 0.30 * rr + 0.004, 0.33 * rr + 0.004, 24, 2.3))
    V, F = loft(rings, True, True)
    out.append(Mesh('tail_gearbox', 'paint', V, F))
    # 수평 안정판(좌현 한쪽) — 뿌리 x 0.25, 끝 2.75, 높이 3.39. 앞전 틈새 날개(슬랫)
    af = airfoil(26, 0.12)
    rings = []
    for x, le, te in [(0.20, -9.44, -10.62), (0.40, -9.445, -10.60), (2.60, -9.515, -10.35), (2.75, -9.52, -10.33)]:
        c = le - te
        rings.append(np.stack([np.full(len(af), x), le - af[:, 0] * c, 3.39 + af[:, 1] * c], 1))
    V, F = loft(rings, True, True)
    out.append(Mesh('stabilizer', 'paint', V, F))
    af2 = airfoil(18, 0.16)
    rings = []
    for x in (0.42, 2.62):
        c = 0.17
        rings.append(np.stack([np.full(len(af2), x), -9.27 - af2[:, 0] * c, 3.405 + af2[:, 1] * c - 0.01], 1))
    V, F = loft(rings, True, True)
    out.append(Mesh('stab_slat', 'paint', V, F))
    # 배 지느러미 + 꼬리 받침(스키드)
    outline = np.array([(-7.62, 1.86), (-8.05, 1.66), (-8.45, 1.38), (-8.70, 1.26), (-9.70, 1.50), (-9.30, 1.92), (-8.4, 1.92)])
    rings = []
    for dx in (-0.055, -0.02, 0.02, 0.055):
        th = 1 - (abs(dx) / 0.055) ** 2 * 0.0
        rings.append(np.stack([np.full(len(outline), dx), outline[:, 0], outline[:, 1]], 1))
    V, F = loft(rings, True, True, closed=True)
    out.append(Mesh('ventral', 'paint', V, F))
    path = [(0.0, -9.28, 1.90), (0.0, -9.55, 1.72), (0.0, -9.85, 1.52), (0.0, -10.10, 1.38), (0.0, -10.25, 1.35), (0.0, -10.32, 1.38)]
    V, F = tube(path, 0.035, 10)
    out.append(Mesh('tail_skid', 'metal', V, F))
    return out


def tail_rotor():
    """꼬리 로터(우현, 지름 3.15 m, 4엽). 원점 = 허브 중심, 축 = x."""
    hub = np.array([-0.52, -10.11, 3.80])
    parts = []
    V, F = revolve([(0.0, 0.10), (0.10, 0.10), (0.13, 0.02), (0.13, -0.08), (0.09, -0.16), (0.0, -0.17)], 20, axis='x', center=(0, 0, 0))
    V = V * np.array([-1, 1, 1])          # 바깥쪽(−x)으로 볼록
    parts.append(Mesh('tr_hub', 'metal', V + hub, F))
    af = airfoil(20, 0.10)
    for k in range(4):
        a = k * np.pi / 2 + np.pi / 4
        rings = []
        for r, c in [(0.12, 0.16), (0.30, 0.25), (1.50, 0.25), (1.575, 0.24)]:
            s = af[:, 0] * c - c * 0.3
            y = af[:, 1] * c
            # 날개 평면 = u-z 평면(x = 날개 두께 방향). 반지름 방향 = (cos a, sin a) in (u, z)
            ru, rz = np.cos(a), np.sin(a)
            tu, tz = -np.sin(a), np.cos(a)        # 회전 방향(앞전)
            pts = np.stack([y * 0.6 - 0.05, r * ru - s * tu, r * rz - s * tz], 1)
            rings.append(pts)
        V, F = loft(rings, True, True)
        parts.append(Mesh('tr_blade', 'blade_tr', V + hub, F))
    return parts, hub


def main_rotor(droop=0.12):
    """메인 로터 헤드 + 5엽(위에서 보아 시계 방향 회전). 원점 = 허브 중심(0, 0, 4.57), 축 = z."""
    hub = np.array([0.0, 0.0, 4.57])
    parts = []
    # 허브 중심판(별 모양 5팔) — 납작한 원판 + 팔
    V, F = revolve([(0.0, 0.07), (0.30, 0.07), (0.36, 0.0), (0.30, -0.07), (0.0, -0.07)], 30, 'z')
    parts.append(Mesh('mr_hubplate', 'metal', V + hub, F))
    af = airfoil(24, 0.10)
    for k in range(5):
        a = -k * 2 * np.pi / 5            # 날개 방향
        ra = np.array([np.cos(a), np.sin(a), 0])     # 반지름 방향 (x, u)
        ta = np.array([np.sin(a), -np.cos(a), 0])    # 시계 방향 회전에서 앞전 쪽(위에서 보아)
        # 슬리브(뿌리 덮개) r 0.30 → 1.15
        rings = []
        for r, w, h in [(0.28, 0.20, 0.11), (0.55, 0.22, 0.12), (0.85, 0.20, 0.10), (1.12, 0.16, 0.08), (1.20, 0.16, 0.07)]:
            ring = superellipse_ring(0, 0, 0, w / 2, h / 2, 16, 3.0, 'xz')
            pts = ring[:, 0:1] * ta + r * ra + np.outer(ring[:, 2], [0, 0, 1])
            rings.append(pts)
        V, F = loft(rings, True, True)
        parts.append(Mesh('mr_sleeve', 'metal', V + hub, F))
        # 피치 링크 끈(아래 경사판에서 슬리브 뿔로)
        horn = 0.62 * ra + 0.17 * ta + np.array([0, 0, -0.02])
        foot = 0.42 * ra + 0.17 * ta + np.array([0, 0, -0.40])
        V, F = tube([foot, horn], 0.022, 8)
        parts.append(Mesh('mr_pitchlink', 'metal', V + hub, F))
        # 날개: 뿌리 1.15 → 끝 8.10, 시위 0.60, 끝은 뒤로 젖힌 포물선 + 아래로
        rings = []
        rs = [1.15, 1.35, 1.60, 2.5, 4.0, 5.5, 7.0, 7.45, 7.70, 7.90, 8.02, 8.10]
        for r in rs:
            c = float(np.interp(r, [1.15, 1.35, 1.6, 7.45, 7.7, 7.9, 8.02, 8.10], [0.30, 0.42, 0.60, 0.60, 0.55, 0.47, 0.38, 0.30]))
            sweep = float(np.interp(r, [7.45, 7.7, 7.9, 8.02, 8.10], [0.0, 0.04, 0.12, 0.19, 0.26]))   # 앞전이 뒤로
            th = float(np.interp(r, [1.15, 1.6, 8.1], [0.16, 0.115, 0.085]))
            tw = np.radians(float(np.interp(r, [1.15, 8.1], [4.0, -4.0])))
            dz = -droop * ((r - 1.15) / 6.95) ** 2 - float(np.interp(r, [7.6, 8.1], [0.0, 0.035]))
            s = (af[:, 0] - 0.25) * c + sweep           # 1/4 시위 기준, 뒤로 +
            y = af[:, 1] / 0.10 * th * c
            sc, sz = s * np.cos(tw) - y * np.sin(tw), s * np.sin(tw) + y * np.cos(tw)
            pts = r * ra - np.outer(sc, ta) + np.outer(sz + dz, [0, 0, 1])
            rings.append(pts)
        V, F = loft(rings, True, True)
        parts.append(Mesh('mr_blade', 'blade', V + hub, F))
    # 위 공진기 덮개(돔) + 기둥
    V, F = revolve([(0.0, 0.50), (0.22, 0.48), (0.42, 0.42), (0.56, 0.32), (0.61, 0.215), (0.60, 0.19), (0.12, 0.19), (0.12, 0.07)], 40, 'z')
    parts.append(Mesh('mr_dome', 'paint', V + hub, F))
    # 경사판(회전부) + 마스트 노출부
    V, F = revolve([(0.0, -0.36), (0.40, -0.36), (0.43, -0.40), (0.40, -0.45), (0.0, -0.45)], 30, 'z')
    parts.append(Mesh('mr_swash', 'metal', V + hub, F))
    return parts, hub


def mast():
    V, F = revolve([(0.17, 3.86), (0.17, 4.10), (0.14, 4.15), (0.14, 4.52)], 24, 'z', cap1=True)
    return [Mesh('mast', 'metal', V, F)]


def gear():
    out = []
    # 앞바퀴 두 개(쌍) + 지주
    for side in (1, -1):
        V, F = revolve([(0.10, -0.075), (0.17, -0.078), (0.205, -0.06), (0.212, 0.0), (0.205, 0.06), (0.17, 0.078), (0.10, 0.075)], 28, 'x', center=(0, 0, 0))
        out.append(Mesh('tire', 'tire', V + np.array([0.135 * side, 3.71, 0.215]), F))
        V, F = revolve([(0.0, -0.07), (0.10, -0.07), (0.10, 0.07), (0.0, 0.07)], 16, 'x')
        out.append(Mesh('wheelhub', 'metal', V + np.array([0.135 * side, 3.71, 0.215]), F))
    V, F = tube([(0, 3.73, 0.62), (0, 3.72, 0.40), (0, 3.71, 0.24)], 0.055, 12)
    out.append(Mesh('nose_strut', 'metal', V, F))
    V, F = tube([(-0.21, 3.71, 0.215), (0.21, 3.71, 0.215)], 0.035, 8)
    out.append(Mesh('nose_axle', 'metal', V, F))
    # 주 바퀴(스폰슨 아래, 끌림 팔)
    for side in (1, -1):
        c = np.array([1.74 * side, -1.79, 0.36])
        V, F = revolve([(0.17, -0.13), (0.29, -0.135), (0.345, -0.10), (0.36, 0.0), (0.345, 0.10), (0.29, 0.135), (0.17, 0.13)], 32, 'x')
        out.append(Mesh('tire', 'tire', V + c, F))
        V, F = revolve([(0.0, -0.12), (0.17, -0.12), (0.17, 0.12), (0.0, 0.12)], 20, 'x')
        out.append(Mesh('wheelhub', 'metal', V + c, F))
        arm = [(1.56 * side, -1.20, 0.70), (1.60 * side, -1.50, 0.52), (1.64 * side, -1.79, 0.36)]
        V, F = tube(arm, 0.07, 12)
        out.append(Mesh('main_arm', 'metal', V, F))
        V, F = tube([(1.52 * side, -1.55, 0.98), (1.60 * side, -1.62, 0.50)], 0.05, 10)
        out.append(Mesh('main_shock', 'metal', V, F))
    return out


def details():
    out = []
    # 피토관 두 개(조종석 지붕 앞에서 앞·위로)
    for side in (1, -1):
        V, F = tube([(0.30 * side, 3.84, 2.90), (0.30 * side, 4.20, 3.07), (0.30 * side, 4.48, 3.20)], [0.03, 0.022, 0.012], 8)
        out.append(Mesh('pitot', 'metal', V, F))
    # 기수 아래 안테나
    V, F = tube([(0.0, 4.57, 0.62), (0.0, 4.98, 0.47)], [0.02, 0.01], 6)
    out.append(Mesh('nose_ant', 'metal', V, F))
    # 붐 위 블레이드 안테나, 옆 고리 안테나
    for u in (-6.95, -7.32):
        V, F = box((0, u, 2.94), (0.03, 0.22, 0.12))
        out.append(Mesh('ant', 'dark', V, F, smooth=False))
    V, F = tube([(0.33, -7.25, 2.40), (0.39, -7.25, 2.40), (0.39, -7.62, 2.40), (0.33, -7.62, 2.40)], 0.015, 6)
    out.append(Mesh('ant_loop', 'metal', V, F))
    # 미닫이문 레일(위)·발판(아래), 좌우
    for side in (1, -1):
        V, F = box((1.04 * side, 0.08, 2.47), (0.04, 1.78, 0.04))
        out.append(Mesh('door_rail', 'metal', V, F, smooth=False))
        V, F = box((1.12 * side, 0.15, 0.80), (0.10, 1.30, 0.05))
        out.append(Mesh('step', 'metal', V, F, smooth=False))
    # 와이퍼
    for side in (1, -1):
        V, F = tube([(0.36 * side, 4.62, 2.10), (0.48 * side, 4.25, 2.55)], 0.012, 6)
        out.append(Mesh('wiper', 'dark', V, F))
    return out


LIGHTS = {
    # 이름: (x, u, z, 색) — three.js 에서 빛 점(스프라이트)으로
    'beacon_top': (0.0, -3.62, 3.13, 'red'),
    'beacon_bottom': (0.0, -0.45, 0.555, 'red'),
    'nav_port': (1.88, -1.25, 1.02, 'red'),
    'nav_stbd': (-1.88, -1.25, 1.02, 'green'),
    'tail_white': (0.0, -10.93, 3.55, 'white'),
    'strobe_stab': (2.76, -9.9, 3.39, 'white'),
    'landing': (0.0, 4.35, 0.62, 'landing'),
}


def all_parts():
    """(이름, verts, faces) — 겹쳐 보기 검수용(회전체 포함)."""
    ms = nacelles() + exhausts() + sponsons() + tail() + gear() + details() + mast()
    tr, _ = tail_rotor(); mr, _ = main_rotor()
    ms += tr + mr
    return [(m.name, m.v, m.f) for m in ms]


# ---------------------------------------------------------------- 검수용: 단면 정보
def body_side_profile(us=None):
    """옆에서 본 위·아래 선(덮개 포함)과 위에서 본 반폭 — 3면도 겹쳐 보기용."""
    if us is None:
        us = np.linspace(-8.8, 5.61, 300)
    P = body_params(us)
    top = np.maximum(P['zr'] + 0.0, np.where(P['cw'] > 0.05, P['ch'], P['zr']))
    return us, P['zb'], top, P['hw']
