// 영상 렌더용 진입점 — v3 장면(노무사 마케팅 순환 · 브레인스토밍 아이디어 지도)을 프레임 단위로 그린다
import { createScene as labor } from './labor-office';
import { createScene as brainstorm } from './brainstorm';
import { createScene as trading } from './trading';
(window as unknown as { __v3: Record<string, typeof labor> }).__v3 = { labor, brainstorm, trading } as unknown as Record<string, typeof labor>;
