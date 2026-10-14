# 기지 헬기장(가상 시설) + 능선 헬기장 — 직접 만든 형상·질감 → public/films/flight3d/base.glb
# 실제 헬기장 배치를 따른다: 콘크리트 에이프런(줄눈·타이어 자국), 착륙대 2곳(ICAO: 흰 테두리·노란 접지 원·흰 H), 유도선,
# 격납고(골강판 벽·둥근 지붕·큰 미닫이문), 운항동(2층 + 관제실), 투광등 기둥, 풍향기, 유조차, 울타리.
# 좌표: glTF(X 동, Y 위, Z 남), 원점 = 에이프런 가운데 바닥. 에이프런 긴 축 = 방위 25°(골짜기 방향).
# 이름 붙은 빈 노드 = 장면에서 빛 점을 붙일 자리: L_tlof_*(초록), L_fato_*(흰), L_flood_*(투광등), L_beacon, L_win_*(창 불빛 판)
# 사용: python -I tools/flight3d/build_base.py --out public/films/flight3d/base.glb [--preview <dir>]
import argparse, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from gltf_writer import GLB, tri_faces, split_normals, orient_outward, srgb2lin, pbr  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True)
ap.add_argument('--preview', default='')
a = ap.parse_args()

BEAR = math.radians(25.0)                  # 긴 축 방위(북 0 → 동 90)
AX = np.array([math.sin(BEAR), 0, -math.cos(BEAR)])   # 긴 축(+ = 북북동)
AY = np.array([0, 1.0, 0])
AZ = np.array([math.cos(BEAR), 0, math.sin(BEAR)])     # 가로 축(+ = 동남동, 카메라 쪽)
L_AP, W_AP = 150.0, 76.0                   # 에이프런 길이·폭


def P(u, v, h=0.0):
    """에이프런 좌표(u = 긴 축, v = 가로 축, h = 높이) → glTF."""
    return u * AX + v * AZ + h * AY


rng = np.random.default_rng(25)


class Part:
    def __init__(self, mat):
        self.mat = mat; self.V = []; self.T = []; self.UV = []

    def quad(self, a, b, c, d, uv=None):
        o = len(self.V)
        self.V += [a, b, c, d]
        self.UV += uv if uv else [(0, 0), (1, 0), (1, 1), (0, 1)]
        self.T += [(o, o + 1, o + 2), (o, o + 2, o + 3)]

    def box(self, u, v, h, du, dv, dh, rot=0.0, uvscale=None):
        """에이프런 좌표의 상자(가운데 u,v, 바닥 높이 h, 크기 du×dv×dh). 면마다 uv(미터 단위 반복이면 uvscale)."""
        c, s = math.cos(rot), math.sin(rot)
        def p(x, y, z):
            uu = u + x * c - y * s; vv = v + x * s + y * c
            return P(uu, vv, h + z)
        x0, x1, y0, y1, z0, z1 = -du / 2, du / 2, -dv / 2, dv / 2, 0, dh
        faces = [
            ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), du, dh),
            ((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1), du, dh),
            ((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1), dv, dh),
            ((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), dv, dh),
            ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), du, dv),
            ((x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0), du, dv),
        ]
        for q in faces:
            w, hh = q[4], q[5]
            uv = [(0, 0), (w / uvscale, 0), (w / uvscale, hh / uvscale), (0, hh / uvscale)] if uvscale else None
            self.quad(p(*q[0]), p(*q[1]), p(*q[2]), p(*q[3]), uv)

    def cyl(self, center, r, h, n=16, axis='y', cap=True):
        cx, cy, cz = center
        o = len(self.V)
        for k in range(n + 1):
            t = 2 * math.pi * k / n
            if axis == 'y':
                self.V += [np.array([cx + r * math.cos(t), cy, cz + r * math.sin(t)]), np.array([cx + r * math.cos(t), cy + h, cz + r * math.sin(t)])]
            self.UV += [(k / n, 0), (k / n, 1)]
        for k in range(n):
            i = o + 2 * k
            self.T += [(i, i + 2, i + 3), (i, i + 3, i + 1)]
        if cap:
            c0 = len(self.V); self.V.append(np.array([cx, cy + h, cz])); self.UV.append((0.5, 0.5))
            for k in range(n):
                self.T.append((c0, o + 2 * k + 3, o + 2 * k + 1))


