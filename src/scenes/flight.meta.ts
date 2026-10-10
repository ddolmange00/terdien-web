// 비행 기록 앱 장면의 장·비트 정의 — plan/screens.md §5-6. 서버(문구 DOM)와 클라이언트(렌더)가 같이 쓴다.
export const FLIGHT = {
  chapters: [
    { id: 'FL-1', rail: '시동', copy: '-', first: 0 },
    { id: 'FL-2', rail: '비행', copy: '-', first: 3 },
    { id: 'FL-3', rail: '일몰', copy: '-', first: 5 },
    { id: 'FL-4', rail: '주변', copy: '-', first: 6 },
    { id: 'FL-5', rail: '착륙', copy: '-', first: 7 },
  ],
  // 비트 b 로 들어오는 전환 길이(초). 0 = FL-1a(도착)
  //        1a  1b   1c   2a   2b   3a   4a   5a   5b
  durations: [0, 2.4, 2.4, 3.2, 2.6, 3.2, 2.4, 2.4, 2.8],
};

export default FLIGHT;
