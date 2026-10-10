// 장면의 대표 비트를 찍어 포스터(목록 카드 16:10)와 링크 미리보기(og 1.91:1)를 만든다.
// 사용: (preview 서버를 띄운 뒤) node scripts/capture-posters.mjs <base-url> [playwright index.mjs 경로]  — ONLY=slug,slug 로 일부만
// 장면 UI(문구·레일·건너뛰기)는 숨기고 시각화 영역(V)만 잘라 찍는다.
import fs from 'node:fs';
const [base = 'http://localhost:4330', pwPath] = process.argv.slice(2);
const { chromium } = await import(pwPath ? 'file:///' + pwPath.replace(/\\/g, '/') : 'playwright');
// slug, 대표 비트, 그 비트에 들어오는 전환 길이 합(초) — 비트까지 휠로 넘기며 기다린다
const SHOTS = [
  { slug: 'trading', beat: 13 },   // 2D 장면은 캔버스 하나라 그대로
  { slug: 'algae', beat: 5 },
  { slug: 'flight-log', beat: 5 },
  { slug: 'civilization', beat: 3 },
  { slug: 'optiframe', beat: 4 },
].filter(s => !process.env.ONLY || process.env.ONLY.split(',').includes(s.slug));
fs.mkdirSync('public/posters', { recursive: true }); fs.mkdirSync('public/og', { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu'] });
for (const s of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.5 });
  await page.goto(`${base}/work/${s.slug}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const el = document.querySelector('[data-scene]'); scrollTo(0, el.getBoundingClientRect().top + scrollY); });
  await page.waitForTimeout(1500);
  await page.mouse.move(1, 1);
  for (let b = 1; b <= s.beat; b++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(4800); }
  await page.addStyleTag({ content: '.copy,.rail,.skip,.demo,.hint,header,.stage canvas + canvas{visibility:hidden!important}' });
  await page.waitForTimeout(400);
  const V = { x: 1600 * 0.36, y: 1000 * 0.13, w: 1600 * 0.58, h: 1000 * 0.74 };
  const ph = V.w / 1.6, oh = V.w / 1.91;
  await page.screenshot({ path: `public/posters/${s.slug}.jpg`, type: 'jpeg', quality: 82, clip: { x: V.x, y: V.y + (V.h - ph) / 2, width: V.w, height: ph } });
  await page.screenshot({ path: `public/og/${s.slug}.jpg`, type: 'jpeg', quality: 84, clip: { x: V.x, y: V.y + (V.h - oh) / 2, width: V.w, height: oh } });
  console.log('ok', s.slug);
  await page.close();
}
await browser.close();
