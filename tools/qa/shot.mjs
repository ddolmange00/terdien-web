// 화면 검수 캡처 — 헤드리스 크롬으로 페이지를 정확한 크기(PC 1440×900 · 휴대폰 390×844 등)로 열어 캡처하고 콘솔 오류를 센다.
// 아래로 한 화면씩 내려 지연 그림·등장 연출을 깨운 뒤 찍는다. 공유 PC: 크롬 하나, 끝나면 프로필 지움.
// 사용: node tools/qa/shot.mjs <url> [--size 1440x900] [--dpr 1] [--mobile] [--full] [--at 0,900,1800] [--wait 1500] [--reduced] [--out dir] [--name p]
//   --full  = 페이지 전체 한 장(긴 PNG) · --at = 그 스크롤 위치마다 한 장 · 둘 다 없으면 첫 화면 한 장
//   --perf  = 4G 근사(9 Mbps · 150 ms)·CPU 4배 느림으로 열어 LCP·CLS(ms)를 잰다(캐시 없음, 3회면 --runs 3)
//   --real  = --perf 와 같이 재되 회선·CPU 제한 없이(이 PC 실제 회선, 캐시 없음) — 받은 양(KB)·다 받기까지(ms)도
//   출력: <out>/<name>-<위치>.png, 콘솔 오류·가로 넘침(px) 요약
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const url = args.find((a) => /^(https?|file):/.test(a));
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes(`--${k}`);
const MOBILE = has('mobile');
const [W, H] = opt('size', MOBILE ? '390x844' : '1440x900').split('x').map(Number);
const DPR = Number(opt('dpr', MOBILE ? '3' : '1'));
const OUT = opt('out', 'out/qa'), NAME = opt('name', 'shot'), WAIT = Number(opt('wait', '1500'));
const AT = opt('at', '').split(',').filter(Boolean).map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
if (!url || !CHROME) { console.error('사용: node tools/qa/shot.mjs <url> …  (크롬 필요)'); process.exit(2); }
mkdirSync(OUT, { recursive: true });

