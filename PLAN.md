# PLAN — TERDIEN 웹사이트 (열린 작업만)

> 규격 = `~/database/main/instructions/PROJECT_LAYOUT.md` §2. **열린 것만 적는다.** 닫히면 줄을 지우고 [CHANGELOG.md](CHANGELOG.md)에 한 줄.
> 커서(지금·다음) = [aibrain/state/STATUS.md](aibrain/state/STATUS.md) · 완료 = [CHANGELOG.md](CHANGELOG.md) · 목표 = [STRATEGY.md](STRATEGY.md).
> 신설 2026-10-10 (`scripts/new_project.py`).

## 0. 큰 그림 — 무엇을 만들면 끝인가

**최종 완성 형태 (측정 가능)** — [STRATEGY.md §0](STRATEGY.md) 참조. 판정식 3축(전 프로젝트 장면 재생 · 모바일 LCP ≤2.5s+reduced-motion 대체 · 콘텐츠 파일 1개로 프로젝트 추가)은 `가정`.

| ID | 목표 | 완성 기준 (측정식) | 관련 항목 |
|---|---|---|---|
| BP-1 | 트레이딩 장면 예시 | 대표님이 예시 화면을 보고 방향 승인 | S1 |
| BP-2 | 수직 슬라이스 | 디자인 시스템 + 홈 쇼릴 + 트레이딩 페이지가 375/1440 실브라우저에서 동작 | S3 |

## 1. 슬라이스 순서

| # | 슬라이스 | 상태 | 내용 | 승인·전제 |
|---|---|---|---|---|
| S1 | 트레이딩 장면 예시 | 완료(v4) | [docs/prototypes/trading-scene.src.html](docs/prototypes/trading-scene.src.html) — 시나리오 매매·A·B·C 쌓임 반영 | 대표님 확인 |
| S2 | 화면 기능명세서 | v4로 개정 중 | [plan/screens.md](plan/screens.md) v3(스텝 방식, 결정 D-1~D-8)은 2026-10-12 v4로 개정 — 대체 기록 = 명세 부록 B | 대표님 승인 2026-10-10(v3) |
| S3 | R1 | 구현 완료·대표님 확인 대기 | Astro 골격, 토큰, 스텝 컨트롤러, 홈(목록), 전용 페이지, `/work/trading` 15비트 — `npm run build && npm run preview` | 대표님 확인 |
| S4 | 나머지 6개 페이지 + `/how` | v4로 대체 | 장면 구현은 끝났고(STATUS), 실물 중심 개편은 S6~S8로 | — |
| S5 | 검수·배포 | 검수 완료(2026-10-14: 11쪽 × 1440·390, LCP·CLS 실측, 모션 줄이기) · 배포 대기 | 배포 = 대표님 승인. 녹조 = 공개 전 녹조 팀 알림(D-14) |
| S6 | 리디자인 v4.1 설계 | **스타일 프레임 확인 대기** | [plan/screens.md](plan/screens.md) v4.1 — 첫 화면 C 진열 확정(2026-10-12), 사례 = 대표 영상(연출 → 실제 화면) + 주요 기능 실제 화면, TERDIEN GAME = BZZKILL 3D. 시안 [docs/prototypes/redesign-v4/index.html](docs/prototypes/redesign-v4/index.html), 스타일 프레임 도구 `tools/film/*_lookdev.py` | 녹조·트레이딩 스타일 프레임 확인(R4-0b), D-12·D-13 |
| S7 | R4-1 공통·홈·실물 있는 사례 4개 | 구현 완료·대표님 확인 대기(v4.4, 2026-10-14) | MEDIA·FILM·펼침 전환, STEP·실시간 장면 제거, 비행 앱·문명·TERDIEN GAME·OptiFrame | S6 선택 |
| S8 | R4-2·R4-3 대표 영상 제작·나머지 사례 | 트레이딩·녹조·비행 실시간 입체 + 문명 실시간(v3live) 완료. 노무사·브레인스토밍·OptiFrame = 실제 앱 화면을 그대로 다시 지은 제품 영상(`src/films/uifilm`, v4.5 2026-10-14, 대표님 "엉성 · AI티" 반려 뒤 다시) · 비행 헬기 빨강·경로 고침 — 대표님 확인 대기 | 트레이딩(연출 → FIXTURE 실화면)·녹조누리(블렌더 실사 → 실제 화면)·노무사(가림)·브레인스토밍·/how. 렌더는 공유 PC 규칙(D-23) | D-13·D-17·D-18 |

## 9. OWN — 대표님 결정 대기

| ID | 항목 | 내용 |
|---|---|---|
| OWN-1 | **완성 정의** | STRATEGY §0 판정식 3축이 맞는지. |
| OWN-2 | 녹조 수상 문구 | 대회·프로그램 이름과 연도(상장 표기). 없으면 상 이름만 표기 |
