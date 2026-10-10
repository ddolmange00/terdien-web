// 배포 전 확인: 휴대폰 대체 프레임이 지금 장면 코드로 구운 것인지. 다르면 경고(배포는 막지 않는다 — 실시간이 기본이고 프레임은 대체용).
// --strict 면 다를 때 실패. 다시 굽기: npm run capture (일부만: ONLY=trading,algae npm run capture)
import fs from 'node:fs';
import { sceneHash } from './scene-hash.mjs';
const dir = 'public/scenes/seq', stale = [];
for (const name of fs.readdirSync(dir).filter(n => fs.existsSync(`${dir}/${n}/index.json`))) {
  const idx = JSON.parse(fs.readFileSync(`${dir}/${name}/index.json`, 'utf8'));
  if (idx.src !== sceneHash(name)) stale.push(name);
}
if (stale.length) {
  console.warn(`[휴대폰 대체 프레임] 장면 코드가 바뀐 뒤 다시 굽지 않음: ${stale.join(', ')}\n  → ONLY=${stale.join(',')} npm run capture`);
  if (process.argv.includes('--strict')) process.exit(1);
} else console.log('[휴대폰 대체 프레임] 모두 최신');
