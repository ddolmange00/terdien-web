// 영상 렌더용 진입점 — v3 문명 장면(게임 복셀 모델)을 프레임 단위로 그린다
import { createScene } from './civilization';
(window as unknown as { __civ: typeof createScene }).__civ = createScene;
