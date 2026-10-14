// 실시간 대표 장면 성능 실측 — 헤드리스 크롬에서 live.html(사이트 재생기를 그대로 묶은 쪽)을 재생시키고 몇 초 동안 잰다.
// 외장 GPU(--force_high_performance_gpu)와 내장 GPU(기본) 둘 다 재야 한다(방문자 대부분 = 내장 GPU).
// 공유 PC: 여유 메모리 4 GB 이상일 때만(이 스크립트는 확인만 하고 시작은 부르는 쪽이 정한다), 크롬 하나.
// 사용: node tools/film/perf_live.mjs <live.html> [--size 1440x900] [--dpr 1] [--gpu high|int] [--secs 20] [--from 0]
//   출력: GPU 이름, 품질 단계(자동으로 내려간 결과), 실제 fps(rAF 장 수), 그리기 시간 p50/p95(ms)
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const file = resolve(args[0]);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const [W, H] = opt('size', '1440x900').split('x').map(Number);
const DPR = Number(opt('dpr', '1')), GPU = opt('gpu', 'int'), SECS = Number(opt('secs', '20')), FROM = Number(opt('from', '0'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('Chrome not found');

const profile = mkdtempSync(join(tmpdir(), 'perf-live-'));
const proc = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio',
  '--no-first-run', '--no-default-browser-check', '--ignore-gpu-blocklist', ...(GPU === 'high' ? ['--force_high_performance_gpu'] : []),
  '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  '--allow-file-access-from-files', '--use-angle=d3d11', 'about:blank',
], { stdio: 'ignore' });
let ws;
const done = async (code) => {
  try { ws?.close(); } catch {}
  await new Promise((r) => spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }).once('exit', r));
  for (let i = 0; i < 20; i++) { try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(100); } }
  process.exit(code);
};
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(portFile) || readFileSync(portFile, 'utf8').split('\n').length < 2; i++) { if (i > 300) throw new Error('no DevTools port'); await sleep(50); }
  const port = readFileSync(portFile, 'utf8').split('\n')[0].trim();
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const { r, j } = pend.get(m.id); pend.delete(m.id); m.error ? j(new Error(m.error.message)) : r(m.result); } };
  const send = (method, params = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((r, j) => pend.set(i, { r, j })); };
  const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "window.__errs = 0; addEventListener('error', () => window.__errs++); addEventListener('unhandledrejection', () => window.__errs++); const ce = console.error; console.error = (...a) => { window.__errs++; ce(...a); };" });
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(file).href });
  for (let i = 0; ; i++) { if (i > 1200) throw new Error('page not ready'); if (await ev('window.__ready === true').catch(() => false)) break; await sleep(100); }
  const gpu = await ev(`(() => { const c = document.createElement('canvas').getContext('webgl2'); const e = c && c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })()`);
  await ev(`(() => { window.__frames = 0; const f = () => { window.__frames++; requestAnimationFrame(f); }; requestAnimationFrame(f); __live.seek(${FROM}); __live.play(); })()`);
  await sleep(4000);                                        // 데우기(셰이더 준비·품질 단계 첫 판단)
  const f0 = await ev('window.__frames'), t0 = Date.now(), n0 = (await ev('__live.stats()')).n;
  await sleep(SECS * 1000);
  const f1 = await ev('window.__frames'), t1 = Date.now();
  const st = await ev('__live.stats()');
  const errs = await ev('window.__errs ?? 0');
  const rafFps = ((f1 - f0) / (t1 - t0)) * 1000;
  const drawFps = ((st.n - n0) / (t1 - t0)) * 1000;          // 실제로 그린 장/초(30 이면 목표 유지) — stats 배열이 잘리면(2400장) 근사
  console.log(JSON.stringify({ gpu, size: `${W}x${H}`, dpr: DPR, mode: GPU, level: st.level, rafFps: +rafFps.toFixed(1), drawFps: +drawFps.toFixed(1), drawP50: +st.p50.toFixed(2), drawP95: +st.p95.toFixed(2), errs }));
  await done(0);
} catch (e) { console.error('perf 실패:', e.message); await done(1); }
