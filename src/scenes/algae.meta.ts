// 녹조 탐지 장면의 장·비트 정의 — plan/screens.md §5-5. 서버(문구 DOM)와 클라이언트(렌더)가 같이 쓴다.
export const ALGAE = {
  chapters: [
    { id: 'AL-1', rail: '촬영', copy: '드론이 저수지 전역을 촬영하면', first: 0 },
    { id: 'AL-2', rail: '처리', copy: '촬영된 사진을 합치고', first: 2 },
    { id: 'AL-3', rail: '탐지', copy: '학습된 AI 모델이 녹조 분포를 그리고', first: 4 },
    { id: 'AL-4', rail: '분포도', copy: '전체 구역에 녹조 분포 정보를 표시합니다', first: 6 },
    { id: 'AL-5', rail: '데이터', copy: '-', first: 8 },
  ],
  // 비트 b 로 들어오는 전환 길이(초). 0 = AL-1a(도착)
  //        1a  1b   2a   2b   3a   3b   4a   4b   5a   5b
  durations: [0, 3.2, 2.6, 2.6, 2.6, 2.4, 2.4, 2.0, 2.6, 2.8],
};

export default ALGAE;
