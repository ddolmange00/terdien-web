// 문명 시뮬레이션 장면의 장·비트 정의 — plan/screens.md §5-7. 서버(문구 DOM)와 클라이언트(렌더)가 같이 쓴다.
export const CIV = {
  chapters: [
    { id: 'CV-1', rail: '정착', copy: '스스로 움직이는 주민', first: 0 },
    { id: 'CV-2', rail: '마을', copy: '경험이 쌓여 자라는 마을', first: 2 },
    { id: 'CV-3', rail: '발견', copy: '해 본 일에서 열리는 기술', first: 4 },
    { id: 'CV-4', rail: '소식', copy: '사람이 직접 나르는 소식', first: 5 },
    { id: 'CV-5', rail: '지구', copy: '-', first: 7 },
    { id: 'CV-6', rail: '우주', copy: '-', first: 8 },
  ],
  // 비트 b 로 들어오는 전환 길이(초). 0 = CV-1a(도착)
  //        1a  1b   2a   2b   3a   4a   4b   5a   6a
  durations: [0, 3.0, 3.0, 2.4, 3.0, 3.0, 2.6, 3.2, 3.6],
};

export default CIV;
