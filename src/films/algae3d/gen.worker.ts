// 절차 생성을 일꾼 스레드에서 — 계산(1초 안팎) 동안 페이지 스크롤이 멈추지 않게. 결과 배열은 복사 없이 넘긴다.
import { generate } from './gen';

self.onmessage = (e: MessageEvent<{ maxTrees: number }>) => {
  const g = generate(e.data.maxTrees);
  const transfer = [g.terrain.buffer, g.cls.buffer, g.film.buffer, g.hgrid.buffer, g.hhalf.buffer, g.trees.buffer, g.tcol.buffer, ...g.minis.map((m) => m.buffer)];
  (self as unknown as Worker).postMessage(g, transfer);
};
