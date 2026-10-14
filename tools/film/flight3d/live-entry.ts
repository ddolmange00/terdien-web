// 영상 렌더용 진입점 — 사이트의 실시간 재생기(src/films/flight3d/player.ts)를 그대로 묶어, 렌더러가 장마다 시각을 정해 그리게 한다.
// 대체 영상(WebGL2 없음)·포스터·공유 이미지가 실시간 장면과 똑같아진다.
// 묶기: npx esbuild tools/film/flight3d/live-entry.ts --bundle --format=esm --target=es2022 --outfile=tools/film/flight3d/live.js
import { mountFlight3d } from '../../../src/films/flight3d/player';

const w = window as unknown as { __ready: boolean; __live: unknown; renderAt: (t: number) => Promise<void> };
w.__ready = false;
const mode = String((window as unknown as { __mode?: string }).__mode ?? '') + location.search;
// 썸네일: thumb-wide.html(16:9 포스터)·thumb-tall.html(4:5 목록 썸네일, 대상 가운데) — 덧그림·글 없이 3D 만
if (mode.includes('tall')) (window as unknown as { __flTall?: boolean }).__flTall = true;
const box = document.getElementById('box') as HTMLElement;
const p = await mountFlight3d(box, { inline: true, onLost: () => console.error('context lost') });
w.__live = p;
box.querySelectorAll<HTMLElement>('.fl-gl, .fl-2d, .fl-ov').forEach((n) => (n.style.transition = 'none'));
if (mode.includes('bare')) box.querySelectorAll<HTMLElement>('.fl-2d, .fl-ov').forEach((n) => (n.style.display = 'none'));
w.renderAt = async (t: number) => { p.seek(t); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
w.__ready = true;
