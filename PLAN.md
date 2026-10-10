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
| S2 | 화면 기능명세서 | 확정 | [plan/screens.md](plan/screens.md) v3 — 스텝 방식, 전 프로젝트 비트 콘티, 결정 D-1~D-8 기본값 확정 | 대표님 승인 2026-10-10 |
| S3 | R1 | 구현 완료·대표님 확인 대기 | Astro 골격, 토큰, 스텝 컨트롤러, 홈(목록), 전용 페이지, `/work/trading` 15비트 — `npm run build && npm run preview` | 대표님 확인 |
| S4 | 나머지 6개 페이지 + `/how` | 열림 | 자산 수집(게임 녹화·앱 화면) 포함 | S3 승인 |
| S5 | 검수·배포 | 열림 | 375/1440 실브라우저, LCP 실측, reduced-motion | 배포 = 대표님 승인 |

## 9. OWN — 대표님 결정 대기

| ID | 항목 | 내용 |
|---|---|---|
| OWN-1 | **완성 정의** | STRATEGY §0 판정식 3축이 맞는지. |
| OWN-2 | 녹조 수상 문구 | 대회·프로그램 이름과 연도(상장 표기). 없으면 상 이름만 표기 |
