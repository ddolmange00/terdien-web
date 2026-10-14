// 영상 렌더용 진입점 — 트레이딩 장면 입체판(trading3d.ts)
import { createScene } from './trading3d';
(window as unknown as { __t3d: typeof createScene }).__t3d = createScene;
