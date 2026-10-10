// 렌더 프레임(out/frames) → 히어로 영상 public/brand/hero-metal.{webm,mp4} + 포스터 jpg.
// 사용: node tools/brand-render/encode.mjs   (render.py 로 0~179 프레임을 다 뽑은 뒤)
// 6초 30fps 반복. 웹 폭 1920(레티나 PC 히어로 실제 표시 폭 ~1800px), 검정 바탕 그대로(사이트가 screen 으로 겹친다).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const IN = 'tools/brand-render/out/frames/%04d.png', OUT = 'public/brand';
const n = fs.readdirSync('tools/brand-render/out/frames').filter(f => f.endsWith('.png')).length;
if (n < 180) throw new Error(`프레임 ${n}/180 — render.py 를 먼저 끝까지`);
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const scale = 'scale=1920:-2:flags=lanczos';
ff('-framerate', '30', '-i', IN, '-vf', `${scale},format=yuv420p`, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', '-an', `${OUT}/hero-metal.webm`);
ff('-framerate', '30', '-i', IN, '-vf', `${scale},format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-profile:v', 'high', '-movflags', '+faststart', '-an', `${OUT}/hero-metal.mp4`);
ff('-i', 'tools/brand-render/out/frames/0000.png', '-vf', scale, '-q:v', '3', `${OUT}/hero-metal.jpg`);
for (const f of ['hero-metal.webm', 'hero-metal.mp4', 'hero-metal.jpg']) console.log(f, Math.round(fs.statSync(`${OUT}/${f}`).size / 1024) + 'KB');
