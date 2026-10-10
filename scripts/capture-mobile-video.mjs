// 휴대폰용 장면 영상 — 장면을 휴대폰 화면(390×720, 2배)으로 프레임마다 직접 그려 MP4로 굽는다(plan/screens.md §4-4 영상 대체).
// 사용: (빌드를 서버로 띄운 뒤) node scripts/capture-mobile-video.mjs <base-url> [playwright index.mjs 경로]   — ONLY=trading,algae 로 일부만
// 페이지를 ?capture 로 열면 lib/stage.ts 가 루프 없이 window.__cap{render, canvases, durations} 만 내놓는다.
// 영상 시각 T(b) = 전환 길이 누적합(lib/stage.ts mountVideo 와 같은 계산). 비트 b-1→b 구간에서 pos 는 선형(스텝 컨트롤러와 같다).
// 결과: public/scenes/video/<장면>.mp4 · <장면>.jpg(첫 화면 포스터) · <장면>-c<n>.jpg(장마다 마지막 비트, 모션 줄이기용)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
const [base = 'http://localhost:4330', pwPath] = process.argv.slice(2);
const { chromium } = await import(pwPath ? 'file:///' + pwPath.replace(/\\/g, '/') : 'playwright');
const W = 390, H = 720, S = 2, FPS = 30;   // lib/stage.ts VIDEO_W·VIDEO_H 와 같아야 한다
const PAGES = ['/work/trading', '/work/algae', '/work/flight-log', '/work/civilization', '/work/optiframe', '/work/labor-office', '/work/brainstorm', '/how'];
const OUT = 'public/scenes/video';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const pg of PAGES) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: S });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(`${base}${pg}?capture`, { waitUntil: 'networkidle' });
  const name = await page.evaluate(() => document.querySelector('[data-scene]')?.dataset.scene);
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) { await page.close(); continue; }
  await page.waitForFunction(() => window.__cap, null, { timeout: 90000 });
  await page.evaluate(([w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; window.__oc = c; }, [W * S, H * S]);
  const durations = await page.evaluate(() => window.__cap.durations);
  const N = durations.length, T = durations.map((_, b) => durations.slice(1, b + 1).reduce((a, x) => a + x, 0)), total = T[N - 1];
  const posAt = t => { if (t >= total) return N - 1; let b = 0; while (b < N - 2 && t >= T[b + 1]) b++; return b + (t - T[b]) / (T[b + 1] - T[b]); };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `terdien-vid-${name}-`));
  const frames = Math.round(total * FPS) + 1;
  const grab = (p, t) => page.evaluate(([p, t]) => {
    const cap = window.__cap, oc = window.__oc, g = oc.getContext('2d');
    cap.render(p, t);
    g.fillStyle = getComputedStyle(document.body).backgroundColor; g.fillRect(0, 0, oc.width, oc.height);
    for (const c of cap.canvases) if (c.width && c.height) g.drawImage(c, 0, 0, oc.width, oc.height);
    return oc.toDataURL('image/jpeg', 0.92).split(',')[1];
  }, [p, t]);
  for (let i = 0; i < frames; i++) {
    const t = i / FPS;
    fs.writeFileSync(path.join(tmp, `f${String(i).padStart(5, '0')}.jpg`), Buffer.from(await grab(posAt(t), t), 'base64'));
    if (i % 150 === 0) process.stdout.write(`${name} ${i}/${frames}\r`);
  }
  // 포스터(첫 화면)·장 정지 화면
  fs.copyFileSync(path.join(tmp, 'f00000.jpg'), `${OUT}/${name}.jpg`);
  const firsts = await page.evaluate(() => window.__cap.firsts);
  for (let n = 0; n < firsts.length; n++) {
    const endBeat = n + 1 < firsts.length ? firsts[n + 1] - 1 : N - 1;
    fs.writeFileSync(`${OUT}/${name}-c${n}.jpg`, Buffer.from(await grab(endBeat, T[endBeat]), 'base64'));
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, 'f%05d.jpg'), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', name === 'civilization' ? '27' : '25',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-g', '15', '-keyint_min', '15', '-sc_threshold', '0', '-profile:v', 'high', '-level', '4.1', '-movflags', '+faststart', '-an', `${OUT}/${name}.mp4`]);
  fs.rmSync(tmp, { recursive: true, force: true });
  const kb = Math.round(fs.statSync(`${OUT}/${name}.mp4`).size / 1024);
  console.log(`ok ${name} ${frames} frames ${total.toFixed(1)}s ${kb}KB${errs.length ? ' errors ' + JSON.stringify(errs) : ''}`);
  await page.close();
}
await browser.close();
