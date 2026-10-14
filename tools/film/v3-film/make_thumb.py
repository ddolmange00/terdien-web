# 진열 썸네일 페이지 만들기 — trading3d.html(입체판)과 같은 장면·재질을 쓰고, 화면 크기·카메라·시각만 바꾼다.
# 시각 32.0초 = 시나리오 카드 세 장이 떠 있는 멈춤(봉 + 현재가 + 경로 A·B·C). 후보 카메라는 프레임 번호로 고른다.
import re, sys
src = open('trading3d.html', encoding='utf-8').read()
CANDS = {
  'tall': (1080, 1350, [
    [720, 420, 10, -12, 6, 1.05, 0], [700, 410, 10, -10, 8, 1.0, 0], [740, 430, 10, -14, 5, 1.1, 0],
    [720, 400, 10, -8, 10, 0.98, 0], [760, 425, 10, -12, 7, 1.12, 0], [700, 440, 10, -10, 6, 1.06, 0],
  ]),
  'wide': (1920, 1080, [
    [700, 330, 10, -12, 7, 0.8, 0], [690, 335, 10, -10, 8, 0.84, 0], [710, 320, 10, -14, 6, 0.78, 0],
    [680, 340, 10, -8, 9, 0.86, 0], [720, 330, 10, -12, 6, 0.74, 0], [700, 345, 10, -10, 7, 0.82, 0],
  ]),
}
for kind, (w, h, cams) in CANDS.items():
    s = src
    def rep(a, b):
        global s
        assert s.count(a) == 1, (kind, a[:60])
        s = s.replace(a, b)
    rep("body { width: 1920px; height: 1080px;", f"body {{ width: {w}px; height: {h}px;")
    rep("canvas#gl { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; display: block; }",
        f"canvas#gl {{ position: absolute; left: 0; top: 0; width: {w}px; height: {h}px; display: block; }}\n  .cap, .strip, .demo, .chip, #real, .veil {{ display: none !important; }}\n  .mark {{ position: absolute; left: {28 if kind == 'tall' else 36}px; top: {26 if kind == 'tall' else 30}px; font-size: {20 if kind == 'tall' else 18}px; font-weight: 550; color: #7e8ca0; }}")
    rep('<canvas id="gl" width="1920" height="1080"></canvas>', f'<canvas id="gl" width="{w}" height="{h}"></canvas>\n<div class="mark">시연용 데이터</div>')
    rep("const VW = 1920, VH = 1080, SS = PREVIEW ? 1 : 2;", f"const VW = {w}, VH = {h}, SS = 2;")
    rep("const [tx, ty, tz, yaw, pitch, dist, roll] = camAt(t);", "const [tx, ty, tz, yaw, pitch, dist, roll] = window.__thumbCam || camAt(t);")
    rep("""window.renderAt = async (t) => {
  await boot;
  frame(t);""", f"""const THUMBS = {cams};
window.__THUMB_T = T[10][1] + 0.5;   // 시나리오 카드 세 장이 떠 있는 멈춤
window.renderAt = async (t) => {{
  await boot;
  window.__thumbCam = THUMBS[Math.min(THUMBS.length - 1, Math.round(t * 30))];
  frame(window.__THUMB_T);""")
    open(f'trading3d-thumb-{kind}.html', 'w', encoding='utf-8', newline='\n').write(s)
print('ok')