PARTS = {}
def part(mat):
    if mat not in PARTS: PARTS[mat] = Part(mat)
    return PARTS[mat]


# ---------------------------------------------------------------- 에이프런 질감(콘크리트 + 표식) 2048×1024 = 150×75 m
TW, TH = 2048, 1024
pxm = TW / L_AP
img = np.full((TH, TW, 3), 0.0, np.float32)
base_c = np.array(srgb2lin((168, 166, 158)), np.float32)
noise = rng.random((TH // 8 + 2, TW // 8 + 2)).astype(np.float32)
noise = np.asarray(Image.fromarray((noise * 255).astype(np.uint8)).resize((TW, TH), Image.BICUBIC), np.float32) / 255
fine = rng.random((TH, TW)).astype(np.float32)
img[:] = base_c * (0.86 + 0.18 * noise[..., None] + 0.05 * (fine[..., None] - 0.5))
# 슬래브마다 조금씩 다른 밝기(타설 판 6 m)
SL = 6.0
for i in range(int(L_AP / SL) + 1):
    for j in range(int(W_AP / SL) + 1):
        x0, y0 = int(i * SL * pxm), int(j * SL * pxm)
        img[y0:y0 + int(SL * pxm), x0:x0 + int(SL * pxm)] *= 0.95 + 0.1 * rng.random()
pil = Image.fromarray((np.clip(img, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
dr = ImageDraw.Draw(pil)
# 줄눈(어두운 가는 선)
for i in range(int(L_AP / SL) + 1):
    x = int(i * SL * pxm); dr.line([(x, 0), (x, TH)], fill=(92, 90, 86), width=2)
for j in range(int(W_AP / SL) + 1):
    y = int(j * SL * pxm); dr.line([(0, y), (TW, y)], fill=(92, 90, 86), width=2)
def tp(u, v):
    """에이프런 좌표(u ±75, v ±38) → 질감 화소."""
    return ((u + L_AP / 2) * pxm, (v + W_AP / 2) * pxm)
PADS = [(-34.0, 6.0), (30.0, 6.0)]     # 착륙대 중심(u, v)
WHITE, YEL = (236, 234, 226), (232, 186, 40)
for k, (pu, pv) in enumerate(PADS):
    # 착륙대 면(조금 짙은 콘크리트) 24×24 m + 흰 테두리 0.3 m
    x0, y0 = tp(pu - 12, pv - 12); x1, y1 = tp(pu + 12, pv + 12)
    dr.rectangle([x0, y0, x1, y1], fill=(126, 125, 120))
    lw = int(0.3 * pxm)
    dr.rectangle([x0, y0, x1, y1], outline=WHITE, width=lw)
    # 노란 접지·위치 원(지름 0.5 D ≈ 9.8 m, 선폭 0.9 m)
    cx, cy = tp(pu, pv); R = 9.8 / 2 * pxm; w = 0.9 * pxm
    dr.ellipse([cx - R - w / 2, cy - R - w / 2, cx + R + w / 2, cy + R + w / 2], outline=YEL, width=int(w))
    # 흰 H(4 m × 3 m, 획 0.75 m) — 긴 축 방향으로 읽힘
    hu, hv, st = 2.0, 1.5, 0.75
    for (a0, b0, a1, b1) in [(-hu, -hv, hu, -hv + st), (-hu, hv - st, hu, hv), (-st / 2, -hv, st / 2, hv)]:
        X0, Y0 = tp(pu + a0, pv + b0); X1, Y1 = tp(pu + a1, pv + b1)
        dr.rectangle([X0, Y0, X1, Y1], fill=WHITE)
    # 착륙대 번호(작게, 바깥 아래쪽)
# 유도선(노란 실선): 격납고 앞 → 두 착륙대
for (pu, pv) in PADS:
    dr.line([tp(-58, -20), tp(pu, -20), tp(pu, pv - 12)], fill=YEL, width=int(0.15 * pxm))
dr.line([tp(-70, -20), tp(70, -20)], fill=YEL, width=int(0.15 * pxm))
# 에이프런 가장자리 흰 선
dr.rectangle([tp(-74.4, -37.4), tp(74.4, 37.4)], outline=(214, 212, 204), width=int(0.2 * pxm))
# 타이어 자국·기름 얼룩(옅게)
for _ in range(60):
    u = rng.uniform(-70, 70); v = rng.uniform(-30, 30); r = rng.uniform(0.3, 1.4) * pxm
    X, Y = tp(u, v); dr.ellipse([X - r, Y - r * 0.6, X + r, Y + r * 0.6], fill=(118, 114, 106))
pil = pil.filter(ImageFilter.GaussianBlur(0.6))
apron_tex = pil
# 거칠기: 콘크리트 0.85, 칠 0.6
rgh = np.full((TH // 2, TW // 2), 0.86, np.float32)
apron_orm = Image.fromarray(np.stack([np.full_like(rgh, 1.0), rgh, np.zeros_like(rgh)], -1).__mul__(255).astype(np.uint8))

# ---------------------------------------------------------------- 형상
# 에이프런 판(두께 0.4 m, 윗면 y = 0.12) — 지형보다 살짝 높게, 가장자리는 둔덕으로 묻힌다
ap_ = part('apron')
ap_.quad(P(-L_AP / 2, -W_AP / 2, 0.12), P(L_AP / 2, -W_AP / 2, 0.12), P(L_AP / 2, W_AP / 2, 0.12), P(-L_AP / 2, W_AP / 2, 0.12),
         [(0, 0), (1, 0), (1, 1), (0, 1)])
edge = part('concrete')
for (u0, v0, u1, v1) in [(-L_AP / 2, -W_AP / 2, L_AP / 2, -W_AP / 2), (L_AP / 2, -W_AP / 2, L_AP / 2, W_AP / 2), (L_AP / 2, W_AP / 2, -L_AP / 2, W_AP / 2), (-L_AP / 2, W_AP / 2, -L_AP / 2, -W_AP / 2)]:
    edge.quad(P(u0, v0, -0.6), P(u1, v1, -0.6), P(u1, v1, 0.12), P(u0, v0, 0.12))

# 격납고: 에이프런 남서 끝 앞(가로 42 m × 깊이 30 m × 벽 9 m + 둥근 지붕 2.4 m), 문은 에이프런(북북동)을 본다
HU, HV, HD, HWID, HH = -97.0, -6.0, 30.0, 44.0, 9.0
wall = part('wall')
roof = part('roof')
door = part('door')
dark = part('dark')
# 벽(문 면 제외) — 골강판 질감 반복(uv 미터 단위 0.2 m 주름)
wall.box(HU, HV, 0.12, HD, HWID, HH, uvscale=4.0)
# 둥근 지붕(긴 쪽 = 가로 44 m 를 가로지르는 아치, 길이 = 깊이 30 m)
NR = 16
for k in range(NR):
    t0, t1 = k / NR, (k + 1) / NR
    def rp(t, uu):
        ang = math.pi * (t - 0.5)
        vv = HV + math.sin(ang) * HWID / 2
        hh = 0.12 + HH + math.cos(ang) * 2.4
        return P(uu, vv, hh)
    roof.quad(rp(t0, HU - HD / 2), rp(t1, HU - HD / 2), rp(t1, HU + HD / 2), rp(t0, HU + HD / 2), [(0, t0 * 8), (0, t1 * 8), (6, t1 * 8), (6, t0 * 8)])
    # 박공(둥근 지붕 양끝 반원 막기)
    for uu in (HU - HD / 2, HU + HD / 2):
        roof.V += [rp(t0, uu), rp(t1, uu), P(uu, HV, 0.12 + HH)]
        roof.UV += [(0, 0), (1, 0), (0.5, 0.5)]
        o = len(roof.V) - 3
        roof.T.append((o, o + 1, o + 2) if uu > HU else (o, o + 2, o + 1))
# 문 면: 큰 미닫이문 판 6장(가운데 2장이 열려 안쪽 불빛), 문틀
front_u = HU + HD / 2 + 0.05
for k in range(6):
    v0 = HV - HWID / 2 + 2.0 + k * 6.66
    if k in (2, 3):
        continue
    door.quad(P(front_u, v0, 0.12), P(front_u, v0 + 6.6, 0.12), P(front_u, v0 + 6.6, 8.3), P(front_u, v0, 8.3), [(0, 0), (1.6, 0), (1.6, 2), (0, 2)])
door.quad(P(front_u + 0.02, HV - 6.6, 0.12), P(front_u + 0.02, HV + 6.6, 0.12), P(front_u + 0.02, HV + 6.6, 8.3), P(front_u + 0.02, HV - 6.6, 8.3), [(0, 0), (0.001, 0), (0.001, 0.001), (0, 0.001)])
part('hangar_in').quad(P(front_u - 0.3, HV - 6.6, 0.12), P(front_u - 0.3, HV + 6.6, 0.12), P(front_u - 0.3, HV + 6.6, 8.3), P(front_u - 0.3, HV - 6.6, 8.3))
# 문 위 띠(짙은 회색)·창 띠
dark.box(front_u - 0.2, HV, 8.3, 0.5, HWID, 0.7)
# 격납고 꾸밈 — 카메라 쪽 옆벽(v+)·문 면: 콘크리트 굽(0.9 m), 출입문 2·창 6(밤에 불), 처마 띠, 홈통, 문 레일
plinth = part('plinth')
win = part('window')
plinth.box(HU, HV, 0.0, HD + 0.16, HWID + 0.16, 1.0)
side_v = HV + HWID / 2 + 0.06
for k, uu in enumerate((HU - 8.5, HU + 6.5)):            # 출입문(1.1 × 2.3 m) + 작은 차양
    door.quad(P(uu - 0.55, side_v, 1.0), P(uu + 0.55, side_v, 1.0), P(uu + 0.55, side_v, 3.3), P(uu - 0.55, side_v, 3.3), [(0, 0), (0.3, 0), (0.3, 0.6), (0, 0.6)])
    dark.box(uu, side_v + 0.45, 3.45, 1.8, 0.9, 0.12)
for k in range(6):                                          # 창 띠(1.6 × 0.9 m) — 밤에 불빛
    uu = HU - 12.0 + k * 4.6
    if abs(uu - (HU - 8.5)) < 1.6 or abs(uu - (HU + 6.5)) < 1.6: continue
    win.quad(P(uu - 0.8, side_v + 0.01, 3.4), P(uu + 0.8, side_v + 0.01, 3.4), P(uu + 0.8, side_v + 0.01, 4.3), P(uu - 0.8, side_v + 0.01, 4.3))
dark.box(HU, HV + HWID / 2 + 0.1, HH + 0.02, HD + 0.3, 0.3, 0.25)       # 처마 띠(옆벽 위)
dark.box(HU, HV - HWID / 2 - 0.1, HH + 0.02, HD + 0.3, 0.3, 0.25)
for (uu, vv) in ((HU - HD / 2 + 0.3, HV + HWID / 2 + 0.12), (HU + HD / 2 - 0.3, HV + HWID / 2 + 0.12)):   # 홈통
    dark.box(uu, vv, 0.9, 0.16, 0.16, HH - 0.8)
dark.box(front_u + 0.1, HV, 8.6, 0.3, HWID, 0.18)                       # 미닫이문 위 레일

# 운항동: 에이프런 북북동 끝 옆(18×10×7 m) + 옥상 관제실(5×5×3 m 유리)
OU, OV = 88.0, -20.0
ops = part('ops_wall')
ops.box(OU, OV, 0.12, 10, 18, 7.0, uvscale=3.0)
part('glass').box(OU, OV - 3, 7.12, 5.2, 5.2, 2.8)
dark.box(OU, OV - 3, 9.92, 5.8, 5.8, 0.25)
# 창(유리 띠, 밤에 불 켜짐) — 1·2층
win = part('window')
for fl in (1.2, 4.3):
    for k in range(5):
        vv = OV - 7 + k * 3.4
        win.quad(P(OU - 5.06, vv - 1.0, fl), P(OU - 5.06, vv + 1.0, fl), P(OU - 5.06, vv + 1.0, fl + 1.5), P(OU - 5.06, vv - 1.0, fl + 1.5))
# 격납고 옆문·창
for k in range(6):
    vv = HV - HWID / 2 + 4 + k * 6.8
    win.quad(P(HU - HD / 2 - 0.06, vv + 1.2, 3.0), P(HU - HD / 2 - 0.06, vv - 1.2, 3.0), P(HU - HD / 2 - 0.06, vv - 1.2, 4.2), P(HU - HD / 2 - 0.06, vv + 1.2, 4.2))
# 투광등 기둥 4개(12 m)와 등기구
metal = part('metal')
FLOODS = [(-62, -34), (62, -34), (-62, 37), (62, 37)]
for (fu, fv) in FLOODS:
    c = P(fu, fv, 0.12)
    metal.cyl((c[0], 0.12, c[2]), 0.14, 12.0, 10)
    dark.box(fu, fv, 12.0, 1.2, 0.5, 0.45)
# 풍향기(6 m 기둥 + 주황·흰 자루 — 자루는 장면에서 바람에 맞춰 돌린다: 노드 windsock)
WS = (12.0, 34.0)
cws = P(*WS, 0.12)
metal.cyl((cws[0], 0.12, cws[2]), 0.07, 6.0, 8)
# 유조차(흰 운전석 + 은색 탱크) — 격납고 앞 오른쪽
TU, TV = -66.0, 24.0
paint = part('truck_paint')
paint.box(TU + 3.2, TV, 0.62, 1.8, 2.4, 2.2)                # 운전석
part('tank').box(TU - 1.0, TV, 1.05, 6.0, 2.3, 2.0)         # 탱크
dark.box(TU + 0.8, TV, 0.35, 8.6, 2.2, 0.4)                 # 차대
for (du, dv) in ((2.9, -1.05), (2.9, 1.05), (-2.6, -1.05), (-2.6, 1.05), (-1.3, -1.05), (-1.3, 1.05)):
    w0 = P(TU + du, TV + dv, 0.0)
    tire = part('tire')
    tire.cyl((w0[0], 0.12, w0[2]), 0.48, 0.36, 12)
part('glass').box(TU + 4.12, TV, 1.7, 0.05, 2.1, 0.9)
# 울타리(2.4 m) — 에이프런 둘레 20 m 바깥: 기둥(3 m 간격) + 철망(마름모 5 cm 그물, 반투명 판) + 위 가로대
post = part('metal')
mesh_ = part('chainlink')
rail = part('metal')
for (u0, v0, u1, v1) in [(-115, -48, 112, -48), (112, -48, 112, 50), (112, 50, -115, 50), (-115, 50, -115, -48)]:
    L_ = math.hypot(u1 - u0, v1 - v0); n = int(L_ / 3.0)
    for k in range(n):
        t = k / n; c = P(u0 + (u1 - u0) * t, v0 + (v1 - v0) * t, 0)
        post.cyl((c[0], 0.0, c[2]), 0.035, 2.4, 6, cap=False)
    a0, a1 = P(u0, v0, 0), P(u1, v1, 0)
    mesh_.quad(a0 + np.array([0, 0.05, 0]), a1 + np.array([0, 0.05, 0]), a1 + np.array([0, 2.3, 0]), a0 + np.array([0, 2.3, 0]), [(0, 0), (L_ / 0.4, 0), (L_ / 0.4, 2.25 / 0.4), (0, 2.25 / 0.4)])
    d = (a1 - a0) / L_; nrm = np.array([-d[2], 0, d[0]]) * 0.025
    for (dy0, dy1, off) in ((2.28, 2.33, nrm), (2.28, 2.33, -nrm)):
        rail.quad(a0 + off + np.array([0, dy0, 0]), a1 + off + np.array([0, dy0, 0]), a1 + off + np.array([0, dy1, 0]), a0 + off + np.array([0, dy1, 0]))

# 능선 헬기장(산 위 비상 착륙장 16×16 m 콘크리트 + 표식) — 따로 노드
RP_T = 512
rp_img = Image.new('RGB', (RP_T, RP_T), (150, 148, 140))
rd = ImageDraw.Draw(rp_img)
n2 = (rng.random((RP_T, RP_T)) * 30).astype(np.uint8)
rp_img = Image.fromarray(np.clip(np.asarray(rp_img, np.int16) - n2[..., None] // 2 + 8, 0, 255).astype(np.uint8)); rd = ImageDraw.Draw(rp_img)
s = RP_T / 16.0
rd.rectangle([0.25 * s, 0.25 * s, RP_T - 0.25 * s, RP_T - 0.25 * s], outline=WHITE, width=int(0.3 * s))
R = 4.0 * s; c = RP_T / 2
rd.ellipse([c - R, c - R, c + R, c + R], outline=YEL, width=int(0.7 * s))
for (a0, b0, a1, b1) in [(-1.5, -1.1, -0.95, 1.1), (0.95, -1.1, 1.5, 1.1), (-1.5, -0.27, 1.5, 0.27)]:
    rd.rectangle([c + a0 * s, c + b0 * s, c + a1 * s, c + b1 * s], fill=WHITE)
rp_img = rp_img.filter(ImageFilter.GaussianBlur(0.5))

# ---------------------------------------------------------------- 재질·쓰기
g = GLB()
t_ap = g.image(apron_tex, quality=88)
t_ap_orm = g.image(apron_orm, quality=90)
# 골강판(세로 주름) 질감
cw = np.zeros((64, 256, 3), np.float32)
x = np.arange(256)
prof = 0.5 + 0.5 * np.cos(x / 256 * 2 * np.pi * 20)
for k in range(3):
    cw[..., k] = (0.78 + 0.10 * prof)[None, :] * [0.62, 0.62, 0.60][k]
t_cw = g.image(Image.fromarray((np.clip(cw, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)), quality=90)
t_rp = g.image(rp_img, quality=88)
# 철망: 0.4 m 칸에 마름모 8개(철사 굵기 약 3 mm) — 멀리서는 밉맵이 옅은 회색 막으로 모은다
CLW = 128
cl = np.zeros((CLW, CLW, 4), np.uint8)
yy, xx = np.mgrid[0:CLW, 0:CLW] / CLW * 8
dd = np.minimum(np.abs(((xx + yy) % 1.0) - 0.5), np.abs(((xx - yy) % 1.0) - 0.5))
wire = np.clip((0.5 - dd) * 0 + (dd > 0.43) * 1.0, 0, 1)
cl[..., 0] = 168; cl[..., 1] = 170; cl[..., 2] = 172; cl[..., 3] = (wire * 255).astype(np.uint8)
t_cl = g.image(Image.fromarray(cl, 'RGBA'), mime='image/png')
MAT = {
    'apron': {'name': 'apron', 'pbrMetallicRoughness': {'baseColorTexture': {'index': t_ap}, 'metallicRoughnessTexture': {'index': t_ap_orm}, 'metallicFactor': 1.0, 'roughnessFactor': 1.0}},
    'concrete': pbr((150, 148, 141), 0.9),
    'wall': {'name': 'wall', 'pbrMetallicRoughness': {'baseColorTexture': {'index': t_cw}, 'metallicFactor': 0.35, 'roughnessFactor': 0.5}},
    'roof': pbr((88, 92, 96), 0.45, 0.5),
    'door': pbr((196, 198, 196), 0.5, 0.3),
    'hangar_in': pbr((40, 38, 34), 0.9, emissiveFactor=[1.0, 0.86, 0.62]),
    'dark': pbr((40, 42, 44), 0.6),
    'ops_wall': pbr((214, 210, 198), 0.75),
    'glass': pbr((22, 30, 38), 0.06, 0.4),
    'window': pbr((26, 32, 40), 0.1, 0.2, emissiveFactor=[1.0, 0.82, 0.55]),
    'metal': pbr((150, 152, 154), 0.45, 0.8),
    'truck_paint': pbr((226, 228, 226), 0.35),
    'tank': pbr((178, 182, 186), 0.3, 0.85),
    'tire': pbr((24, 24, 24), 0.9),
    'ridge': {'name': 'ridge', 'pbrMetallicRoughness': {'baseColorTexture': {'index': t_rp}, 'metallicFactor': 0.0, 'roughnessFactor': 0.88}},
    'chainlink': {'name': 'chainlink', 'alphaMode': 'BLEND', 'pbrMetallicRoughness': {'baseColorTexture': {'index': t_cl}, 'metallicFactor': 0.5, 'roughnessFactor': 0.55}},
    'plinth': pbr((112, 110, 104), 0.92),
}
for k, m in MAT.items():
    g.material(k, dict(m, name=k, doubleSided=True))   # 판 감기 방향과 무관하게 보이고, three 가 뒷면 법선을 뒤집어 빛도 맞다
prims = []
for mat, p in PARTS.items():
    V = np.array(p.V, float); T = np.array(p.T, np.int64)
    if not len(T): continue
    V2, N2, T2, src = split_normals(V, T, 35.0)
    UV = np.array(p.UV, float)[src]
    prims.append(g.prim(V2, N2, T2, g.mat_idx[mat], UV=UV))
base_mesh = g.mesh('base', prims)
# 능선 헬기장 판(16×16 m, 두께 0.5 m — 산 꼭대기에 놓는다)
rp = Part('ridge')
rp.quad(np.array([-8, 0.25, -8.0]), np.array([8, 0.25, -8.0]), np.array([8, 0.25, 8.0]), np.array([-8, 0.25, 8.0]), [(0, 0), (1, 0), (1, 1), (0, 1)])
for (x0, z0, x1, z1) in [(-8, -8, 8, -8), (8, -8, 8, 8), (8, 8, -8, 8), (-8, 8, -8, -8)]:
    rp.quad(np.array([x0, -1.5, z0]), np.array([x1, -1.5, z1]), np.array([x1, 0.25, z1]), np.array([x0, 0.25, z0]))
V = np.array(rp.V, float); T = np.array(rp.T, np.int64)
V2, N2, T2, src = split_normals(V, T, 35.0)
ridge_mesh = g.mesh('ridge_pad', [g.prim(V2, N2, T2, g.mat_idx['ridge'], UV=np.array(rp.UV, float)[src])])
kids = [g.node({'name': 'base', 'mesh': base_mesh}), g.node({'name': 'ridge_pad', 'mesh': ridge_mesh})]
# 빛 자리(빈 노드)
def empty(name, p, extra=None):
    n = {'name': name, 'translation': [float(p[0]), float(p[1]), float(p[2])]}
    if extra: n['extras'] = extra
    kids.append(g.node(n))
for k, (pu, pv) in enumerate(PADS):
    for j in range(16):   # 착륙대 가장자리 초록등(TLOF)
        t = j / 16 * 4
        side, f = int(t), t - int(t)
        uu, vv = [(-12 + 24 * f, -12), (12, -12 + 24 * f), (12 - 24 * f, 12), (-12, 12 - 24 * f)][side]
        empty(f'L_tlof_{k}_{j}', P(pu + uu, pv + vv, 0.35))
for j, (fu, fv) in enumerate(FLOODS):
    empty(f'L_flood_{j}', P(fu, fv, 12.0), {'aim': [float(x) for x in P(PADS[j % 2][0], PADS[j % 2][1], 0)]})
empty('L_beacon', P(OU, OV - 3, 10.3))
empty('L_hangar_door', P(front_u + 1.0, HV, 4.0))
empty('windsock', P(*WS, 6.0))
for k, (pu, pv) in enumerate(PADS):
    empty(f'pad_{k}', P(pu, pv, 0.12), {'heading_deg': 205.0})
root = g.node({'name': 'base_root', 'children': kids, 'extras': {'bearing_deg': 25.0, 'apron_m': [L_AP, W_AP], 'note': 'TERDIEN 가상 헬기장(실제 시설 아님)'}})
g.write(a.out, [root])
print('wrote', a.out, os.path.getsize(a.out) // 1024, 'KB')
if a.preview:
    apron_tex.resize((1024, 512)).save(os.path.join(a.preview, 'apron_tex.jpg'), quality=88)
