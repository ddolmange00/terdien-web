// 비행 대표 장면 시간표 — 실시간 재생기·대체 영상 렌더가 같이 쓴다.
// 기존 홈페이지 비트 9개(시동 → 비행 → 일몰 → 주변 → 착륙) 그대로. 전환 ×1.3, 비트마다 1.1초 머묾(트레이딩·녹조 승인 속도),
// 이륙(헬기가 떠서 제자리 비행 후 앞으로 나가는 실제 움직임)과 착륙 접근은 길게.

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
//                 1a   1b   1c   2a   2b   3a   4a   5a   5b
const BASE = [0, 3.4, 6.6, 5.2, 4.2, 5.6, 4.8, 6.6, 3.8];   // 먼 이동(비행 시작·능선 착륙·떠오름·귀환)은 조금 길게
export const DURS = BASE.map((d) => d * 1.3);
export const HOLD = 1.1, FIRST = 3.6, LAST = 3.0;
export const T: number[][] = [];
{ let acc = FIRST; for (let b = 1; b < DURS.length; b++) { T[b] = [acc, acc + DURS[b]]; acc += DURS[b] + HOLD; } }
export const T_END = T[DURS.length - 1][1] + LAST;
export const DUR = T_END + 0.6;
// 비트 위치: 정수 = 멈춘 화면, 소수 = 전환 중. 이륙·착륙 전환은 움직임을 장면이 직접 짜므로 선형.
// 나머지는 부드러운 들고 남(smootherstep, 가운데 기울기 1.9) — 이 장면은 카메라가 수 km 를 옮겨 가므로 녹조·트레이딩의 ease.move(가운데 4.2)보다 순하게
const soft = (k: number) => k * k * k * (k * (k * 6 - 15) + 10);
export function POS(t: number) {
  for (let b = DURS.length - 1; b >= 1; b--) {
    const [a, e] = T[b];
    if (t >= a) { if (t >= e) return b; const k = clamp01((t - a) / (e - a)); return (b - 1) + (b === 2 || b === 7 ? k : soft(k)); }
  }
  return 0;
}
export const CH = [
  { b: 0, no: '01', t: '시동', d: '시동 버튼 한 번에 비행시간이 흐르기 시작한다' },
  { b: 2, no: '02', t: '비행', d: 'GPS 궤적이 실제 지형 위에 그려지고 거리가 쌓인다' },
  { b: 5, no: '03', t: '일몰', d: '해가 지는 순간부터 야간 비행시간으로 저절로 나뉜다' },
  { b: 6, no: '04', t: '주변', d: '주변 헬기장·산 정상까지 방향과 거리를 바로 본다' },
  { b: 7, no: '05', t: '착륙', d: '시동을 끄면 이번 비행이 기록으로 저장된다' },
];
export const chStart = (c: { b: number }) => (c.b === 0 ? 0 : T[c.b][0]);
