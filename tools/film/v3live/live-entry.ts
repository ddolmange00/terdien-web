// 영상 렌더용 진입점 — 사이트의 v3 실시간 재생기(src/films/v3live, 장면 = civ3d — 노무사·브레인스토밍은 2026-10-14 제품 화면 영상(tools/film/uifilm)으로 바뀜)를 그대로 묶어
// 렌더러가 장마다 시각을 정해 그리게 한다(포스터·썸네일·대체 영상 = 실시간과 같은 그림).
// 묶기: node_modules/.bin/esbuild tools/film/v3live/live-entry.ts --bundle --format=esm --target=es2022 --outfile=tools/film/v3live/live.js
// 쪽: civ3d.html · civ3d-tall.html — tall = 4:5(1080×1350) 썸네일: 16:9 무대를 칸 높이에 맞춰 그리고 가운데를 자른다
import { mountCiv3d } from '../../../src/films/civ3d/player';

const w = window as unknown as { __ready: boolean; __live: unknown; renderAt: (t: number) => Promise<void>; __civBase?: string };
w.__ready = false;
const q = new URLSearchParams(location.search);
const cfg = window as unknown as { __film?: string; __tall?: boolean; __cx?: number };   // 렌더러는 파일 경로만 받으므로 쪽마다 앞에서 정한다
const name = cfg.__film ?? q.get('film') ?? 'civ3d';
w.__civBase = '../../../public/films/civ/';
const box = document.getElementById('box') as HTMLElement;
if (cfg.__tall || q.has('tall')) {
  // 4:5 칸: 16:9 무대를 칸 높이에 맞춘 폭으로 두고 가운데(또는 cx 비율)를 보인다
  const H = innerHeight, W = Math.round((H * 16) / 9), cx = cfg.__cx ?? Number(q.get('cx') ?? 0.5);
  box.style.width = `${W}px`; box.style.height = `${H}px`; box.style.left = `${Math.round(innerWidth / 2 - W * cx)}px`;
}
const M = ({ civ3d: mountCiv3d } as Record<string, typeof mountCiv3d>)[name]!;
const p = await M(box, { onLost: () => console.error('context lost') });
w.__live = p;
box.querySelectorAll<HTMLElement>('.v3-cv').forEach((n) => (n.style.transition = 'none'));
w.renderAt = async (t: number) => { p.seek(t); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
w.__ready = true;
