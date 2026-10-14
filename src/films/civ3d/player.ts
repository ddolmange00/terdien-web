// 자율 문명 시뮬레이션 대표 장면 — 실시간(사례 페이지 안에서 그림). 장면 = 기존 홈페이지(v3) 장면 코드(civilization.ts) —
// 게임 코드가 만든 복셀 모델(tools/civ-export)과 실제 지구 고도(ETOPO1), 화면 전체 구도. 실제 게임 화면은 아래 주요 기능에만.
// 차례: 빈 땅 → 첫 집 → 마을 → 창고·운반 → 발견의 나무 → 소식 → (전쟁 비트는 건너뜀, 검은 막) → 지구 위 문명. 발사·우주는 게임에 없어 넣지 않는다(v4 §5-7).
import { mountV3, timeline, type LiveOpts } from '../v3live/player';
import { createScene } from './civilization';
import { CIV } from './civilization.meta';

const D = CIV.durations;
export const TL = timeline(0, [
  ...[1, 2, 3, 4, 5].map((b) => ({ to: b, move: D[b] })),
  { cut: 6.45 },
  { to: 7, move: D[7] * 0.6, hold: 2.6 },
], { lead: 2.6, tail: 1.0 });

export const mountCiv3d = (root: HTMLElement, opts: LiveOpts) =>
  mountV3(root, opts, { create: (c) => createScene(c), keys: TL.keys, dips: TL.dips, dur: TL.dur, fps: 30 });
