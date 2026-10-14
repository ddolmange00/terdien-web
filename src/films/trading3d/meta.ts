// 트레이딩 장면의 장·비트 정의 — plan/screens.md §5-4. 서버(문구 DOM)와 클라이언트(렌더)가 같이 쓴다.
export const TRADING = {
  chapters: [
    { id: 'TR-1', rail: '수집', copy: '데이터 실시간 수집', first: 0 },
    { id: 'TR-2', rail: '스캔', copy: '종목 스캔', first: 3 },
    { id: 'TR-3', rail: '시나리오 생성', copy: '시나리오 생성', first: 8 },
    { id: 'TR-4', rail: '매매', copy: '시나리오에 따른 매매', first: 11 },
    { id: 'TR-5', rail: '24h 연속', copy: '24시간 자동매매', first: 14 },
  ],
  // 비트 b 로 들어오는 전환 길이(초). 0 = TR-1a(도착)
  //        1a  1b   1c   2a   2b   2c   2d   2e   3a   3b   3c   4a   4b   4c   5a
  durations: [0, 2.8, 2.6, 2.4, 2.2, 2.6, 2.8, 2.6, 2.2, 2.8, 1.8, 3.2, 2.4, 2.8, 3.0],
  summary: { text: '국내·미국 주식과 코인을 하루 24시간 운용하는 자동매매 엔진', features: ['세 시장을 같은 기준으로 실시간 스캔', '후보마다 시나리오를 먼저 세우고 그대로 매매', '시장이 바뀌어도 끊기지 않는 24시간 운용'] },
};

export default TRADING;
