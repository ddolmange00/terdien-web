// 비행 장면 움직임 점검 — 렌더 쪽(live.html, 사이트 재생기 그대로)을 헤드리스 크롬으로 열어 0~DUR 을 30fps 로 그리며
// 장마다 헬기·카메라 위치와 방위를 모아, 방위가 한 장에 20° 넘게 돌거나 헬기·카메라가 한 장에 튀는 곳을 적는다.
// 사용: node tools/film/flight3d/trace.mjs [--fps 30] [--json out.json]
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const FPS = Number(opt('fps', '30')), OUT = opt('json', '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const profile = mkdtempSync(join(tmpdir(), 'fl-trace-'));
const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=960,540', '--hide-scrollbars', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
const end = async (c) => { await new Promise((r) => spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }).once('exit', r)); for (let i = 0; i < 20; i++) { try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(100); } } process.exit(c); };
try {
  const pf = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(pf) || readFileSync(pf, 'utf8').split('\n').length < 2; i++) { if (i > 300) throw new Error('no port'); await sleep(50); }
  const port = readFileSync(pf, 'utf8').split('\n')[0].trim();
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map();
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const { r, j } = pend.get(m.id); pend.delete(m.id); m.error ? j(new Error(m.error.message)) : r(m.result); } };
  const send = (method, params = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((r, j) => pend.set(i, { r, j })); };
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.value;
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'globalThis.__flTrace = [];' });
  await send('Page.navigate', { url: pathToFileURL(resolve('tools/film/flight3d/live.html')).href + '?t=0' });
  for (let i = 0; i < 600 && !(await ev('!!window.__ready')); i++) await sleep(100);
  const DUR = await ev('window.__live.duration');
  const r0 = await ev(`(async () => { try { globalThis.__flTrace = []; for (let k = 0; k * ${1 / FPS} < ${DUR}; k++) await window.renderAt(k * ${1 / FPS}); return 'ok ' + __flTrace.length; } catch (e) { return 'err ' + e; } })()`);
  console.log('[trace] 그리기', r0, '· 길이', DUR);
  const tr = await ev('JSON.stringify(__flTrace)').then((s) => JSON.parse(s || '[]'));
  if (OUT) writeFileSync(OUT, JSON.stringify(tr));
  const d3 = (a, b, o) => Math.hypot(a[o] - b[o], a[o + 1] - b[o + 1], a[o + 2] - b[o + 2]);
  const dang = (a, b) => Math.abs(((b - a + 540) % 360) - 180);
  const spins = [], heliJ = [], camJ = [];
  const camD = tr.slice(1).map((r, i) => d3(r, tr[i], 7)).sort((a, b) => a - b), camMed = camD[Math.floor(camD.length / 2)] || 1;
  for (let i = 1; i < tr.length; i++) {
    const a = tr[i - 1], b = tr[i];
    const dh = dang(a[6], b[6]); if (dh > 20) spins.push(`t=${b[0].toFixed(2)} pos=${b[1].toFixed(2)} 방위 ${a[6].toFixed(0)}→${b[6].toFixed(0)}° (${dh.toFixed(0)}°/장)`);
    const hd = d3(a, b, 3); if (hd > 15) heliJ.push(`t=${b[0].toFixed(2)} pos=${b[1].toFixed(2)} 헬기 ${hd.toFixed(0)} m/장`);
    const cd = d3(a, b, 7); if (cd > camMed * 3 && cd > 5) camJ.push(`t=${b[0].toFixed(2)} pos=${b[1].toFixed(2)} 카메라 ${cd.toFixed(0)} m/장 (중앙값 ${camMed.toFixed(1)})`);
  }
  // 누적 회전: 1초 창에서 방위가 몇 도 돌았나(빙글빙글)
  const turn1s = []; for (let i = FPS; i < tr.length; i += Math.round(FPS / 2)) { let s = 0; for (let k = i - FPS + 1; k <= i; k++) s += ((tr[k][6] - tr[k - 1][6] + 540) % 360) - 180; if (Math.abs(s) > 90) turn1s.push(`t=${tr[i][0].toFixed(1)} 1초 동안 ${s.toFixed(0)}°`); }
  console.log(`[trace] ${tr.length}장 · ${DUR.toFixed(2)}초`);
  console.log(`방위 튐(>20°/장) ${spins.length}`); spins.slice(0, 20).forEach((s) => console.log('  ' + s));
  console.log(`1초에 90° 넘게 돎 ${turn1s.length}`); turn1s.slice(0, 20).forEach((s) => console.log('  ' + s));
  console.log(`헬기 튐(>15 m/장) ${heliJ.length}`); heliJ.slice(0, 20).forEach((s) => console.log('  ' + s));
  console.log(`카메라 튐(>중앙값×3) ${camJ.length}`); camJ.slice(0, 20).forEach((s) => console.log('  ' + s));
  await end(0);
} catch (e) { console.error(e); await end(1); }
