// 녹조누리 대표 장면 시간표 — 실시간 재생기·영상 렌더가 같이 쓴다.
// 기존 홈페이지 비트(10개) 그대로, 측량(드론 촬영)은 12초로 길게, 나머지 전환 ×1.3, 비트마다 1.1초 머묾(트레이딩 승인 속도).
import { ease } from './motion';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
//                  1a  1b    2a   2b   3a   3b   4a   4b   5a   5b
const BASE = [0, 12.0, 3.6, 3.6, 3.6, 3.2, 3.4, 2.8, 3.4, 3.8];
export const DURS = BASE.map((d, i) => (i <= 1 ? d : d * 1.3));
export const HOLD = 1.1, FIRST = 3.6, LAST = 3.0;
export const T: number[][] = [];
{ let acc = FIRST; for (let b = 1; b < DURS.length; b++) { T[b] = [acc, acc + DURS[b]]; acc += DURS[b] + HOLD; } }
// 끝 = 정보 페이지에서 머문 뒤 검은 막으로 접고 처음부터(실제 화면은 장면에 넣지 않는다 — 사례 페이지 아래 '주요 기능'에)
export const T_END = T[DURS.length - 1][1] + LAST;
export const DUR = T_END + 0.6;
// 비트 위치: 정수 = 멈춘 화면, 소수 = 전환 중. 측량(1b)은 선형(드론 속도는 장면이 정한다), 나머지는 부드럽게 들고 나는 곡선
export function POS(t: number) {
  for (let b = DURS.length - 1; b >= 1; b--) {
    const [a, e] = T[b];
    if (t >= a) { if (t >= e) return b; const k = clamp01((t - a) / (e - a)); return (b - 1) + (b === 1 ? k : ease.move(k)); }
  }
  return 0;
}
export const CH = [
  { b: 0, no: '01', t: '촬영', d: '드론이 수면 위를 지그재그로 날며 빠짐없이 찍는다' },
  { b: 2, no: '02', t: '처리', d: '찍은 사진을 맞물려 한 장의 지도로' },
  { b: 4, no: '03', t: '탐지', d: 'AI 모델이 녹조 분포와 짙기를 그린다' },
  { b: 6, no: '04', t: '분포도', d: '짙은 구역부터 출동 순서를 매긴다' },
  { b: 8, no: '05', t: '기록', d: '날짜별 지도가 쌓여 변화를 추적한다' },
];
export const chStart = (c: { b: number }) => (c.b === 0 ? 0 : T[c.b][0]);
