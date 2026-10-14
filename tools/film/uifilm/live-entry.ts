// 영상 렌더용 진입점 — 사이트의 제품 화면 재생기(src/films/uifilm + 영화 모듈)를 그대로 묶어 렌더러가 장마다 시각을 정해 그리게 한다.
// 묶기: node_modules/.bin/esbuild tools/film/uifilm/live-entry.ts --bundle --format=esm --target=es2022 --outfile=tools/film/uifilm/live.js
// 쪽마다 window.__film 을 앞에서 정한다(<이름>.html). 4:5 썸네일은 window.__tall(가운데 cx 비율)
import { mountBrainstormUi } from '../../../src/films/brainstormui/player';
import { mountChiyuUi } from '../../../src/films/chiyuui/player';
import { mountOpti3d } from '../../../src/films/optiui/player';

const w = window as unknown as { __ready: boolean; __live: unknown; renderAt: (t: number) => Promise<void>; __film?: string; __tall?: boolean; __cx?: number; __narrow?: boolean };
w.__ready = false;
const box = document.getElementById('box') as HTMLElement;
if (w.__tall) {
  const H = innerHeight, W = Math.round((H * 16) / 9), cx = w.__cx ?? 0.5;
  box.style.width = `${W}px`; box.style.height = `${H}px`; box.style.left = `${Math.round(innerWidth / 2 - W * cx)}px`;
}
const M = ({ brainstormui: mountBrainstormUi, chiyuui: mountChiyuUi, opti3d: mountOpti3d } as Record<string, typeof mountBrainstormUi>)[w.__film ?? 'brainstormui'];
const p = await M(box, { narrow: w.__narrow, onLost: () => console.error('lost') });   // __narrow = 휴대폰 카메라 확인용
w.__live = p;
box.querySelectorAll<HTMLElement>('.uf-host').forEach((n) => (n.style.transition = 'none'));
w.renderAt = async (t: number) => { p.seek(t); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
w.__ready = true;
