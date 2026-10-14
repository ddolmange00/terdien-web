// 비행 장면 계산을 일꾼 스레드에서 — 페이지 스크롤이 멈추지 않게. 결과 배열은 복사 없이 넘긴다.
//  · pre = 대기 표(투과율·다중 산란)·숲 지붕 무늬 — 입력이 없어 자산 받는 동안 미리
//  · gen = 고도·덮개 풀기, 지평선·가림·나무·법선 계산(1~2초)
import { generateRaw, canopyTex, type GenRaw } from './gen';
import { computeTables } from './atmtables';

self.onmessage = (e: MessageEvent<{ k: 'pre' } | { k: 'gen'; d: GenRaw }>) => {
  const post = (v: unknown, transfer: Transferable[]) => (self as unknown as Worker).postMessage(v, transfer);
  if (e.data.k === 'pre') { const t = { ...computeTables(), can: canopyTex() }; post(t, [t.trans.buffer, t.ms.buffer, t.can.canopy.buffer]); return; }
  const g = generateRaw(e.data.d);
  post(g, [g.height.buffer, g.ao.buffer, g.trees.buffer, g.houses.buffer, g.lights.buffer, g.water.buffer, g.lc.buffer, g.nrm!.buffer, g.det!.buffer, ...g.hor.map((m) => m.buffer)]);
};