const profile = mkdtempSync(join(tmpdir(), 'qa-shot-'));
const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${W},${H}`, '--hide-scrollbars', '--mute-audio',
  '--no-first-run', '--no-default-browser-check', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-angle=d3d11', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
const end = async (c) => {
  await new Promise((r) => spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' }).once('exit', r));
  for (let i = 0; i < 20; i++) { try { rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(100); } }
  process.exit(c);
};
try {
  const pf = join(profile, 'DevToolsActivePort');
  for (let i = 0; !existsSync(pf) || readFileSync(pf, 'utf8').split('\n').length < 2; i++) { if (i > 300) throw new Error('DevTools 포트 없음'); await sleep(50); }
  const port = readFileSync(pf, 'utf8').split('\n')[0].trim();
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map(); const errs = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { const { r, j } = pend.get(m.id); pend.delete(m.id); m.error ? j(new Error(m.error.message)) : r(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? 'exception');
    else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) errs.push(`[${m.params.type}] ` + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errs.push('[log] ' + m.params.entry.text.slice(0, 200));
  };
  const send = (method, params = {}) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params })); return new Promise((r, j) => pend.set(i, { r, j })); };
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.value;
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: MOBILE });
  if (MOBILE) {
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36' });
  }
  if (has('reduced')) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  if (has('real')) args.push('--perf');
  if (has('perf')) {
    await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
    if (!has('real')) { await send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (9e6 / 8), uploadThroughput: (1.5e6 / 8) }); await send('Emulation.setCPUThrottlingRate', { rate: 4 }); }
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lcp = 0; window.__cls = 0; window.__lcpEl = '';
      new PerformanceObserver(l => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = (e.element && (e.element.tagName + '.' + e.element.className)) || e.url || ''; } }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });` });
  }
  if (has('perf')) {
    const runs = Number(opt('runs', '1')), res = [];
    for (let i = 0; i < runs; i++) {
      await send('Page.navigate', { url });
      for (let k = 0; k < 300 && (await ev('document.readyState')) !== 'complete'; k++) await sleep(100);
      await sleep(4000);
      res.push(await ev(`({ lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(3), el: window.__lcpEl, kb: Math.round(performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation')).reduce((a, e) => a + (e.transferSize || 0), 0) / 1024), done: Math.round(Math.max(0, ...performance.getEntriesByType('resource').map((e) => e.responseEnd))) })`));
      await send('Page.navigate', { url: 'about:blank' }); await sleep(300);
    }
    res.forEach((r, i) => console.log(`[perf] ${url}${has('real') ? ' (제한 없음)' : ''} #${i + 1} LCP ${r.lcp} ms · CLS ${r.cls} · 받은 양 ${r.kb} KB · 다 받기 ${r.done} ms · ${r.el}`));
    const med = [...res].sort((a, b) => a.lcp - b.lcp)[Math.floor(res.length / 2)];
    console.log(`[perf] 중앙값 LCP ${med.lcp} ms · CLS ${med.cls}`);
    await end(0);
  }
  if (has('film')) {
    // 대표 장면 첫 그림까지: 페이지를 열고 --idle ms 뒤 장면 칸으로 내려, 실시간 장면이 그려질(fl-on) 때까지 걸린 ms. --slow = 4G 근사·CPU 4배
    if (has('slow')) { await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true }); await send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (9e6 / 8), uploadThroughput: (1.5e6 / 8) }); await send('Emulation.setCPUThrottlingRate', { rate: 4 }); }
    const runs = Number(opt('runs', '1'));
    for (let i = 0; i < runs; i++) {
      await send('Page.navigate', { url });
      for (let k = 0; k < 300 && (await ev('document.readyState')) !== 'complete'; k++) await sleep(100);
      await sleep(Number(opt('idle', '2500')));
      const ms = await ev(`new Promise(r => { const f = document.querySelector('.film-live'); if (!f) return r(-1); scrollTo(0, f.getBoundingClientRect().top + scrollY - 60); const t0 = performance.now();
        const iv = setInterval(() => { if (f.classList.contains('fl-on')) { clearInterval(iv); r(Math.round(performance.now() - t0)); } else if (performance.now() - t0 > 30000) { clearInterval(iv); r(-2); } }, 50); })`);
      console.log(`[film] ${url}${has('slow') ? ' (4G·CPU×4)' : ''} #${i + 1} 장면 칸에 닿고 그려지기까지 ${ms} ms`);
      const flT = await ev('JSON.stringify(globalThis.__flT || null)'); if (flT && flT !== 'null') console.log('   단계(ms): ' + flT);
      if (ms < 0) console.log('   상태: ' + JSON.stringify(await ev(`(() => { const f = document.querySelector('.film-live') || document.querySelector('[data-film]'); return f && { cls: f.className, live: f.dataset.live, kids: [...f.children].map(c => c.tagName + '.' + c.className).join(' | ') }; })()`)) + ' · 콘솔 ' + [...new Set(errs)].slice(0, 6).join(' / '));
      await send('Page.navigate', { url: 'about:blank' }); await sleep(300);
    }
    await end(0);
  }
  await send('Page.navigate', { url });
  for (let i = 0; i < 100 && (await ev('document.readyState')) !== 'complete'; i++) await sleep(100);
  await ev('document.fonts.ready.then(() => 1)');
  await sleep(WAIT);
  const docH = await ev('document.documentElement.scrollHeight');
  // 한 화면씩 내려 지연 그림·등장 연출을 깨운다
  if (has('full') || AT.length) { for (let y = 0; y < docH; y += Math.round(H * 0.8)) { await ev(`scrollTo(0, ${y})`); await sleep(250); } await ev('scrollTo(0, 0)'); await sleep(600); }
  const over = await ev('Math.max(0, document.documentElement.scrollWidth - innerWidth)');
  // 가로 넘침이 있으면 범인(잘리지 않는 조상 아래에서 화면 오른쪽을 넘는 요소)을 적는다
  const culprits = over ? await ev(`(() => { const W = innerWidth, out = []; document.querySelectorAll('body *').forEach(el => { const r = el.getBoundingClientRect(); if (r.right <= W + 1 || !r.width) return;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== 'visible') return; }
    out.push(el.tagName.toLowerCase() + '.' + String(el.className).replace(/\\s+/g, '.') + ' right=' + Math.round(r.right)); }); return out.slice(0, 8); })()`) : [];
  const shot = async (tag, params) => { const r = await send('Page.captureScreenshot', { format: 'png', ...params }); const f = join(OUT, `${NAME}-${tag}.png`); writeFileSync(f, Buffer.from(r.data, 'base64')); console.log('  ' + f); };
  if (has('full')) {
    const h = await ev('document.documentElement.scrollHeight');
    await shot('full', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: h, scale: 1 } });
  } else if (AT.length) {
    for (const y of AT) { await ev(`scrollTo(0, ${y})`); await sleep(WAIT); await shot(String(y), {}); }
  } else await shot('0', {});
  console.log(`[qa] ${url} ${W}×${H}@${DPR}${MOBILE ? ' 휴대폰' : ''} · 높이 ${docH}px · 가로 넘침 ${over}px · 콘솔 오류·경고 ${errs.length}`);
  for (const c of culprits) console.log('   넘침: ' + c);
  for (const e of [...new Set(errs)].slice(0, 12)) console.log('   ' + e);
  await end(0);
} catch (e) { console.error(e); await end(1); }
