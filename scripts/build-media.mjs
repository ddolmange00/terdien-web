// 매체 짝 파일 굽기 — public/media 의 사진마다 .avif, 영상(H.264 .mp4)마다 .av1.mp4 를 만든다(명세 §4-5: AV1 → H.264 순서, 사진 AVIF + JPEG).
// Media.astro 는 짝 파일이 있으면 <source> 로 먼저 내보내고, 없으면 원본만 쓴다. 원본보다 새 짝 파일이 있으면 건너뛴다.
// 공유 PC: 인코더 스레드를 줄여 다른 세션 작업을 밀어내지 않는다(LP 환경변수, 기본 4).
//   npm run media            # 없는 것만
//   FORCE=1 npm run media    # 전부 다시
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DIR = 'public/media';
const LP = process.env.LP || '4';
const force = process.env.FORCE === '1';
const kb = f => Math.round(fs.statSync(f).size / 1024);
const fresh = (src, out) => !force && fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(src).mtimeMs;
// 짝이 원본보다 커서 뺀 파일은 기록해 두고(원본이 바뀌기 전까지) 다시 굽지 않는다 — 기록은 배포에 안 섞이게 data/ 에
const SKIP = 'data/film/.media-skip.json';
const skip = (() => { try { return JSON.parse(fs.readFileSync(SKIP, 'utf8')); } catch { return {}; } })();
const skipped = src => !force && skip[src] === fs.statSync(src).mtimeMs;
const markSkip = src => { skip[src] = fs.statSync(src).mtimeMs; fs.mkdirSync(path.dirname(SKIP), { recursive: true }); fs.writeFileSync(SKIP, JSON.stringify(skip, null, 1)); };
const run = args => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, SVT_LOG: '1' } });
  if (r.status !== 0) throw new Error('ffmpeg 실패: ' + args.join(' '));
};
let n = 0, before = 0, after = 0;
for (const name of fs.readdirSync(DIR).sort()) {
  const src = path.join(DIR, name);
  if (/\.(jpe?g|png)$/i.test(name)) {
    const out = src.replace(/\.(jpe?g|png)$/i, '.avif');
    if (fresh(src, out) || skipped(src)) continue;
    // 사진: AV1 정지 화상. crf 30 = 사진·화면 글자가 무르지 않는 선(실측으로 고름)
    run(['-i', src, '-c:v', 'libaom-av1', '-still-picture', '1', '-crf', '30', '-b:v', '0', '-cpu-used', '4', '-row-mt', '1', '-threads', LP, '-pix_fmt', 'yuv420p', '-frames:v', '1', out]);
    if (kb(out) >= kb(src)) { fs.rmSync(out); markSkip(src); console.log(`  ${name}: AVIF가 더 커서 뺌`); continue; }
    console.log(`  ${name}: ${kb(src)} → ${kb(out)} KB (avif)`); n++; before += kb(src); after += kb(out);
  } else if (/\.mp4$/i.test(name) && !/\.av1\.mp4$/i.test(name)) {
    const out = src.replace(/\.mp4$/i, '.av1.mp4');
    if (fresh(src, out) || skipped(src)) continue;
    // 영상: SVT-AV1, 소리 없음, 반복 재생용 키프레임 4초, faststart
    run(['-i', src, '-an', '-c:v', 'libsvtav1', '-preset', '6', '-crf', '34', '-g', '120', '-pix_fmt', 'yuv420p', '-svtav1-params', `lp=${LP}`, '-movflags', '+faststart', out]);
    if (kb(out) >= kb(src)) { fs.rmSync(out); markSkip(src); console.log(`  ${name}: AV1이 더 커서 뺌`); continue; }
    console.log(`  ${name}: ${kb(src)} → ${kb(out)} KB (av1)`); n++; before += kb(src); after += kb(out);
  }
}
console.log(n ? `[매체] ${n}개 · ${before} → ${after} KB` : '[매체] 새로 구울 것 없음');
