// 장면 코드 지문 — 휴대폰 대체 프레임(public/scenes/seq/<장면>/index.json 의 src)이 지금 코드로 구운 것인지 판별한다.
// 장면 파일 + 메타 + 공용 주석 도구를 합쳐 sha1 앞 12자리.
import fs from 'node:fs';
import crypto from 'node:crypto';
export function sceneHash(name, root = '.') {
  const h = crypto.createHash('sha1');
  for (const f of [`src/scenes/${name}.ts`, `src/scenes/${name}.meta.ts`, 'src/scenes/_annot.ts']) {
    if (fs.existsSync(`${root}/${f}`)) h.update(fs.readFileSync(`${root}/${f}`, 'utf8').replace(/\r\n/g, '\n'));
  }
  return h.digest('hex').slice(0, 12);
}
