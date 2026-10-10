// Pretendard Variable 동적 서브셋(SIL OFL 1.1)을 public/fonts/pretendard 로 받는다. 한 번 받아 커밋한다.
import fs from 'node:fs/promises';
import path from 'node:path';

const VER = '1.3.9';
const BASE = `https://cdn.jsdelivr.net/npm/pretendard@${VER}/dist/web/variable/`;
const OUT = path.resolve('public/fonts/pretendard');
await fs.mkdir(path.join(OUT, 'woff2'), { recursive: true });

const css = await (await fetch(BASE + 'pretendardvariable-dynamic-subset.css')).text();
const urls = [...css.matchAll(/url\(\.\/woff2-dynamic-subset\/([^)]+)\)/g)].map(m => m[1]);
let bytes = 0;
for (const name of urls) {
  const buf = Buffer.from(await (await fetch(BASE + 'woff2-dynamic-subset/' + name)).arrayBuffer());
  if (buf.subarray(0, 4).toString('latin1') !== 'wOF2') throw new Error('not woff2: ' + name);
  await fs.writeFile(path.join(OUT, 'woff2', name), buf);
  bytes += buf.length;
}
await fs.writeFile(path.join(OUT, 'pretendard.css'), css.replaceAll('./woff2-dynamic-subset/', './woff2/'));
console.log(`files=${urls.length} bytes=${bytes}`);
