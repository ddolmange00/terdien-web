// 사례 페이지 대표 장면 자동 재생 확인 — 페이지에 들어가자마자(스크롤 없이) 실시간 장면이 그려지는지 / 영상이 재생되는지.
// 운영 빌드 미리보기(npm run preview, :4330)를 헤드리스 크롬으로 연다. 콘솔 오류 수도 같이 센다.
// 사용: node tools/film/check_autoplay.mjs [http://localhost:4330] [--mobile]
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:4330';
const MOBILE = process.argv.includes('--mobile');
const [W, H, DPR] = MOBILE ? [390, 844, 3] : [1440, 900, 1];
const SLUGS = ['trading', 'algae', 'flight-log', 'civilization', 'terdiengame', 'optiframe', 'labor-office', 'brainstorm'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const profile = mkdtempSync(join(tmpdir(), 'autoplay-'));
const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio',
  '--no-first-run', '--no-default-browser-check', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' });
const end = async (c) => { await new Promise((r) => spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }).once('exit', r)); for (let i = 0; i < 20; i++) { try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(100); } } process.exit(c); };
try {
  const pf = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(pf) || readFileSync(pf, 'utf8').split('\n').length < 2; i++) { if (i > 300) throw new Error('no port'); await sleep(50); }
  const port = readFileSync(pf, 'utf8').split('\n')[0].trim();
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map(); let errs = [];
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const { r, j } = pend.get(m.id); pend.delete(m.id); m.error ? j(new Error(m.error.message)) : r(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? 'exception');
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 160)); };
  const send = (method, params = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((r, j) => pend.set(i, { r, j })); };
  const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result?.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: MOBILE });
  for (const slug of SLUGS) {
    errs = [];
    await send('Page.navigate', { url: `${BASE}/work/${slug}` });
    await sleep(9000);                                       // 장면 준비(지형 계산·자산) + 재생 몇 초
    const r = await ev(`(() => {
      const box = document.querySelector('[data-film]'); if (!box) return { film: 'none' };
      const rect = box.getBoundingClientRect(); const vis = Math.max(0, Math.min(innerHeight, rect.bottom) - Math.max(0, rect.top)) / rect.height;
      const live = box.classList.contains('film-live'), on = box.classList.contains('fl-on');
      const v = box.querySelector('video');
      return { film: live ? (box.dataset.live ? 'live' : 'live→video') : 'video', visible: +vis.toFixed(2), drawing: on, liveTime: window.__live ? +window.__live.time().toFixed(1) : null,
        video: v ? { t: +v.currentTime.toFixed(1), paused: v.paused, src: (v.currentSrc || '').split('/').pop() } : null, scrollY };
    })()`);
    console.log(JSON.stringify({ slug, ...r, errors: errs.length, firstError: errs[0] }));
  }
  await end(0);
} catch (e) { console.error('확인 실패:', e.message); await end(1); }
