// 크립토 데스크(라이브 :9113) 읽기 전용 녹화 — 트레이딩 대표 영상 끝 장면·주요 기능 04용(plan/screens.md §5-4).
// 관찰 화면의 차트·지표·호가 영역만 찍는다. 툴바 위(종합 칸·머리줄)와 아래 자료 설명 줄은 넣지 않는다.
// 싣지 않는 것(crypto 세션 권고): 카드북·'왜 안 샀나' 칸, 해석 규칙 대화상자, 패키지·버전 표기, 엔진 지도 겹침, 캠페인·자본 칸, 백테스트.
// 그래서 관찰 화면 말고는 열지 않고, 겹침 칩은 건드리지 않으며, GET 아닌 요청이 나가면 그대로 보고한다.
// 사용: node tools/film/desk_capture.mjs <outDir> [sym=BTC] [tf=h4] [seconds=10]
//  → <outDir>/desk_<sym>_<tf>.png(정지 2배) · desk_<sym>_<tf>.mp4(1600×770, 30fps) · desk_<sym>_<tf>.jpg(첫 프레임 포스터)
// Playwright: 환경변수 PLAYWRIGHT_MJS → 이 PC 의 공용 설치본 → 'playwright' 패키지 (scripts/capture.mjs 와 같은 순서)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const [, , OUT, SYM = 'BTC', TF = 'h4', SEC = '10'] = process.argv;
if (!OUT) { console.error('사용: node tools/film/desk_capture.mjs <outDir> [sym] [tf] [seconds]'); process.exit(2); }
const known = 'C:/Users/ddolm/orca/workspaces/control/kelpie/gpt-6/web/node_modules/playwright/index.mjs';
const pwPath = process.env.PLAYWRIGHT_MJS || (fs.existsSync(known) ? known : '');
const { chromium } = await import(pwPath ? 'file:///' + pwPath.replace(/\\/g, '/') : 'playwright');
fs.mkdirSync(OUT, { recursive: true });
const base = path.join(OUT, `desk_${SYM}_${TF}`);
const wait = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const nonGet = [];
async function open(ctx) {
  const p = await ctx.newPage();
  p.on('request', r => { if (r.method() !== 'GET') nonGet.push(r.method() + ' ' + r.url()); });
  await p.goto('http://127.0.0.1:9113/', { waitUntil: 'load' });
  await p.waitForFunction(() => !!window.__desk, null, { timeout: 60000 });
  await wait(1200); await p.keyboard.press('x'); await wait(900);          // 시작 화면 닫기(아무 키)
  await p.click('[data-go="obs"]'); await wait(1500);                        // 관찰
  await p.click(`[data-osym="${SYM}"]`); await wait(1200);
  await p.click(`#tfSeg [data-tf="${TF}"]`); await wait(3000);
  const box = await p.evaluate(() => { const t = document.querySelector('.obs .toolbar').getBoundingClientRect(), n = document.querySelector('#dataNote').getBoundingClientRect(); return { top: t.top + scrollY, bottom: n.top + scrollY, w: document.documentElement.clientWidth }; });
  return { p, box };
}
try {
  { // 정지 화면(2배): 전체 페이지 기준으로 차트 영역만
    const ctx = await browser.newContext({ viewport: { width: 1680, height: 1050 }, deviceScaleFactor: 2 });
    const { p, box } = await open(ctx);
    await p.screenshot({ path: base + '.png', fullPage: true, clip: { x: 0, y: Math.max(0, box.top - 8), width: box.w, height: box.bottom - box.top + 4 } });
    await ctx.close();
  }
  { // 실시간: 고정 머리줄 아래로 툴바를 맞추고 CDP 화면 스트리밍 프레임을 시각과 함께 모아 30fps로 묶는다
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const { p, box } = await open(ctx);
    await p.evaluate(() => scrollTo(0, 400)); await wait(400);
    const hdr = await p.evaluate(() => { const m = document.querySelector('#menu'); let e = m; while (e && e !== document.body) { const s = getComputedStyle(e); if (s.position === 'sticky' || s.position === 'fixed') return Math.ceil(e.getBoundingClientRect().bottom); e = e.parentElement; } return 0; });
    await p.evaluate(y => scrollTo(0, y), Math.max(0, box.top - hdr - 8)); await wait(800);
    const frames = base + '_frames'; fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames);
    const cdp = await ctx.newCDPSession(p); const list = []; let n = 0;
    cdp.on('Page.screencastFrame', async f => { const file = path.join(frames, `f${String(n++).padStart(4, '0')}.jpg`); fs.writeFileSync(file, Buffer.from(f.data, 'base64')); list.push([file, f.metadata.timestamp]); await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
    await wait(+SEC * 1000); await cdp.send('Page.stopScreencast'); await ctx.close();
    const lines = [];
    list.forEach(([file, t], i) => { lines.push(`file '${file.replace(/\\/g, '/')}'`, `duration ${Math.max(0.01, (i + 1 < list.length ? list[i + 1][1] : t + 0.1) - t).toFixed(4)}`); });
    lines.push(`file '${list[list.length - 1][0].replace(/\\/g, '/')}'`);
    fs.writeFileSync(path.join(frames, 'list.txt'), lines.join('\n'));
    const h = Math.round(box.bottom - box.top + 8) & ~1;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(frames, 'list.txt'), '-vf', `crop=1920:${h}:0:${hdr},scale=1600:-2:flags=lanczos,fps=30,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-movflags', '+faststart', '-an', base + '.mp4']);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', base + '.mp4', '-frames:v', '1', '-q:v', '3', base + '.jpg']);
    fs.rmSync(frames, { recursive: true, force: true });
    console.log('frames', list.length, 'header', hdr, 'clip height', h);
  }
} finally { await browser.close(); }
console.log(nonGet.length ? 'GET 아닌 요청: ' + nonGet.join(' | ') : 'GET 아닌 요청 0', '→', base + '.{png,mp4,jpg}');
