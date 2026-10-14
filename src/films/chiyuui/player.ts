// 1인 노무사 마케팅 AI 대표 장면 — 실제 앱 화면을 HTML 로 다시 지은 제품 영상(src/films/uifilm 재생기). 2026-10-14 다시 만듦(대표님 "AI티").
import { mountUi, type LiveOpts } from '../uifilm/player';
import { createChiyuFilm } from './film';
export const mountChiyuUi = (root: HTMLElement, opts: LiveOpts) => mountUi(root, opts, createChiyuFilm());
