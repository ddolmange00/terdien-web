// 배포 전 검사(dist 기준) — npm run check / 배포 때는 --strict(하나라도 걸리면 배포 중단).
//  1. 페이지가 가리키는 파일(src·srcset·poster·href·og:image)이 dist 에 모두 있는지
//  2. 사이트 안 링크(/work/...·/how·/#...)가 실제 페이지로 가는지
//  3. 공개본에 남으면 안 되는 표기: 녹화 예정 · 장면 캡처 · 영상 제작 전 · 시안 · TODO
//  4. 페이지마다 제목·설명·대표 이미지(og:image)·canonical 이 있는지
//  5. 매체 한 파일 25MiB 이하(Cloudflare 정적 자산 한도)
import fs from 'node:fs';
import path from 'node:path';

const DIST = 'dist';
const strict = process.argv.includes('--strict');
const problems = [], notes = [];
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(DIST);
const htmls = files.filter(f => f.endsWith('.html'));
const exists = u => {
  const clean = decodeURI(u.split('#')[0].split('?')[0]);
  if (!clean || clean === '/') return fs.existsSync(path.join(DIST, 'index.html'));
  const p = path.join(DIST, clean);
  return fs.existsSync(p) && fs.statSync(p).isFile() || fs.existsSync(path.join(p, 'index.html')) || fs.existsSync(p + '.html');
};
const BANNED = [/녹화 예정/, /장면 캡처/, /영상 제작 전/, /시안/, /TODO/i, /lorem/i];

for (const f of htmls) {
  const page = '/' + path.relative(DIST, f).replace(/\\/g, '/').replace(/index\.html$/, '').replace(/\.html$/, '');
  const html = fs.readFileSync(f, 'utf8');
  if (/<meta http-equiv="refresh"/i.test(html)) continue;   // 넘겨 주기 페이지(/work → /#work)
  const refs = new Set();
  for (const m of html.matchAll(/\s(?:src|poster|href)="([^"]+)"/g)) refs.add(m[1]);
  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) m[1].split(',').forEach(s => refs.add(s.trim().split(/\s+/)[0]));
  for (const m of html.matchAll(/url\((\/[^)]+)\)/g)) refs.add(m[1]);
  for (const r of refs) {
    if (/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(r)) continue;
    if (!r.startsWith('/')) { problems.push(`${page}: 상대 경로 ${r}`); continue; }
    if (!exists(r)) problems.push(`${page}: 없는 파일·페이지 ${r}`);
  }
  const og = /<meta property="og:image" content="https:\/\/terdien\.com(\/[^"]+)"/.exec(html);
  if (!og) problems.push(`${page}: og:image 없음`);
  else if (!exists(og[1])) problems.push(`${page}: og:image 파일 없음 ${og[1]}`);
  if (!/<title>[^<]+<\/title>/.test(html)) problems.push(`${page}: 제목 없음`);
  if (!/<meta name="description" content="[^"]{20,}"/.test(html)) problems.push(`${page}: 설명 없음·너무 짧음`);
  if (!/<link rel="canonical"/.test(html)) problems.push(`${page}: canonical 없음`);
  const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ');
  for (const b of BANNED) if (b.test(text)) problems.push(`${page}: 공개본에 남으면 안 되는 표기 '${b.source}'`);
}
// 어느 페이지도 가리키지 않는 매체(지난 판의 남은 파일) — 배포 용량만 차지한다
const used = new Set();
for (const f of htmls) for (const m of fs.readFileSync(f, 'utf8').matchAll(/\/media\/[^"'\s),]+/g)) used.add(m[0]);
const unused = files.filter(f => f.includes(path.join(DIST, 'media'))).map(f => '/' + path.relative(DIST, f).split(path.sep).join('/')).filter(u => !used.has(u));
if (unused.length) notes.push(`참조 없는 매체 ${unused.length}개: ${unused.join(', ')}`);
for (const f of files.filter(f => /\.(mp4|webm|jpg|jpeg|png|avif|webp)$/i.test(f))) {
  const mb = fs.statSync(f).size / 1048576;
  if (mb > 25) problems.push(`${f}: ${mb.toFixed(1)}MiB — 25MiB 한도 초과`);
  else if (mb > 8) notes.push(`${f}: ${mb.toFixed(1)}MiB(큼)`);
}
const total = files.reduce((s, f) => s + fs.statSync(f).size, 0) / 1048576;
console.log(`[검사] 페이지 ${htmls.length}개 · 파일 ${files.length}개 · ${total.toFixed(1)}MiB`);
notes.forEach(n => console.log('  참고 ' + n));
if (problems.length) {
  console.log(`[검사] 문제 ${problems.length}건`);
  problems.forEach(p => console.log('  ✗ ' + p));
  if (strict) process.exit(1);
} else console.log('[검사] 문제 없음');
