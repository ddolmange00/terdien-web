// 장면의 대표 비트를 찍어 포스터(목록 카드 16:10)와 링크 미리보기(og 1.91:1)를 만든다.
// 사용: (preview 서버를 띄운 뒤) node scripts/capture-posters.mjs <base-url> [playwright index.mjs 경로]  — ONLY=slug,slug 로 일부만
// 장면 UI(문구·레일·건너뛰기)는 숨기고 시각화 영역(V)만 잘라 찍는다.
import fs from 'node:fs';
const [base = 'http://localhost:4330', pwPath] = process.argv.slice(2);
const { chromium } = await import(pwPath ? 'file:///' + pwPath.replace(/\\/g, '/') : 'playwright');
// slug, 대표 비트, 그 비트에 들어오는 전환 길이 합(초) — 비트까지 휠로 넘기며 기다린다
const SHOTS = [
  { slug: 'trading', beat: 13 },   // 2D 장면은 캔버스 하나라 그대로
  { slug: 'algae', beat: 0 },      // 댐·저수지·드론(도착 화면)
  { slug: 'flight-log', beat: 5 },
  { slug: 'civilization', beat: 3 },
  { slug: 'optiframe', beat: 4 },
  { slug: 'how', beat: 4, path: '/how', fit: true },   // 역할 카드 + 데이터베이스(시각화 영역 높이 전체)
].filter(s => !process.env.ONLY || process.env.ONLY.split(',').includes(s.slug));
fs.mkdirSync('public/posters', { recursive: true }); fs.mkdirSync('public/og', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu'] });
for (const s of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.5 });
  await page.goto(`${base}${s.path ?? `/work/${s.slug}`}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const el = document.querySelector('[data-scene]'); scrollTo(0, el.getBoundingClientRect().top + scrollY); });
  await page.waitForTimeout(s.beat ? 1500 : 3500);
  await page.mouse.move(1, 1);
  for (let b = 1; b <= s.beat; b++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(4800); }
  await page.addStyleTag({ content: '.copy,.rail,.skip,.demo,.hint,header,.stage canvas + canvas{visibility:hidden!important}' });
  await page.waitForTimeout(400);
  const V = { x: 1600 * 0.36, y: 1000 * 0.13, w: 1600 * 0.58, h: 1000 * 0.74 };
  const ph = V.w / 1.6, oh = V.w / 1.91;
  if (!s.path) await page.screenshot({ path: `public/posters/${s.slug}.jpg`, type: 'jpeg', quality: 82, clip: { x: V.x, y: V.y + (V.h - ph) / 2, width: V.w, height: ph } });
  if (s.fit) {
    // fit: 시각화 영역 높이를 다 담고, 내용 폭만 잘라 1.91:1 바탕 가운데에 놓는다(가로로 넓히면 왼쪽 빈칸이 생겨서)
    const h = V.h + 40, w = Math.round(h * 1.91), cx0 = V.x - 30, cw = Math.min(1600 - cx0, V.w + 60);
    const buf = await page.screenshot({ type: 'png', clip: { x: cx0, y: V.y - 20, width: cw, height: h } });
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const cp = await browser.newPage({ viewport: { width: w, height: Math.round(h) }, deviceScaleFactor: 1392 / w });   // 다른 og와 같은 1392px 폭
    await cp.setContent(`<body style="margin:0;background:${bg};display:grid;place-items:center;height:100vh"><img style="width:${cw}px;height:${h}px" src="data:image/png;base64,${buf.toString('base64')}"></body>`);
    await cp.waitForTimeout(200);
    await cp.screenshot({ path: `public/og/${s.slug}.jpg`, type: 'jpeg', quality: 84 });
    await cp.close();
  } else await page.screenshot({ path: `public/og/${s.slug}.jpg`, type: 'jpeg', quality: 84, clip: { x: V.x, y: V.y + (V.h - oh) / 2, width: V.w, height: oh } });
  console.log('ok', s.slug);
  await page.close();
}
await browser.close();
