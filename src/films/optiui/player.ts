// OptiFrame 대표 장면 — 실제 앱 화면(HTML) + 3D 칸(three.js)을 다시 지은 제품 영상(src/films/uifilm 재생기). 2026-10-14 다시 만듦(대표님 "AI티", 앱 10-13 CAE 화면 반영).
import { mountUi, type LiveOpts } from '../uifilm/player';
import { createOptiFilm } from './film';
export const mountOpti3d = (root: HTMLElement, opts: LiveOpts) => mountUi(root, opts, createOptiFilm());
