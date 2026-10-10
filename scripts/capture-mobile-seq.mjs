// 휴대폰용 장면 프레임 — 장면을 휴대폰 화면(390×720)으로 비트 전환마다 PER 장씩 직접 그려 WebP 묶음으로 굽는다.
// 휴대폰은 스크롤을 가로채지 않고(애플 제품 페이지 방식) 스크롤 위치에 맞는 프레임을 캔버스에 그린다 — lib/stage.ts mountSequence.
// 사용: (빌드를 서버로 띄운 뒤) node scripts/capture-mobile-seq.mjs <base-url> [playwright index.mjs 경로]   — ONLY=trading,algae 로 일부만
// 페이지를 ?capture 로 열면 lib/stage.ts 가 루프 없이 window.__cap{render, canvases, durations, firsts} 만 내놓는다.
// 결과: public/scenes/seq/<장면>/0000.webp … + index.json{w,h,per,beats} · public/scenes/seq/<장면>-c<n>.jpg(장마다 마지막 비트, 모션 줄이기용)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
const [base = 'http://localhost:4330', pwPath] = process.argv.slice(2);
const { chromium } = await import(pwPath ? 'file:///' + pwPath.replace(/\\/g, '/') : 'playwright');
const W = 390, H = 720, OS = 1.5, PER = 24;   // 크기·PER 은 index.json 으로 lib/stage.ts 에 전달된다. PER = 비트 전환 하나당 프레임 수
const PAGES = ['/work/trading', '/work/algae', '/work/flight-log', '/work/civilization', '/work/optiframe', '/work/labor-office', '/work/brainstorm', '/how'];
const OUT = 'public/scenes/seq';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const pg of PAGES) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(`${base}${pg}?capture`, { waitUntil: 'networkidle' });
  const name = await page.evaluate(() => document.querySelector('[data-scene]')?.dataset.scene);
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) { await page.close(); continue; }
  await page.waitForFunction(() => window.__cap, null, { timeout: 90000 });
  const ow = Math.round(W * OS), oh = Math.round(H * OS);
  await page.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; window.__oc = c; }, [ow, oh]);
  const { durations, firsts } = await page.evaluate(() => ({ durations: window.__cap.durations, firsts: window.__cap.firsts }));
  const N = durations.length, T = durations.map((_, b) => durations.slice(1, b + 1).reduce((a, x) => a + x, 0));
  const grab = (p, t, q) => page.evaluate(([p, t, q]) => {
    const cap = window.__cap, oc = window.__oc, g = oc.getContext('2d');
    cap.render(p, t);
    g.fillStyle = getComputedStyle(document.body).backgroundColor; g.fillRect(0, 0, oc.width, oc.height);
    for (const c of cap.canvases) if (c.width && c.height) g.drawImage(c, 0, 0, oc.width, oc.height);
    return oc.toDataURL('image/jpeg', q).split(',')[1];
  }, [p, t, q]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `terdien-seq-${name}-`));
  const dir = path.join(OUT, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  // 프레임 i = 비트 floor(i/PER) 에서 다음 비트로 (i%PER)/PER 만큼. 마지막 프레임 = 마지막 비트
  const count = (N - 1) * PER + 1;
  for (let i = 0; i < count; i++) {
    const b = Math.min(N - 1, Math.floor(i / PER)), k = b >= N - 1 ? 0 : (i % PER) / PER;
    const p = b + k, t = b >= N - 1 ? T[N - 1] : T[b] + k * (T[b + 1] - T[b]);
    fs.writeFileSync(path.join(tmp, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(await grab(p, t, 0.95), 'base64'));
  }
  // JPEG → WebP(손실 72) 일괄 변환
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(tmp, '%04d.jpg'), '-c:v', 'libwebp', '-quality', '72', '-compression_level', '6', '-start_number', '0', path.join(dir, '%04d.webp')]);
  fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify({ w: ow, h: oh, per: PER, beats: N, count }));
  for (let n = 0; n < firsts.length; n++) {
    const endBeat = n + 1 < firsts.length ? firsts[n + 1] - 1 : N - 1;
    fs.writeFileSync(`${OUT}/${name}-c${n}.jpg`, Buffer.from(await grab(endBeat, T[endBeat], 0.86), 'base64'));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  const kb = Math.round(fs.readdirSync(dir).reduce((a, f) => a + fs.statSync(path.join(dir, f)).size, 0) / 1024);
  console.log(`ok ${name} ${count} frames ${kb}KB${errs.length ? ' errors ' + JSON.stringify(errs) : ''}`);
  await page.close();
}
await browser.close();
