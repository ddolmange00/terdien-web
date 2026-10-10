// 한 번에: 빌드 → dist 를 내부 서버(Range 지원)로 띄움 → 휴대폰 대체 프레임 굽기(--posters 면 포스터·미리보기도) → 서버 종료.
// 사용: npm run capture   ·   ONLY=trading,algae npm run capture   ·   npm run capture:posters
// Playwright: 환경변수 PLAYWRIGHT_MJS(index.mjs 경로) → 없으면 이 PC 의 공용 설치본 → 없으면 'playwright' 패키지
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
const PORT = 4399, DIST = 'dist';
const known = 'C:/Users/ddolm/orca/workspaces/control/kelpie/gpt-6/web/node_modules/playwright/index.mjs';
const pw = process.env.PLAYWRIGHT_MJS || (fs.existsSync(known) ? known : '');
execSync('npx astro build', { stdio: 'inherit' });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.gz': 'application/gzip' };
const server = http.createServer((req, res) => {
  let f = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  const size = fs.statSync(f).size, type = types[path.extname(f)] || 'application/octet-stream', m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  if (m) { const s = m[1] ? +m[1] : 0, e = m[2] ? +m[2] : size - 1; res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${s}-${e}/${size}`, 'Content-Length': e - s + 1 }); fs.createReadStream(f, { start: s, end: e }).pipe(res); }
  else { res.writeHead(200, { 'Content-Type': type, 'Content-Length': size }); fs.createReadStream(f).pipe(res); }
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const base = `http://127.0.0.1:${PORT}`, args = pw ? [base, pw] : [base];
// 굽기는 따로 띄운 프로세스로(같은 프로세스에서 동기로 돌리면 이 서버가 멈춘다)
const run = (script) => new Promise((ok, no) => spawn('node', [script, ...args], { stdio: 'inherit', env: process.env }).on('exit', c => (c ? no(new Error(`${script} 실패(${c})`)) : ok())));
try {
  await run('scripts/capture-mobile-seq.mjs');
  if (process.argv.includes('--posters')) await run('scripts/capture-posters.mjs');
} finally { server.close(); }
