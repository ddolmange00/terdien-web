# H225 형상(h225_shape.py) → 동체 질감(도장·창·패널 선·법선) + glTF 2.0 바이너리(.glb).
# 창 위치 = 3면도(EC 225 Line Drawing)의 검게 칠한 창을 옆·앞·위 세 방향으로 동체에 투영(3면도 그대로).
# 사용: python -I tools/flight3d/build_h225.py --ref <3면도 4200px png 폴더> --out public/films/flight3d/h225.glb [--tex 2048]
# 출처·라이선스: public/films/flight3d/LICENSES.md (직접 제작 · 3면도는 치수 참고만)
import argparse, io, json, math, os, struct, sys
import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import h225_shape as H  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--ref', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--tex', type=int, default=2048)
ap.add_argument('--preview', default='')
a = ap.parse_args()

# ------------------------------------------------------------------ 3면도 창 마스크
def filled_mask(png):
    from scipy import ndimage as ndi
    g = np.asarray(Image.open(png).convert('L'))
    ink = g < 128
    f = ndi.binary_opening(ink, structure=np.ones((9, 9)))
    f = ndi.binary_dilation(f, structure=np.ones((3, 3)))
    return f.astype(np.float32)

REFPNG = os.path.join(a.ref, 'ec225_4200.png')
WIN = filled_mask(REFPNG)
WIN = np.asarray(Image.fromarray((WIN * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255


def sample(img, X, Y):
    h, w = img.shape
    xi = np.clip(X, 0, w - 1.001); yi = np.clip(Y, 0, h - 1.001)
    x0 = xi.astype(int); y0 = yi.astype(int); fx = xi - x0; fy = yi - y0
    return (img[y0, x0] * (1 - fx) * (1 - fy) + img[y0, x0 + 1] * fx * (1 - fy) + img[y0 + 1, x0] * (1 - fx) * fy + img[y0 + 1, x0 + 1] * fx * fy)


# ------------------------------------------------------------------ 동체 질감
def body_texels(TW, TH, us, rings):
    """텍셀 (V 행, U 열) → 동체 위 점 (x, u, z)·바깥 법선."""
    L = us[0] - us[-1]
    V = (np.arange(TH) + 0.5) / TH
    XS, ZS = [], []
    for ring in rings:
        rr = np.vstack([ring, ring[:1]])
        seg = np.hypot(*np.diff(rr, axis=0).T)
        s = np.concatenate([[0], np.cumsum(seg)]); s /= s[-1]
        XS.append(np.interp(V, s, rr[:, 0])); ZS.append(np.interp(V, s, rr[:, 1]))
    XS = np.array(XS, np.float32); ZS = np.array(ZS, np.float32)
    U = (np.arange(TW) + 0.5) / TW
    uu = us[0] - U * L
    idx = np.clip(np.searchsorted(-us, -uu) - 1, 0, len(us) - 2)
    t = ((us[idx] - uu) / (us[idx] - us[idx + 1]))[:, None].astype(np.float32)
    X = (XS[idx] * (1 - t) + XS[idx + 1] * t).T          # (TH, TW)
    Z = (ZS[idx] * (1 - t) + ZS[idx + 1] * t).T
    Uu = np.broadcast_to(uu[None, :], X.shape).astype(np.float32)
    P = np.stack([X, Uu, Z], -1)
    dU = np.gradient(P, axis=1); dV = np.gradient(P, axis=0)
    N = np.cross(dV, dU)
    N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9
    # 바깥쪽: (x, z) 가 단면 중심에서 멀어지는 방향과 같게
    cz = np.mean(ZS, axis=1)[idx][None, :]
    out = np.stack([X, np.zeros_like(X), Z - cz], -1)
    flip = (np.sum(N * out, -1) < 0)[..., None]
    N = np.where(flip, -N, N)
    return X, Uu, Z, N


def sd_rrect(px, py, cx, cy, hx, hy, r):
    qx = np.abs(px - cx) - hx + r; qy = np.abs(py - cy) - hy + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def sd_seg(px, py, ax, ay, bx, by):
    pax, pay, bax, bay = px - ax, py - ay, bx - ax, by - ay
    h = np.clip((pax * bax + pay * bay) / (bax * bax + bay * bay + 1e-12), 0, 1)
    return np.hypot(pax - bax * h, pay - bay * h)


def build_body_texture(TW, TH, us, rings):
    X, U, Z, N = body_texels(TW, TH, us, rings)
    ax_, au, az = np.abs(N[..., 0]), N[..., 1], N[..., 2]
    side = ax_ > 0.5
    pxm = 16.5 / TW                              # 텍셀당 미터(길이 방향)
    # --- 창: 옆면 = 3면도 옆모습 투영, 앞면(앞유리·턱창·눈썹창) = 사진(D-HTPN 정면) 배치를 미터로, 윗면 = 3면도 윗모습
    def side_win(u, z):
        return sample(WIN, 2343 - u * 127.0, 2130 - z * 127.0) * ((z > 0.95) & (z < 3.0) & (u > -4.2) & (u < 5.66))
    ws = side_win(U, Z)
    AX = np.abs(X)
    def rr(cx, cz, hx, hz, r):
        return sd_rrect(AX, Z, cx, cz, hx, hz, r)
    soft = lambda d: np.clip(0.5 - d / (pxm * 1.4), 0, 1)
    front = np.zeros_like(X)
    front = np.maximum(front, soft(rr(0.0, 2.33, 0.33, 0.33, 0.07)))                  # 가운데 앞유리
    front = np.maximum(front, soft(rr(0.79, 2.32, 0.38, 0.35, 0.08)))                 # 양옆 앞유리(돌아감)
    front = np.maximum(front, soft(rr(0.45, 2.815, 0.40, 0.085, 0.06)))               # 눈썹창(가운데 기둥으로 나뉨)
    chin = soft(rr(0.92, 1.61, 0.32, 0.37, 0.14))
    chin *= np.clip((AX - 0.58) / 0.02, 0, 1) * soft(np.hypot(np.maximum(0, 0.86 - AX), np.maximum(0, Z - 1.72)) - 0.26)   # 안쪽 위 모서리를 레이돔 따라 둥글게
    front = np.maximum(front, chin)
    front *= (U > 3.35)
    wt = sample(WIN, 992 - X * 120.7, 240 + (5.61 - U) * 120.76) * (U > 3.3) * (Z > 2.2)
    pick = np.argmax(np.stack([ax_, au * 1.05, az * 0.95]), 0)      # 투영 방향 하나만(섞으면 번진다)
    win = np.where(pick == 0, ws, np.where(pick == 1, front, wt))
    win = np.where(U > 3.35, win, ws)
    win = np.clip((win - 0.35) / 0.3, 0, 1)
    # 객실 창 고무 테두리(회색, 약 4 cm) — 옆모습 투영에서 창을 넓힌 고리
    d = 0.045
    ring = np.zeros_like(X)
    for du, dz in ((d, 0), (-d, 0), (0, d), (0, -d), (d * .7, d * .7), (-d * .7, d * .7), (d * .7, -d * .7), (-d * .7, -d * .7)):
        ring = np.maximum(ring, side_win(U + du, Z + dz))
    frame = np.clip((ring - 0.35) / 0.3, 0, 1) * (1 - win) * side * (U < 3.0)
    # --- 선(패널 이음·문 테두리): 옆 투영 (u, z) 기준 미터
    lines = np.full(X.shape, 9.0, np.float32)
    def L(a0, b0, a1, b1):
        nonlocal lines
        lines = np.minimum(lines, sd_seg(U, Z, a0, b0, a1, b1))
    def R(u0, u1, z0, z1, r):
        nonlocal lines
        lines = np.minimum(lines, np.abs(sd_rrect(U, Z, (u0 + u1) / 2, (z0 + z1) / 2, abs(u1 - u0) / 2, abs(z1 - z0) / 2, r)))
    R(0.83, -0.64, 0.86, 2.43, 0.07)            # 미닫이문
    R(3.69, 2.97, 0.88, 2.86, 0.06)             # 승무원 문
    L(3.21, 0.62, 3.21, 2.72)                   # 조종석 뒤 이음
    L(3.25, 2.72, -2.95, 2.72)                  # 지붕-덮개 이음
    L(3.21, 1.04, 0.83, 1.04); L(-0.64, 1.04, -2.9, 1.04)   # 아래 패널 선
    L(-2.95, 0.7, -2.95, 3.2)                   # 붐 이음
    L(-5.08, 1.5, -5.08, 3.1)
    L(-8.32, 1.86, -8.32, 2.9)
    L(5.22, 0.9, 5.22, 1.9)                     # 레이돔 이음
    L(1.00, 2.75, 1.00, 3.9); L(-0.27, 2.75, -0.27, 3.95); L(-1.95, 2.75, -1.95, 3.85)   # 덮개 패널
    L(2.40, 2.75, 2.40, 3.1)
    R(-1.42, -1.82, 3.0, 3.42, 0.2)             # 둥근 점검 덮개(덮개 옆)
    R(-6.6, -7.1, 2.25, 2.6, 0.03)              # 붐 점검창
    R(1.75, 1.35, 0.70, 0.95, 0.02)             # 연료 주입구 덮개
    lines_m = np.where(side, lines, 9.0)
    lw = 0.011
    line_a = np.clip(1 - (lines_m - lw) / (pxm * 1.2), 0, 1)
    # --- 칠: 소방 헬기 도색(중앙119 H225 HL9665 사진 기준, 2026-10-14 대표님 "흰색이 아니라 빨간색") — 빨간 동체 · 뒤 객실 흰 휘장 ·
    #     짙은 레이돔 · 옅은 회색 배 · 배기구 뒤 검은 내열판 · 덮개 위 미끄럼 방지. 기관 표기·엠블럼·글자는 넣지 않는다
    red = np.array([0.60, 0.016, 0.012], np.float32)          # 선형 반사율(sRGB 약 #CB221C — 소방 빨강)
    white = np.array([0.80, 0.81, 0.815], np.float32)        # 휘장(sRGB 약 #E7E8E9)
    grey = np.array([0.52, 0.545, 0.57], np.float32)         # 배(sRGB 약 #BEC2C6)
    black = np.array([0.016, 0.018, 0.024], np.float32)      # 내열판(사진: 아주 짙은 남색 기)
    col = np.broadcast_to(red, X.shape + (3,)).copy()
    # 흰 휘장: 미닫이문 뒤에서 꼬리 붐 쪽으로 기울어 올라가는 띠(앞·뒤 가장자리가 위로 갈수록 뒤로 눕는다), 옆을 보는 면만
    lean = (Z - 1.0) * 0.78
    lead = -0.95 - lean; trail = -2.75 - lean
    sweep = np.clip((lead - U) / (pxm * 2.5), 0, 1) * np.clip((U - trail) / (pxm * 2.5), 0, 1) * np.clip((Z - 0.99) / 0.03, 0, 1) * np.clip((2.78 - Z) / 0.03, 0, 1)
    sweep *= np.clip((ax_ - 0.30) / 0.15, 0, 1)
    col = col * (1 - sweep[..., None]) + white * sweep[..., None]
    # 레이돔(코 끝): 짙은 회색
    dome = np.clip((U - 5.24) / 0.03, 0, 1) * (Z < 1.95)
    col = col * (1 - dome[..., None]) + np.array([0.028, 0.029, 0.032], np.float32) * dome[..., None]
    belly = np.clip((0.98 - Z) / 0.05, 0, 1) * (U < 5.25) * (U > -4.6)
    col = col * (1 - belly[..., None]) + grey * belly[..., None]
    # 배기구 앞에서 덮개 끝까지 덮개 옆면 전체가 검은 내열판(사진 D-HTPN 좌현) — 옆을 보는 면만, 앞 경계는 배기구 바로 앞
    front_edge = 0.60 - 0.10 * np.clip((Z - 3.2) / 0.6, 0, 1)
    heat = (Z > 2.80) & (U < front_edge) & (U > -2.66) & (ax_ > 0.42) & (az < 0.80) & (AX > 0.40)
    heat &= Z < 2.80 + (3.98 - 2.80) * np.clip((U + 2.70) / 0.35, 0, 1)      # 뒤끝은 덮개가 붐으로 내려가는 선을 따라
    hs = np.asarray(Image.fromarray((heat * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.0)), np.float32) / 255
    col = col * (1 - hs[..., None]) + black * hs[..., None]
    # 덮개 위 미끄럼 방지 통로(어두운 회색 띠)
    walk = (Z > 3.82) & (np.abs(X) < 0.42) & (U < 0.75) & (U > -1.9) & (np.abs(np.abs(X) - 0.26) < 0.12)
    col = np.where(walk[..., None], np.array([0.06, 0.062, 0.066], np.float32), col)
    # 배기 그을음(붐 위·옆을 따라 아주 옅게)
    soot = np.clip((Z - 2.6) / 0.6, 0, 1) * np.clip((-2.3 - U) / 1.2, 0, 1) * np.clip((U + 7.5) / 3.5, 0, 1) * 0.10
    col *= (1 - soot)[..., None]
    # 경고 표지(작은 붉은 판) — 꼬리 붐 아래 'DANGER' 자리, 문 손잡이 옆
    plac = (np.abs(U + 8.0) < 0.17) & (np.abs(Z - 2.05) < 0.05) & side
    col = np.where(plac[..., None], np.array([0.55, 0.04, 0.03], np.float32), col)
    plac2 = (np.abs(U - 0.70) < 0.05) & (np.abs(Z - 1.65) < 0.025) & side
    col = np.where(plac2[..., None], np.array([0.03, 0.03, 0.03], np.float32), col)
    # 선 = 조금 어둡게(이음 그림자)
    col *= (1 - 0.45 * line_a)[..., None]
    # 창 테두리 고무(회색) → 창: 짙은 유리
    rub = np.array([0.20, 0.21, 0.22], np.float32)
    col = col * (1 - frame[..., None]) + rub * frame[..., None]
    glass = np.array([0.010, 0.013, 0.017], np.float32)
    col = col * (1 - win[..., None]) + glass * win[..., None]
    rough = 0.30 * (1 - win) + 0.035 * win
    rough = rough * (1 - frame) + 0.6 * frame
    rough = np.where(walk, 0.85, rough)
    rough = rough * (1 - hs) + 0.58 * hs
    rough += 0.12 * line_a
    metal = 0.0 * rough
    # 법선: 이음 = 홈(-), 창 = 살짝 들어감
    height = -0.6 * line_a - 0.5 * win
    height = np.asarray(Image.fromarray(((height + 1) * 127.5).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), np.float32) / 127.5 - 1
    gy, gx = np.gradient(height)
    s = 2.2
    nrm = np.stack([-gx * s, gy * s, np.ones_like(gx)], -1)
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    to8 = lambda x: (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)
    srgb = np.where(col <= 0.0031308, col * 12.92, 1.055 * np.power(np.clip(col, 0, 1), 1 / 2.4) - 0.055)
    base = Image.fromarray(to8(srgb))
    orm = Image.fromarray(to8(np.stack([np.ones_like(rough), rough, metal], -1)))
    nimg = Image.fromarray(to8(nrm * 0.5 + 0.5))
    # glTF uv: v=0 이 이미지 위. 우리는 V=0(바닥 가운데)을 이미지 위로 둔다 → 그대로
    return base, orm, nimg


from gltf_writer import tri_faces, split_normals, orient_outward, GLB, to_gltf, srgb2lin, pbr  # noqa: E402


MATS = {
    'paint': pbr((203, 34, 28), 0.30),          # 나셀·스폰슨·꼬리·로터 덮개 = 동체와 같은 소방 빨강
    'metal': pbr((120, 124, 128), 0.42, 0.75),
    'dark': pbr((30, 31, 33), 0.55),
    'exhaust': pbr((38, 38, 40), 0.5, 0.45),
    'intake': pbr((120, 124, 128), 0.75, 0.3),
    'grille': pbr((26, 27, 29), 0.7, 0.2),
    'tire': pbr((20, 20, 21), 0.88),
    'blade': pbr((44, 46, 49), 0.48, double=True),
    'blade_tr': pbr((58, 60, 63), 0.48, double=True),
}


def main():
    g = GLB()
    for k, m in MATS.items():
        g.material(k, dict(m, name=k))
    # 동체(질감)
    v, f, uv, us, rings = H.body_mesh()
    TW = a.tex; TH = a.tex // 2
    base, orm, nimg = build_body_texture(TW, TH, us, rings)
    if a.preview:
        base.save(os.path.join(a.preview, 'tex_base.png')); orm.save(os.path.join(a.preview, 'tex_orm.png')); nimg.save(os.path.join(a.preview, 'tex_nrm.png'))
    tb = g.image(base, quality=92); to = g.image(orm, quality=92); tn = g.image(nimg, quality=94)
    mb = g.material('paint_body', {'name': 'paint_body', 'pbrMetallicRoughness': {'baseColorTexture': {'index': tb}, 'metallicRoughnessTexture': {'index': to}, 'roughnessFactor': 1.0, 'metallicFactor': 1.0},
                                   'normalTexture': {'index': tn, 'scale': 1.0}})

    def pack(meshes, origin=(0, 0, 0)):
        """재질별로 묶어 프리미티브 목록."""
        by = {}
        for m in meshes:
            T = tri_faces(m.f)
            V = to_gltf(m.v - np.asarray(origin, float))
            T = orient_outward(V, T)
            V2, N2, T2, _ = split_normals(V, T, 55.0 if m.smooth else 5.0)
            by.setdefault(m.mat, []).append((V2, N2, T2))
        prims = []
        for mat, lst in by.items():
            Vs, Ns, Ts, o = [], [], [], 0
            for V2, N2, T2 in lst:
                Vs.append(V2); Ns.append(N2); Ts.append(T2 + o); o += len(V2)
            prims.append(g.prim(np.vstack(Vs), np.vstack(Ns), np.vstack(Ts), g.mat_idx[mat]))
        return prims

    # 동체 프리미티브(uv 포함)
    T = tri_faces(f)
    V = to_gltf(v)
    T = orient_outward(V, T)
    V2, N2, T2, src = split_normals(V, T, 70.0, merge_pos=True)
    body_prim = g.prim(V2, N2, T2, mb, UV=uv[src])
    static = H.nacelles() + H.exhausts() + H.sponsons() + H.tail() + H.gear() + H.details() + H.mast()
    prims = [body_prim] + pack(static)
    body_mesh = g.mesh('body', prims)
    mr, hub = H.main_rotor(); tr, thub = H.tail_rotor()
    mr_mesh = g.mesh('rotor_main', pack(mr, hub)); tr_mesh = g.mesh('rotor_tail', pack(tr, thub))
    n_body = g.node({'name': 'body', 'mesh': body_mesh})
    n_mr = g.node({'name': 'rotor_main', 'mesh': mr_mesh, 'translation': [float(x) for x in to_gltf([hub])[0]]})
    n_tr = g.node({'name': 'rotor_tail', 'mesh': tr_mesh, 'translation': [float(x) for x in to_gltf([thub])[0]]})
    kids = [n_body, n_mr, n_tr]
    for name, (x, u, z, c) in H.LIGHTS.items():
        kids.append(g.node({'name': f'L_{name}', 'translation': [float(x), float(z), float(u)], 'extras': {'color': c}}))
    root = g.node({'name': 'H225', 'children': kids, 'extras': {'source': 'TERDIEN — scripted from three-view & photo measurements', 'rotor': 'main CW from above; tail on starboard'}})
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    g.write(a.out, [root])
    tris = sum(len(g.acc[p['indices']]) if False else g.acc[p['indices']]['count'] // 3 for m in g.meshes for p in m['primitives'])
    print('wrote', a.out, os.path.getsize(a.out) // 1024, 'KB', 'tris', tris)


main()
