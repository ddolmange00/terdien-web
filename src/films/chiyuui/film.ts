// 1인 노무사 마케팅 AI 대표 장면 — 실제 앱(orca/sosanggongin 데스크톱 앱, Electron + React) 화면을 HTML 로 그대로 다시 지은 제품 영상.
// 색·글자·배치·문구 = 앱 소스(tokens.css · shell.css · work.css · marketing.css · ads.css · analytics.css · App.tsx · adSetup.tsx · adDashboard.tsx · analysisPages.tsx) 그대로.
// 동작도 앱 그대로: 광고 문구는 화면이 글자 수만 보고, 금지 표현은 '만들기 → 확인창 → 엔진'에서 막힌다(adaccount.check_copy 의 실제 문장).
// 앱에 없는 것(알림 토스트 등)은 그리지 않는다.
// 안전선(AGENTS · D-18): 사무소 이름·로고·주소·도메인, 고객 실명·전화, 사무소의 실측 키워드·단가, 사무소 전략(직종 × 질병 검색어)은 쓰지 않는다 —
// 브랜드 자리는 '1인 노무사 사무소', 이름은 가림(김○○), 검색어·수치는 지어낸 시연 데이터.
// 카메라: 넓게(앱 전체) ↔ 작업 칸(왼쪽 메뉴·머리줄·바닥줄을 완전히 뺀 화면) 두 가지로 멈추고, 좁은 화면(휴대폰)은 읽을 곳만 가까이 잡는 열쇠를 따로 쓴다.
import { clamp01, lerp, seg, soft, outExpo, camAt, camCss, clampCam, typed, ptrAt, type CamKey, type PtrKey, type UiFilm } from '../uifilm/player';

// ---------- 앱 토큰(tokens.css + shell 최종값) ----------
const K = {
  surface: '#ffffff', sunk: '#f3f8f9', bg: '#f4f5f5', ink: '#111417', inkStrong: '#03171a', muted: '#505e60', subtle: '#667375', divider: '#dfe6e7', line: '#cdd6d8', control: '#889597',
  accent: '#00656d', accentStrong: '#004e55', accentSoft: '#dff5f7', hover: '#eef5f6',
  danger: '#ac312c', dangerSoft: '#ffe9e6', warn: '#885300', warnSoft: '#fff0d4', ok: '#226d3d', okSoft: '#e2f7e7',
  side: '#0f2b2f',
};
const SANS = "'Pretendard Variable', Pretendard, -apple-system, 'Segoe UI', system-ui, sans-serif";
const MONO = "'Geist Mono', ui-monospace, monospace";
const W = 1440, H = 810;
// ---------- 시간표(초) — 화면 전환 = 누른 직후. 화면 안의 시각은 그 화면 시작에서 잰다 ----------
const T_AD = 11.5, T_DASH = 24.8, T_INQ = 30.4, T_BIZ = 37.7, T_SUM = 42.8, DUR = 48;

// ---------- 시연 데이터(지어낸 값) ----------
// [키워드, 아래 줄, 월 검색량, 의도, 경쟁, 진입가, 기회 점수, 등급, 채널, 다음 행동]
const KW: [string, string, string, string, string, string, number, string, string, string][] = [
  ['어깨 회전근개 산재 불승인', '근골격계 · 어깨', '1,240', '최우선', '중간', '1,180원', 91, 'S', '광고+글', '광고그룹에 넣기'],
  ['산재 재심사 청구 방법', '불복 · 재심사', '2,860', '최우선', '높음', '2,040원', 88, 'S', '광고로 산다', '입찰가 정하기'],
  ['산재 요양급여 신청 서류', '신청 · 서류', '610', '실행', '낮음', '640원', 84, 'A', '광고+글', '광고그룹에 넣기'],
  ['소음성 난청 산재 신청', '난청 · 신청', '1,980', '실행', '중간', '1,320원', 82, 'A', '광고로 산다', '입찰가 정하기'],
  ['퇴근길 교통사고 산재', '업무상 사고 · 출퇴근', '3,410', '실행', '높음', '2,610원', 77, 'A', '글로 먹는다', '블로그 글감'],
  ['업무상 질병 판정위원회', '판정 · 절차', '420', '실행', '낮음', '520원', 76, 'A', '광고+글', '광고그룹에 넣기'],
  ['진폐 장해등급 재판정', '진폐 · 장해', '330', '최우선', '낮음', '480원', 74, 'B', '글로 먹는다', '지식iN 답변'],
  ['산재 평균임금 정정', '보상 · 평균임금', '880', '정보탐색', '중간', '910원', 69, 'B', '글로 먹는다', '블로그 글감'],
  ['근골격계 질환 산재 기준', '근골격계', '5,120', '정보탐색', '높음', '3,050원', 63, 'B', '글로 먹는다', '블로그 글감'],
  ['산재 휴업급여 계산', '보상 · 휴업급여', '6,740', '정보탐색', '높음', '1,870원', 58, 'C', '손대지 않는다', '—'],
];
// [문의자, 개요, 직종, 유입, 유입 상세, 단계, 문의일, 경과]
const INQ: [string, string, string, string, string, string, string, string][] = [
  ['박○○', '근골격계 · 허리', '돌봄', '온라인', '블로그 글', '상담 완료', '10월 12일', '2일 지남'],
  ['최○○', '소음성 난청', '제조', '지인소개', '—', '착수 검토', '10월 11일', '3일 넘게 지남'],
  ['정○○', '업무상 사고', '배달', '플레이스', '지도 검색', '새 문의', '10월 10일', '3일 넘게 지남'],
  ['윤○○', '진폐', '광업', '홍보', '현수막', '미착수', '10월 8일', '3일 넘게 지남'],
];
// 매체별 — [매체, 지출, 문의, 착수]
const CHAN: [string, number, number, number][] = [['검색광고', 384200, 7, 3], ['블로그 글', 0, 3, 1], ['플레이스', 120000, 2, 1], ['지식iN', 0, 1, 0], ['현수막', 641800, 0, 0]];
const GROUP = '산재_불승인_재심사';
// 광고 문구: 결과를 약속하는 말을 썼다가 → 엔진이 막음 → 지우고 바른 문구
const BAD = '산재 불승인 100% 승인', KEEP = '산재 불승인 ', GOOD = '산재 불승인 재심사 상담', DESC = '근골격계·난청·진폐 산재, 접수부터 결과까지 함께 준비합니다';
const ENGINE_NO = `문구 규칙에 걸립니다 — 「${BAD}」 제목 — 단정·보장: '100%'`;   // adaccount.py: GuardFailed("문구 규칙에 걸립니다 — 「제목」 why")

const CSS = `
.cy { position:absolute; inset:0; display:grid; grid-template-columns:232px 1fr; background:${K.bg}; font-family:${SANS}; font-size:13.125px; font-weight:450; letter-spacing:-.006em; color:${K.ink}; -webkit-font-smoothing:antialiased; overflow:hidden; }
.cy * { box-sizing:border-box; }
.cy b { font-weight:700; }
.cy-side { background:${K.side}; border-right:1px solid #ffffff17; box-shadow:8px 0 28px #0a1e1914; display:flex; flex-direction:column; position:relative; z-index:3; }
.cy-brand { height:74px; display:flex; flex-direction:column; justify-content:center; padding:0 14px 0 18px; border-bottom:1px solid #ffffff14; }
.cy-brand b { color:#f4faf8; font:720 15px ${SANS}; letter-spacing:-.02em; }
.cy-brand small { color:#89a59d; font:600 11px ${SANS}; margin-top:2px; }
.cy-nav { padding:15px 10px 0; flex:1; }
.cy-grp { margin-bottom:16px; }
.cy-grp > span { display:block; font:680 11px ${SANS}; color:#89a59d; padding:5px 11px 7px; }
.cy-it { position:relative; display:grid; grid-template-columns:22px 1fr 8px; align-items:center; gap:10px; min-height:43px; padding:0 11px; margin:2px 0; border-radius:11px; color:#bdcec9; font:610 13px ${SANS}; }
.cy-it svg { width:18px; height:18px; stroke:#89a79f; fill:none; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
.cy-it.on { background:#64cdb424; box-shadow:inset 0 0 0 1px #89deca1f; color:#fff; }
.cy-it.on svg { stroke:#77d7c0; }
.cy-it.on::before { content:''; position:absolute; left:-10px; top:5px; bottom:5px; width:3px; border-radius:0 4px 4px 0; background:#69cdb6; }
.cy-it.on::after { content:''; justify-self:end; width:5px; height:5px; border-radius:50%; background:#79dbc4; box-shadow:0 0 0 4px #79dbc414; }
.cy-it.hov { background:#ffffff13; color:#e6efec; }
.cy-vault { min-height:70px; padding:14px 16px; background:#0414102e; border-top:1px solid #ffffff14; display:grid; grid-template-columns:8px 1fr; gap:4px 10px; align-items:center; }
.cy-vault i { width:8px; height:8px; border-radius:50%; background:#70d7ad; box-shadow:0 0 0 4px #70d7ad22; }
.cy-vault b { font:680 12px ${SANS}; color:#f4faf8; } .cy-vault small { grid-column:2; font:400 11px ${SANS}; color:#96afa8; }
.cy-ws { display:grid; grid-template-rows:48px 1fr 28px; min-width:0; position:relative; }
.cy-top { display:flex; align-items:center; gap:10px; padding:0 28px; background:rgb(249 251 250 / .92); border-bottom:1px solid rgb(188 201 196 / .7); }
.cy-top .db { width:18px; height:18px; stroke:${K.accent}; fill:none; stroke-width:2; }
.cy-badge { font:700 11px ${SANS}; color:${K.ok}; background:#e7f4ef; border:1px solid #b9dcd3; border-radius:7px; padding:4px 8px; }
.cy-prof { margin-left:auto; display:flex; align-items:center; gap:10px; padding-left:18px; border-left:1px solid ${K.divider}; height:30px; }
.cy-av { width:34px; height:34px; border-radius:10px; background:#a84f46; color:#fff; display:grid; place-items:center; font:750 13px ${SANS}; }
.cy-prof b { display:block; font:720 13px ${SANS}; } .cy-prof small { font:400 11.5px ${SANS}; color:${K.subtle}; }
.cy-foot { display:flex; align-items:center; gap:18px; padding:0 34px; background:#f9fbfabd; border-top:1px solid #becac5b3; font:400 11px ${SANS}; color:${K.subtle}; }
.cy-foot b { margin-left:auto; color:${K.accentStrong}; font-weight:720; }
.cy-body { position:relative; overflow:hidden; }
.cy-scr, .cy-view { position:absolute; inset:0; overflow:hidden; }
.cy-pg { padding:20px 34px 24px; }
.cy-ptitle { display:flex; align-items:flex-end; gap:16px; padding-bottom:18px; margin-bottom:18px; border-bottom:1px solid #becac5db; }
.cy-ptitle h1 { margin:0; font:760 24px/1.2 ${SANS}; letter-spacing:-.03em; color:${K.inkStrong}; }
.cy-ptitle p { margin:7px 0 0; font:400 13.5px ${SANS}; color:${K.muted}; }
.cy-ptitle .acts { margin-left:auto; display:flex; gap:8px; align-items:center; }
.cy-back { display:flex; align-items:center; gap:4px; font:650 12px ${SANS}; color:${K.muted}; margin-bottom:8px; }
.cy-btn { display:inline-flex; align-items:center; justify-content:center; gap:7px; min-height:36px; padding:0 14px; border-radius:4px; font:700 13px ${SANS}; border:1px solid transparent; white-space:nowrap; }
.cy-btn.pri { background:${K.accent}; color:#fff; } .cy-btn.pri.hov { background:${K.accentStrong}; box-shadow:0 7px 16px #05645426; }
.cy-btn.sec { color:#29403a; border-color:${K.line}; background:#fffffff0; } .cy-btn.sec.hov { background:${K.sunk}; border-color:#9db4ae; }
.cy-btn.qt { color:${K.muted}; background:none; } .cy-btn svg { width:15px; height:15px; stroke:currentColor; fill:none; stroke-width:2.2; stroke-linecap:round; stroke-linejoin:round; }
.cy-pill { display:inline-flex; align-items:center; gap:5px; min-height:25px; padding:3px 8px; border-radius:7px; font:680 11.5px ${SANS}; color:#435650; background:#f2f5f4; border:1px solid #d6dedb; white-space:nowrap; }
.cy-pill.ok { color:${K.ok}; background:${K.okSoft}; border-color:#c8e3d8; } .cy-pill.att { color:${K.warn}; background:${K.warnSoft}; border-color:#ead6a9; }
.cy-tbl { width:100%; border-collapse:separate; border-spacing:0; font-variant-numeric:tabular-nums; }   /* 줄 선이 줄과 함께 나타나게(collapse 면 표가 선을 그림) */
.cy-tbl th { font:710 11.5px ${SANS}; color:#435750; background:#f3f6f5; padding:10px 12px; text-align:left; border-bottom:1px solid ${K.line}; white-space:nowrap; }
.cy-tbl td { font:450 12.5px ${SANS}; padding:0 12px; height:44px; border-bottom:1px solid ${K.line}; white-space:nowrap; vertical-align:middle; }
.cy-tbl td strong { font:650 12.5px ${SANS}; color:#17231f; display:block; } .cy-tbl td small { display:block; font:400 11px ${SANS}; color:${K.muted}; margin-top:3px; }
.cy-tbl tr.hl td { background:${K.hover}; }
.cy-score { display:inline-flex; align-items:center; gap:8px; } .cy-score b { font:720 13px ${SANS}; color:${K.inkStrong}; }
.cy-grade { display:inline-grid; place-items:center; min-width:20px; height:19px; padding:0 4px; border-radius:4px; font:750 11px ${SANS}; }
.cy-grade.S { background:${K.accent}; color:#fff; } .cy-grade.A { color:${K.accent}; box-shadow:inset 0 0 0 1px ${K.accent}; } .cy-grade.B { color:${K.ink}; box-shadow:inset 0 0 0 1px ${K.line}; } .cy-grade.C { color:${K.subtle}; }
.cy-link { color:${K.accent}; font:650 12.5px ${SANS}; }
.cy-sf { border:1px solid ${K.line}; background:#fff; }
.cy-note { display:flex; gap:10px; align-items:flex-start; padding:11px 14px; border:1px solid ${K.line}; border-radius:8px; background:#fff; }
.cy-note svg { flex:none; width:17px; height:17px; margin-top:1px; fill:none; stroke-width:2.1; stroke-linecap:round; stroke-linejoin:round; stroke:${K.ok}; }
.cy-note strong { display:block; font:700 13px ${SANS}; color:${K.ink}; } .cy-note p { margin:4px 0 0; font:400 12px/1.5 ${SANS}; color:${K.muted}; }
.cy-note.dng { background:${K.dangerSoft}; border-color:#edcbc7; } .cy-note.dng svg { stroke:${K.danger}; }
.cy-note.ok { background:${K.okSoft}; border-color:#c8e3d8; }
/* 마케팅 */
.cy-mk { position:absolute; inset:0; }
.cy-mkh { position:relative; z-index:2; padding:18px 34px 0; background:rgb(249 251 250 / .92); backdrop-filter:blur(10px); border-bottom:1px solid ${K.divider}; }
.cy-mkh h1 { margin:0; font:760 24px/1.2 ${SANS}; letter-spacing:-.03em; color:${K.inkStrong}; }
.cy-mkh p { margin:6px 0 0; font:400 13px ${SANS}; color:${K.muted}; }
.cy-tabs { display:flex; align-items:flex-end; gap:2px; margin-top:12px; }
.cy-tab { min-height:46px; display:flex; align-items:center; padding:0 14px; font:700 13px ${SANS}; color:${K.muted}; border-bottom:3px solid transparent; }
.cy-tab.on { color:${K.accentStrong}; border-bottom-color:${K.accent}; background:linear-gradient(to top, ${K.accentSoft}80, transparent); }
.cy-tab.hov { color:${K.inkStrong}; background:${K.hover}; }
.cy-tabs .util { margin-left:auto; display:flex; gap:12px; padding-bottom:12px; font:700 11.5px ${SANS}; color:${K.subtle}; }
.cy-mkc { position:relative; z-index:1; padding:0 34px 48px; }
.cy-fresh { display:flex; align-items:center; gap:10px; padding:12px 0; border-bottom:1px solid ${K.divider}; font:400 13px ${SANS}; color:${K.muted}; }
.cy-fresh i { width:7px; height:7px; border-radius:50%; background:${K.accent}; }
.cy-fresh .r { margin-left:auto; border:1px solid ${K.line}; border-radius:6px; padding:5px 10px; font:600 12px ${SANS}; color:#29403a; background:#fff; }
.cy-sec { padding-top:16px; }
.cy-sec h2 { margin:0; font:700 14px ${SANS}; color:${K.ink}; } .cy-sec > p { margin:4px 0 0; font:400 13px ${SANS}; color:${K.muted}; }
.cy-strip { display:flex; align-items:center; gap:8px; margin-top:12px; font:400 12.5px ${SANS}; }
.cy-strip .n { font:720 17px ${SANS}; margin-right:2px; font-variant-numeric:tabular-nums; }
.cy-chip { display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:999px; border:1px solid ${K.line}; font:600 12px ${SANS}; color:#29403a; background:#fff; }
.cy-chip em { font-style:normal; color:${K.accent}; font-weight:700; font-variant-numeric:tabular-nums; } .cy-chip.on { border-color:${K.accent}; background:${K.accentSoft}; color:${K.accentStrong}; }
.cy-tot { display:flex; gap:32px; margin-top:12px; } .cy-tot div { font:400 12px ${SANS}; color:${K.muted}; } .cy-tot b { display:block; margin-top:2px; font:720 19px ${SANS}; color:${K.ink}; font-variant-numeric:tabular-nums; }
.cy-funnel { margin-top:14px; border:1px solid ${K.divider}; border-radius:8px; background:#fff; padding:14px 18px 16px; }
.cy-funnel h3 { margin:0; font:700 14px ${SANS}; }
.cy-chain { display:flex; align-items:baseline; flex-wrap:wrap; gap:8px; margin-top:10px; font:450 13px ${SANS}; }
.cy-chain b { font:760 26px ${SANS}; letter-spacing:-.02em; color:${K.inkStrong}; font-variant-numeric:tabular-nums; }
.cy-chain .arr { color:${K.subtle}; margin:0 6px; } .cy-chain .bas { color:${K.muted}; font-size:12px; border-bottom:1px dotted #a8620a; margin-left:2px; }
/* 검색광고 — ads.css */
.cy-modes { display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; margin-top:14px; }
.cy-mode { border:1px solid ${K.line}; border-radius:10px; padding:12px 16px; background:#fff; }
.cy-mode b { display:block; font:700 16px ${SANS}; } .cy-mode small { font:400 12px ${SANS}; color:${K.muted}; }
.cy-mode.on { border-color:${K.accent}; background:${K.accentSoft}; box-shadow:inset 0 0 0 1px ${K.accent}; } .cy-mode.hov { border-color:${K.control}; }
.cy-setup { display:grid; gap:12px; margin-top:14px; }
.cy-step { border:1px solid ${K.line}; border-radius:10px; background:#fff; }
.cy-step > header { display:grid; grid-template-columns:auto minmax(0,1fr) auto; gap:12px; align-items:start; padding:14px 16px; }
.cy-step h3 { margin:0; font:700 16px ${SANS}; color:${K.ink}; } .cy-step header p { margin:4px 0 0; font:400 13px ${SANS}; color:${K.muted}; } .cy-step header p b { color:${K.ink}; }
.cy-sno { display:grid; place-items:center; width:28px; height:28px; border-radius:50%; background:${K.sunk}; color:${K.muted}; font:700 13px ${SANS}; }
.cy-sst { display:inline-flex; align-items:center; gap:4px; font:500 12px ${SANS}; color:${K.muted}; white-space:nowrap; } .cy-sst svg { width:16px; height:16px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
.cy-step.done .cy-sno { background:${K.okSoft}; color:${K.ok}; } .cy-step.done .cy-sst { color:${K.ok}; }
.cy-step.todo { border-color:${K.accent}; } .cy-step.todo .cy-sno { background:${K.accent}; color:#fff; } .cy-step.todo .cy-sst { color:${K.accent}; }
.cy-step.wait { background:${K.sunk}; } .cy-step.wait h3 { color:${K.muted}; }
.cy-sbody { display:grid; gap:12px; padding:0 16px 16px 56px; }
.cy-sum { color:${K.accent}; font:600 13px ${SANS}; }
.cy-form { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px; align-items:end; }
.cy-form .wide, .cy-form > p { grid-column:1/-1; }
.cy-struct { margin:0; padding:8px 12px; border-radius:6px; background:${K.accentSoft}; font:400 13px ${SANS}; }
.cy-lb { display:grid; gap:4px; font:400 12px/1.45 ${SANS}; color:${K.muted}; } .cy-lb > span { color:${K.ink}; font:600 13px ${SANS}; } .cy-lb > span small { font:400 12px ${SANS}; color:${K.muted}; margin-left:4px; font-variant-numeric:tabular-nums; }
.cy-in { height:32px; display:flex; align-items:center; padding:0 10px; border:1px solid ${K.control}; border-radius:6px; background:#fff; font:450 13px ${SANS}; color:${K.ink}; white-space:nowrap; overflow:hidden; }
.cy-in.sel::after { content:''; margin-left:auto; width:7px; height:7px; border-right:1.6px solid ${K.muted}; border-bottom:1.6px solid ${K.muted}; transform:translateY(-2px) rotate(45deg); }
.cy-in.foc { border-color:${K.accent}; box-shadow:0 0 0 3px #087b691f; } .cy-in .ph { color:#9aa6a8; }
.cy-car { display:inline-block; width:1.5px; height:1.05em; background:${K.ink}; margin-left:1px; }
.cy-fs { grid-column:1/-1; display:grid; gap:8px; border:1px solid ${K.line}; border-radius:6px; padding:10px 12px; margin:0; }
.cy-fs legend { font:600 13px ${SANS}; padding:0 4px; } .cy-radio { display:flex; gap:18px; font:450 13px ${SANS}; color:${K.ink}; } .cy-radio span { display:inline-flex; align-items:center; gap:6px; } .cy-radio span.dis { color:#9aa6a8; }
.cy-radio i { width:14px; height:14px; border-radius:50%; border:1.5px solid ${K.control}; background:#fff; } .cy-radio i.on { border:4.5px solid ${K.accent}; }
.cy-cf { display:grid; gap:8px; }
.cy-prev { display:grid; gap:2px; padding:8px 12px; border:1px dashed ${K.line}; border-radius:6px; background:#fff; }
.cy-prev small { color:${K.subtle}; font:400 11px ${SANS}; } .cy-prev b { color:#1a0dab; font:700 14px ${SANS}; } .cy-prev span { color:${K.muted}; font:400 13px ${SANS}; }
.cy-fs > small, .cy-cf > small { font:400 12px/1.45 ${SANS}; color:${K.muted}; }
.cy-site { grid-column:1/-1; display:grid; gap:6px; padding:12px 14px; border:1px solid ${K.line}; border-radius:6px; background:${K.sunk}; font:400 13px ${SANS}; } .cy-site p { margin:0; } .cy-site code { font:500 11.5px ${MONO}; color:#35514a; }
.cy-back2 { position:absolute; inset:0; z-index:20; background:#11181661; display:grid; place-items:center; padding:24px; }
.cy-cfm { width:608px; border:1px solid ${K.warn}; background:#fff; border-radius:10px; padding:16px 18px; box-shadow:0 18px 48px #1118162e; }
.cy-cfm strong { display:block; color:#111; font:700 14px ${SANS}; } .cy-cfm ul { margin:8px 0 14px; padding-left:18px; color:${K.muted}; display:grid; gap:4px; font:400 12.5px/1.5 ${SANS}; }
.cy-cfm > div { display:flex; justify-content:flex-end; gap:8px; }
.cy-tiles { display:grid; grid-template-columns:repeat(6, 1fr); gap:10px; margin-top:12px; }
.cy-tile { border:1px solid ${K.line}; border-radius:8px; background:#fff; padding:12px 14px; }
.cy-tile small { display:block; font:600 11.5px ${SANS}; color:${K.muted}; } .cy-tile b { display:block; margin-top:6px; font:720 23px ${SANS}; font-variant-numeric:tabular-nums; letter-spacing:-.02em; } .cy-tile i { font-style:normal; font:650 11.5px ${SANS}; color:#1f7a4d; min-height:15px; display:block; }
.cy-chart { position:relative; margin-top:12px; border:1px solid ${K.line}; border-radius:8px; background:#fff; padding:12px 14px 4px; }
.cy-chart h3 { margin:0 0 4px; font:700 13px ${SANS}; } .cy-leg { display:flex; gap:14px; font:400 11.5px ${SANS}; color:#52615d; } .cy-leg i { display:inline-block; width:10px; height:10px; border-radius:2px; margin-right:5px; vertical-align:-1px; }
.cy-tip { position:absolute; z-index:3; padding:9px 11px; border-radius:6px; background:#fff; border:1px solid ${K.line}; box-shadow:0 8px 22px #0c231e1f; font:450 12px/1.6 ${SANS}; color:${K.ink}; white-space:nowrap; font-variant-numeric:tabular-nums; pointer-events:none; opacity:0; }
.cy-tip b { font-weight:700; } .cy-tip i { display:inline-block; width:8px; height:8px; border-radius:2px; margin-right:6px; }
.cy-verd { display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-top:12px; }
.cy-vc { border-radius:8px; padding:12px 14px; font:400 12.5px/1.55 ${SANS}; } .cy-vc b { display:block; font:700 13px ${SANS}; margin-bottom:3px; }
.cy-vc.g { background:#f1f8f4; border:1px solid #cfe6d8; } .cy-vc.a { background:#fdf6ec; border:1px solid #efdcbc; }
/* 문의 — shell.css · work.css */
.cy-pipe { display:flex; gap:22px; align-items:center; border:1px solid ${K.line}; border-radius:10px; background:#fff; padding:10px 16px; font:450 12.5px ${SANS}; }
.cy-pipe b { font-weight:750; font-variant-numeric:tabular-nums; } .cy-pipe .w { color:#9a2a1f; }
.cy-ttool { display:flex; align-items:center; justify-content:space-between; gap:15px; min-height:60px; padding:12px 16px; border-bottom:1px solid ${K.line}; }
.cy-ttool > span { color:${K.muted}; font:400 12px ${SANS}; }
.cy-seg { display:inline-flex; gap:3px; padding:4px; border:1px solid ${K.line}; border-radius:12px; background:#e8eeec; }
.cy-seg span { min-height:32px; display:flex; align-items:center; gap:6px; padding:0 13px; border-radius:8px; font:660 12.5px ${SANS}; color:${K.muted}; }
.cy-seg span.on { background:#fff; color:${K.accentStrong}; box-shadow:0 1px 3px #0c231e1c, 0 0 0 1px #bdcbc673; }
.cy-seg em { font-style:normal; font:640 10.5px ${SANS}; min-width:18px; height:18px; border-radius:9px; display:grid; place-items:center; background:${K.sunk}; font-variant-numeric:tabular-nums; }
.cy-mk2 { display:inline-flex; align-items:center; height:34px; padding:0 12px; border-radius:8px; background:#176f63; color:#fff; font:760 12px ${SANS}; }
.cy-clay { display:grid; grid-template-columns:minmax(0,1fr) 300px; gap:15px; align-items:start; }
.cy-shead { display:flex; justify-content:space-between; gap:20px; padding:16px 20px; border-bottom:1px solid ${K.line}; } .cy-shead h2 { margin:0; font:700 15px ${SANS}; } .cy-shead p { margin:5px 0 0; font:400 12.5px ${SANS}; color:${K.muted}; }
.cy-dl { display:grid; grid-template-columns:100px 1fr; gap:13px; margin:0; padding:20px; } .cy-dl dt { color:${K.muted}; font:400 12px ${SANS}; } .cy-dl dd { margin:0; font:700 12px ${SANS}; }
.cy-cnote { background:${K.sunk}; border-radius:7px; margin:0 20px 20px; padding:14px; } .cy-cnote span { color:${K.accent}; font:700 11px ${SANS}; } .cy-cnote p { color:#4f605c; margin:7px 0 0; font:400 12px/1.65 ${SANS}; }
.cy-act { display:flex; flex-direction:column; gap:9px; padding:20px; } .cy-act h2 { margin:0; font:700 15px ${SANS}; } .cy-act > p { color:${K.muted}; margin:0 0 8px; font:400 12px/1.55 ${SANS}; }
.cy-stf { display:flex; flex-direction:column; gap:6px; position:relative; } .cy-stf > span { color:${K.muted}; font:700 12px ${SANS}; } .cy-stf .cy-in { font-weight:700; height:36px; } .cy-help { color:${K.muted}; font:400 11px/1.45 ${SANS}; }
.cy-opts { position:absolute; z-index:6; left:0; right:0; top:62px; background:#fff; border:1px solid ${K.line}; border-radius:6px; box-shadow:0 12px 28px #0c231e29; padding:4px; display:none; }
.cy-opts div { padding:8px 10px; border-radius:4px; font:600 13px ${SANS}; color:${K.ink}; } .cy-opts div.cur { color:${K.accent}; } .cy-opts div.hov { background:${K.accent}; color:#fff; }
/* 경영 분석 — analytics.css */
.cy-q { font:700 14px ${SANS}; }
.cy-met { display:flex; margin-top:12px; border:1px solid ${K.divider}; border-radius:10px; background:#fff; }
.cy-met div { flex:1; padding:12px 16px; border-left:1px solid ${K.divider}; font:400 12px ${SANS}; color:${K.muted}; } .cy-met div:first-child { border-left:0; }
.cy-met b { display:block; margin-top:4px; font:780 23px ${SANS}; color:${K.ink}; font-variant-numeric:tabular-nums; letter-spacing:-.02em; } .cy-met div.s b { font:700 16px ${SANS}; margin-top:7px; }
.cy-charts { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-top:14px; }
.cy-cfr { border:1px solid ${K.divider}; border-radius:10px; background:#fff; padding:14px 16px; position:relative; }
.cy-cfr h3 { margin:0; font:700 13px ${SANS}; } .cy-cfr .n { position:absolute; right:14px; top:12px; font:650 11px ${SANS}; color:${K.subtle}; border:1px solid ${K.line}; border-radius:999px; padding:2px 8px; }
.cy-bars { margin-top:12px; display:grid; gap:10px; }
.cy-bar { display:grid; grid-template-columns:110px 1fr 40px; align-items:center; gap:10px; font:600 12px ${SANS}; color:#33423e; }
.cy-bar .tr { height:12px; border-radius:3px; background:${K.sunk}; overflow:hidden; } .cy-bar .tr i { display:block; height:100%; width:0; background:${K.accent}; border-radius:3px; } .cy-bar b { font-weight:750; text-align:right; font-variant-numeric:tabular-nums; }
.cy-call { margin-top:14px; border:1px solid #ccded9; background:#eefafa; border-radius:13px; }
.cy-call .cy-shead { border-color:#ccded9; padding:12px 18px; align-items:center; } .cy-call .cy-shead h2 { font-size:14px; }
.cy-cm { display:grid; grid-template-columns:repeat(4, 1fr); gap:22px; padding:12px 18px 14px; }
.cy-cm div { font:400 12px ${SANS}; color:${K.muted}; } .cy-cm b { display:block; margin:2px 0; font:760 20px ${SANS}; color:${K.ink}; font-variant-numeric:tabular-nums; } .cy-cm small { font:400 11px/1.4 ${SANS}; color:${K.subtle}; }
.cy-per { font:650 11.5px ${SANS}; color:${K.subtle}; border:1px solid ${K.line}; border-radius:999px; padding:4px 10px; background:#fff; }
/* 요약 */
.cy-kpi { display:grid; grid-template-columns:repeat(3, 1fr); gap:14px; border:1px solid ${K.divider}; border-radius:8px; background:#fff; padding:14px 18px; margin-top:14px; }
.cy-kpi small { display:block; font:600 12px ${SANS}; color:${K.muted}; } .cy-kpi b { display:block; margin-top:4px; font:720 27px ${SANS}; font-variant-numeric:tabular-nums; letter-spacing:-.02em; } .cy-kpi span { font:400 12px ${SANS}; color:${K.subtle}; }
.cy-sumg { display:grid; grid-template-columns:7fr 5fr; gap:14px; margin-top:14px; align-items:start; }
.cy-sug, .cy-chan { border:1px solid ${K.divider}; border-radius:8px; background:#fff; padding:12px 16px 4px; }
.cy-sug h3, .cy-chan h3 { margin:0; font:700 14px ${SANS}; } .cy-sug > p, .cy-chan > p { margin:4px 0 0; font:400 12px ${SANS}; color:${K.muted}; }
.cy-si { display:grid; grid-template-columns:auto 1fr auto; gap:12px; align-items:center; padding:12px 0; border-top:1px solid ${K.divider}; }
.cy-sug > p + .cy-si { margin-top:10px; }
.cy-kind { font:700 11px ${SANS}; color:${K.accentStrong}; background:${K.accentSoft}; border-radius:999px; padding:3px 9px; white-space:nowrap; } .cy-kind.st { color:${K.warn}; background:${K.warnSoft}; }
.cy-si b { font:700 13.5px ${SANS}; } .cy-si p { margin:3px 0 0; font:400 12px/1.5 ${SANS}; color:${K.muted}; }
.cy-chan .cy-tbl td { height:38px; font-size:12px; padding:0 10px; } .cy-chan .cy-tbl th { background:none; padding:8px 10px; }
.cy-chan .cy-tbl tr:last-child td { border-bottom:0; } .cy-chan td.r, .cy-chan th.r { text-align:right; } .cy-chan td.bad { color:${K.danger}; font-weight:650; }
.cy-ptr { position:absolute; left:0; top:0; width:22px; height:22px; z-index:40; pointer-events:none; }
.cy-ring { position:absolute; left:0; top:0; width:34px; height:34px; margin:-17px 0 0 -17px; border-radius:50%; border:2px solid ${K.accent}; z-index:39; pointer-events:none; opacity:0; }
`;
const ICON: Record<string, string> = {
  house: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  case: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  mega: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M2 12h3M19 12h3M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  dot: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="1.5"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>', back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
};
const svg = (k: string) => `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
const PTR = `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2 L3 18 L7.6 13.9 L10.6 20.4 L13.4 19.1 L10.5 12.7 L16.6 12.7 Z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
const NAV: [string, [string, string, string][]][] = [
  ['업무', [['today', '오늘 할 일', 'house'], ['inq', '문의·상담', 'inbox'], ['case', '사건 운영', 'case'], ['due', '기한·일정', 'cal']]],
  ['지식', [['arch', '아카이브', 'search']]],
  ['성장', [['mk', '마케팅', 'mega']]],
  ['경영', [['biz', '경영 분석', 'chart']]],
  ['관리', [['set', '설정', 'gear']]],
];
// 화면: [시작, 화면, 왼쪽 메뉴, 마케팅 탭]
const SCR: [number, string, string, string][] = [[0, 'kw', 'mk', '키워드'], [T_AD, 'ad', 'mk', '검색광고'], [T_DASH, 'dash', 'mk', '검색광고'], [T_INQ, 'inq', 'inq', ''], [T_BIZ, 'biz', 'biz', ''], [T_SUM, 'sum', 'mk', '요약']];
const scrAt = (t: number) => { let s = SCR[0]; for (const x of SCR) if (t >= x[0]) s = x; return s; };
const num = (v: number) => Math.round(v).toLocaleString('ko-KR');
const count = (u: number, u0: number, d: number, v: number) => v * outExpo((u - u0) / d);
const won = (v: number, step = 100) => `${num(Math.round(v / step) * step)}원`;
// 광고 화면 안의 시각(u = t − T_AD)
const A = { t1: 1.7, tT: [1.8, 2.7], d1: 2.9, tD: [3.0, 4.5], mk1: 4.9, dlg1: 5.05, ok1: 5.9, err: 6.2, up1: [6.2, 7.0], down: [8.5, 9.2], t2: 9.4, del: [9.5, 9.8], fix: [9.8, 10.4], mk2: 10.7, dlg2: 10.85, ok2: 11.5, done: 11.7, up2: [11.8, 12.5], mode: 13.18 };
const titleAt = (u: number) => {
  if (u < A.tT[0]) return '';
  if (u < A.tT[1]) return typed(BAD, (u - A.tT[0]) / (A.tT[1] - A.tT[0]));
  if (u < A.del[0]) return BAD;
  if (u < A.del[1]) return BAD.slice(0, Math.round(BAD.length - (BAD.length - KEEP.length) * clamp01((u - A.del[0]) / (A.del[1] - A.del[0]))));
  if (u < A.fix[1]) return KEEP + typed('재심사 상담', (u - A.fix[0]) / (A.fix[1] - A.fix[0]));
  return GOOD;
};
// 문의 화면 안의 시각(u = t − T_INQ)
const Q = { row: 0.6, open: 2.0, sel: 3.2, pick: 3.8, go: 4.9 };
interface Rect { x: number; y: number; w: number; h: number }
type Shot = [number, number, number];

export function createChiyuFilm(): UiFilm {
  const el: Record<string, HTMLElement> = {};
  let rows: HTMLElement[] = [], screens: HTMLElement[] = [], navs: HTMLElement[] = [], tabEls: HTMLElement[] = [], chanRows: HTMLElement[] = [], inqRows: HTMLElement[] = [];
  let CAMK: CamKey[] = [], NCAMK: CamKey[] = [], PTRK: PtrKey[] = [], CLICKS: [number, string][] = [];
  let SCROLL = 0, SC_FORM = 0, NH = 0, TIPX = 0;
  const adScroll = (u: number) => {                                   // 광고 화면 넘김(알림이 위에 끼면 브라우저처럼 보던 자리를 지킨다)
    const nh = u >= A.err ? NH : 0;
    if (u < A.err) return soft((u - 0.5) / 0.8) * SC_FORM;
    if (u < A.down[0]) return (1 - soft((u - A.up1[0]) / (A.up1[1] - A.up1[0]))) * (SC_FORM + nh);
    if (u < A.up2[0]) return soft((u - A.down[0]) / (A.down[1] - A.down[0])) * (SC_FORM + nh);
    return (1 - soft((u - A.up2[0]) / (A.up2[1] - A.up2[0]))) * (SC_FORM + nh);
  };
  return {
    stage: [W, H],
    dur: DUR,
    build(stage) {
      stage.style.perspective = '2400px';
      const navHtml = NAV.map(([g, items]) => `<div class="cy-grp"><span>${g}</span>${items.map(([id, label, ic]) => `<div class="cy-it" data-nav="${id}">${svg(ic)}${label}<i></i></div>`).join('')}</div>`).join('');
      const tabs = ['요약', '분석', '키워드', '검색광고', '지식iN', '플레이스', '당근·밴드', '웹 유입', '에이전트'];
      const mkHead = (title: string, desc: string) => `<div class="cy-mkh"><h1>${title}</h1><p>${desc}</p><div class="cy-tabs">${tabs.map((x) => `<span class="cy-tab" data-tab="${x}">${x}</span>`).join('')}<span class="util"><span>분석 리포트</span><span>공공 데이터</span><span>API 설정</span><span>아카이브</span></span></div></div>`;
      const modes = (on: number, k = '') => `<div class="cy-modes">${[['성과 한눈에', '캠페인·그룹·문구·검색어 성과 · 일별 추이 · 잘 되는 것'], ['새로 등록하기', '계정 확인부터 검색어 넣기까지 다섯 걸음'], ['등록한 광고 관리', '그룹별 검색어 성과 · 끄기·켜기·입찰가·지우기']].map(([b, s], i) => `<div class="cy-mode${i === on ? ' on' : ''}"${i === 0 && k ? ` data-k="${k}"` : ''}><b>${b}</b><small>${s}</small></div>`).join('')}</div>`;
      const step = (no: number, st: 'done' | 'todo' | 'wait', title: string, sum: string, body = '', k = '') => `<section class="cy-step ${st}"${k ? ` data-k="${k}"` : ''}><header><span class="cy-sno">${no}</span><div><h3>${title}</h3><p${k ? ` data-k="${k}S"` : ''}>${sum}</p></div><span class="cy-sst"${k ? ` data-k="${k}T"` : ''}>${st === 'done' ? `${svg('check')}완료` : st === 'wait' ? `${svg('dot')}앞 단계 먼저` : `${svg('dot')}할 일`}</span></header>${body}</section>`;
      const kwRows = KW.map((r) => `<tr><td><strong>${r[0]}</strong><small>${r[1]}</small></td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td><span class="cy-score"><b>${r[6]}</b><span class="cy-grade ${r[7]}">${r[7]}</span></span></td><td>${r[8]}</td><td><span class="cy-link">${r[9]}</span></td></tr>`).join('');
      const pill = (s: string) => `<span class="cy-pill ${s === '착수 전환' ? 'ok' : s === '착수 검토' ? 'att' : ''}">${s}</span>`;
      const inqHtml = `<tr><td><strong>김○○</strong><small>010-••••-••••</small></td><td>근골격계 · 어깨<small>제조</small></td><td>온라인<small>검색광고 · 어깨 회전근개 산재 불승인</small></td><td>${pill('새 문의')}</td><td><strong>10월 14일</strong><small>오늘 접수</small></td><td><strong>10월 15일 오전 10시</strong><small>미배정</small></td><td><span class="cy-link">상담 열기 ›</span></td></tr>`
        + INQ.map((r) => `<tr><td><strong>${r[0]}</strong><small>010-••••-••••</small></td><td>${r[1]}<small>${r[2]}</small></td><td>${r[3]}<small>${r[4]}</small></td><td>${pill(r[5])}</td><td><strong>${r[6]}</strong><small>${r[7]}</small></td><td><strong>10월 15일 오전</strong><small>대표</small></td><td>${r[5] === '착수 검토' ? '<span class="cy-mk2">고객·사건 정보 입력 →</span>' : '<span class="cy-link">상담 열기 ›</span>'}</td></tr>`).join('');
      const chanHtml = CHAN.map(([m, c, q, s]) => `<tr><td><strong>${m}</strong></td><td class="r">${c ? won(c) : '—'}</td><td class="r">${q}건</td><td class="r">${s}건</td><td class="r ${s === 0 && c > 0 ? 'bad' : ''}">${s ? (c ? won(c / s) : '0원') : c ? '착수 없음' : '—'}</td></tr>`).join('');
      const adForm = `<div class="cy-sbody"><div class="cy-sum">＋ 새 광고그룹 만들기</div><div class="cy-form">
        <p class="cy-struct">네이버 검색광고는 세 층입니다 — <b>캠페인</b>(돈 묶음) ▸ <b>광고그룹</b>(광고 문구 · 누르면 가는 곳 · 하루 예산) ▸ <b>검색어</b>(입찰가). 여기서는 가운데 층, 광고그룹을 만듭니다.</p>
        <div class="cy-lb"><span>이름</span><div class="cy-in">${GROUP}</div>사무소가 알아보기 위한 이름입니다. 검색하는 사람에게는 보이지 않습니다</div>
        <div class="cy-lb"><span>캠페인</span><div class="cy-in sel">산재 상담 — 캠페인 하루 7,140원</div>광고그룹 여러 개를 묶는 상자입니다. 그 안의 그룹들이 하루 예산을 나눠 씁니다</div>
        <div class="cy-lb"><span>하루 예산</span><div class="cy-in">7140</div>원 · 이 그룹이 하루에 쓸 수 있는 최대. 하루 최대 7,140원 · 14일 총 100,000원 이하</div><div></div>
        <fieldset class="cy-fs" data-k="fs"><legend>광고 문구 — 검색 결과에 보이는 제목·설명</legend>
          <div class="cy-radio"><span class="dis"><i></i>기존 그룹 문구 복사</span><span><i class="on"></i>새로 쓰기</span></div>
          <div class="cy-cf"><div class="cy-lb"><span>제목 <small data-k="tN">0/15자</small></span><div class="cy-in" data-k="tIn"></div></div>
            <div class="cy-lb"><span>설명 <small data-k="dN">0/45자 · 20자 이상</small></span><div class="cy-in" data-k="dIn"></div></div>
            <div class="cy-prev" data-k="prev"><small>검색 결과에서 이렇게 보입니다</small><b data-k="pT">제목</b><span data-k="pD">설명</span></div>
            <small>과장·비교·「100% 승인」 같은 표현과 알선 표현(공인노무사법)은 엔진이 한 번 더 막습니다. 네이버 검수는 보통 몇 시간 걸립니다.</small></div>
          <small>문구는 그룹마다 있어야 광고가 나갑니다. 문구는 켜진 채로 들어가고, 돈은 검색어를 켜야 나갑니다.</small></fieldset>
        <div class="cy-lb wide"><span>광고를 누르면 가는 곳(비즈채널)</span><div class="cy-in sel">사무소 홈페이지 — 홈페이지 · 검수 통과</div></div>
        <div class="cy-site"><strong>이 그룹의 광고를 누르면</strong><p><b>사무소 홈페이지</b> — 홈페이지</p><p>검색어마다 붙는 주소(UTM): <code>…/?utm_source=naver&amp;utm_medium=cpc&amp;utm_term={검색어}</code></p></div>
        <div><span class="cy-btn sec" data-k="mk">만들기</span></div>
      </div></div>`;
      stage.innerHTML = `<style>${CSS}</style>
<div class="cy-world" style="position:absolute;inset:0;transform-origin:0 0">
<div class="cy">
  <aside class="cy-side"><div class="cy-brand"><b>1인 노무사 사무소</b><small>업무 · 마케팅</small></div><nav class="cy-nav">${navHtml}</nav>
    <div class="cy-vault"><i></i><b>이 컴퓨터에 저장</b><small>사무소 PC · 외부 서버 없음</small></div></aside>
  <div class="cy-ws">
    <header class="cy-top"><svg class="db" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg><span class="cy-badge">암호화 정상</span>
      <div class="cy-prof"><span class="cy-av">노</span><span><b>노무사</b><small>개인 컴퓨터 운영자</small></span></div></header>
    <main class="cy-body">
      <section class="cy-scr" data-s="kw"><div class="cy-mk">${mkHead('키워드', '오늘 수집한 검색어를 목적별로 나눠 보고, 무엇을 살지 고릅니다.')}<div class="cy-mkc" data-k="kwIn">
        <div class="cy-fresh"><i data-k="dot"></i><span data-k="freshT"></span><span class="r" data-k="freshB">지금 최신화</span></div>
        <div class="cy-sec"><h2>키워드 목록</h2><p>검색어를 넣으면 표에 있으면 그 행의 근거를, 없으면 지금 받아 옵니다.</p>
          <div class="cy-strip"><span class="n" data-k="kwN">0</span>검색어 <span class="cy-chip on">전체 <em data-k="c0">0</em></span><span class="cy-chip">최우선(불승인·재심사) <em data-k="c1">0</em></span><span class="cy-chip">실행(신청·보상) <em data-k="c2">0</em></span><span class="cy-chip">정보탐색 <em data-k="c3">0</em></span><span style="margin-left:auto;color:${K.subtle}" data-k="kwTime"></span></div>
          <table class="cy-tbl" style="margin-top:12px" data-k="kwTbl"><thead><tr><th>키워드</th><th>월 검색량</th><th>의도</th><th>경쟁</th><th>진입가</th><th>기회</th><th>채널</th><th>다음 행동</th></tr></thead><tbody data-k="kwBody">${kwRows}</tbody></table></div>
        <div class="cy-sec" data-k="lim" style="margin-top:22px;border-top:1px solid ${K.divider}"><h2>한도로 고르기</h2><p>한도 <b>100,000</b>원 · 기간 <b>14</b>일 · 검색어당 최소 클릭 <b>10</b>회 — 하루 7,140원 · 클릭 한 번에 최대 1,320원까지</p>
          <div class="cy-tot" data-k="tot"><div>고른 검색어<b data-k="tot1">0개</b></div><div>예상 금액<b data-k="tot2">0원</b></div><div>예상 클릭<b data-k="tot3">0회</b></div></div>
          <div class="cy-funnel" data-k="fun"><h3>클릭 → 문의 → 손님</h3><div class="cy-chain"><span>클릭</span><b data-k="f1">0</b><span>회</span><span class="arr">→</span><span>문의</span><b data-k="f2">0</b><span>건</span><span class="bas">클릭당 2.8% · 업계평균</span><span class="arr">→</span><span>손님</span><b data-k="f3">0</b><span>명</span><span class="bas">문의당 33% · 업계평균</span></div></div></div>
      </div></div></section>
      <section class="cy-scr" data-s="ad"><div class="cy-mk">${mkHead('검색광고', '광고에 넣어 둔 검색어와 비용을 보고 켜고 끕니다.')}<div class="cy-mkc" data-k="adIn">
        ${modes(1, 'modeA')}
        <div class="cy-setup">
          <div class="cy-note dng" data-k="note" style="display:none">${svg('alert')}<div><strong data-k="noteT">멈췄습니다</strong><p data-k="noteP">${ENGINE_NO}</p></div></div>
          ${step(1, 'done', '계정 확인 — 이 광고계정이 사무소 것이 맞나요?', '사무소 광고계정 <b>•••-•••-••••</b> 확인됨 · 이 계정에만 등록합니다')}
          ${step(2, 'done', '한도 — 얼마까지 쓸까요?', '<b>14일 총 100,000원</b> · 하루 최대 <b>7,140원</b> · 클릭 한 번 최대 <b>1,320원</b>')}
          ${step(3, 'todo', '광고그룹 — 어디에 넣을까요?', '검색어는 광고그룹에 들어갑니다. 하루 예산이 켜진 파워링크 그룹만 고를 수 있습니다.', adForm, 's3')}
          ${step(4, 'wait', '검색어 고르기 — 무엇을 넣을까요?', '수집한 검색어를 같은 기준으로 골라 둡니다.')}
          ${step(5, 'wait', '확인하고 넣기', '앞 단계를 마치면 여기서 넣습니다.')}
        </div>
      </div></div>
</section>
      <section class="cy-scr" data-s="dash"><div class="cy-mk">${mkHead('검색광고', '광고에 넣어 둔 검색어와 비용을 보고 켜고 끕니다.')}<div class="cy-mkc">
        ${modes(0)}
        <div class="cy-tiles" data-k="tiles">${['노출수', '클릭수', '클릭률', '광고비', '클릭당 비용', '평균 노출 순위'].map((x, i) => `<div class="cy-tile"><small>${x}</small><b data-k="ti${i}">0</b><i data-k="td${i}"></i></div>`).join('')}</div>
        <div class="cy-chart" data-k="chart"><h3>일별 추이 — 최근 14일 · 계정 전체</h3><div class="cy-leg"><span><i style="background:#3b78d8"></i>노출수</span><span><i style="background:#2fb35a"></i>클릭수</span><span><i style="background:#bd8a35"></i>광고비</span></div><svg data-k="dl" height="196" style="display:block;width:100%"></svg><div class="cy-tip" data-k="tip"></div></div>
        <div class="cy-verd" data-k="verd"><div class="cy-vc g" data-k="vg"><b>지금 잘 되는 것</b>문의까지 온 검색어 — 어깨 회전근개 산재 불승인 · 문의 2건</div><div class="cy-vc a" data-k="va"><b>손볼 것</b>노출 300회 넘게 떴는데 클릭 0 — 산재 휴업급여 계산 · 검색어와 문구가 안 맞을 수 있습니다</div></div>
      </div></div></section>
      <section class="cy-scr" data-s="inq">
        <div class="cy-view cy-pg" data-k="inqList"><div class="cy-ptitle"><div><h1>문의·상담</h1><p>상담 단계와 정식 착수 뒤 고객·사건을 명확히 분리합니다.</p></div><div class="acts"><span class="cy-btn pri">+ 새 문의 받기</span></div></div>
          <div class="cy-pipe"><span><b data-k="pi1">5</b> 열린 문의</span><span><b class="w">1</b> 연락 약속 지남</span><span><b>0</b> 방치(3일 넘게 다음 연락 없음)</span><span><b>2시간</b> 첫 회신 중앙값 · 1시간 안 64%</span></div>
          <div class="cy-sf" style="margin-top:14px"><div class="cy-ttool"><div class="cy-seg"><span class="on">전체 <em data-k="sg0">5</em></span><span>새 문의 <em data-k="sg1">1</em></span><span>상담 완료 <em>1</em></span><span>착수 검토 <em>1</em></span><span>미착수 <em>1</em></span></div><span data-k="inqN">5건 · 내부망 실명 표시</span></div>
          <table class="cy-tbl"><thead><tr><th>문의자</th><th>문의 개요</th><th>유입</th><th>상담 단계</th><th>문의일</th><th>다음 일정·담당</th><th></th></tr></thead><tbody data-k="inqBody">${inqHtml}</tbody></table></div></div>
        <div class="cy-view cy-pg" data-k="inqDet" style="visibility:hidden"><div class="cy-ptitle"><div><span class="cy-back"><svg viewBox="0 0 24 24" width="14" height="14" style="stroke:currentColor;fill:none;stroke-width:2">${ICON.back}</svg>뒤로</span><h1>김○○ 상담</h1><p>010-••••-•••• · 온라인 유입 · 담당 미배정</p></div><div class="acts"><span data-k="detSt">${pill('새 문의')}</span><span class="cy-btn sec">수정</span></div></div>
          <div class="cy-clay"><section class="cy-sf" data-k="rec"><div class="cy-shead"><div><h2>상담 기록</h2><p>착수 전 문의 단계의 최소정보입니다.</p></div></div>
              <dl class="cy-dl"><dt>문의 유형</dt><dd>근골격계 · 어깨</dd><dt>직종 힌트</dt><dd>제조</dd><dt>다음 연락</dt><dd>10월 15일 (수) 오전 10:00</dd><dt>문의 접수</dt><dd>10월 14일 (화) 오전 9:12</dd><dt>상담 날짜</dt><dd>10월 14일</dd><dt>유입 검색어</dt><dd>어깨 회전근개 산재 불승인 · ${GROUP}</dd><dt>첫 회신</dt><dd>10월 14일 (화) 오전 9:40</dd></dl>
              <div class="cy-cnote"><span>상담 개요</span><p>어깨 회전근개 파열로 산재를 신청했다가 불승인 통지를 받음. 재심사 청구 기한 안인지 확인 — 다음 상담에 의무기록과 불승인 통지서를 가져오기로 함.</p></div></section>
            <aside class="cy-sf cy-act" data-k="act"><h2>다음 단계</h2><p>착수하기로 했다면 바로 고객·사건 입력 화면으로 이동합니다.</p>
              <div data-k="actLive" style="display:flex;flex-direction:column;gap:9px"><div class="cy-stf"><span>상담 상태</span><div class="cy-in sel" data-k="stSel">새 문의</div><div class="cy-opts" data-k="opts"><div class="cur">새 문의</div><div>상담 완료</div><div data-k="opt">착수 검토</div><div>미착수</div></div><small class="cy-help">앞뒤 순서에 관계없이 언제든 되돌릴 수 있습니다.</small></div>
                <span class="cy-btn pri" data-k="goBtn" style="width:100%">${svg('arrow')}<span data-k="goT">착수하고 고객·사건 만들기</span></span>
                <div class="cy-note">${svg('check')}<div><strong>바로 이어서 입력</strong><p>처음 받은 이름·연락처·직종·상담 메모를 착수 폼의 맞는 칸에 미리 채웁니다.</p></div></div></div>
              <div class="cy-note ok" data-k="conv" style="display:none">${svg('check')}<div><strong>착수 전환 완료</strong><p>고객과 사건이 생성되어 사건 운영 화면으로 이동했습니다.</p></div></div></aside></div></div>
      </section>
      <section class="cy-scr" data-s="biz"><div class="cy-pg"><div class="cy-ptitle"><div><h1>경영 분석</h1><p>문의가 착수로 이어지는 영업과, 착수 이후 돈과 사건이 도는 경영을 나눠 봅니다.</p></div><div class="acts"><span class="cy-per">최근 90일</span><div class="cy-seg"><span class="on">영업</span><span>경영</span></div></div></div>
        <div class="cy-q">들어온 문의가 상담과 착수로 얼마나 이어졌습니까?</div>
        <div class="cy-met" data-k="met"><div>문의<b data-k="m1">0건</b></div><div>문의 → 착수<b data-k="m2">0%</b></div><div>첫 회신 중앙값<b>2시간</b></div><div class="s">방치·약속 지남<b>1건</b></div><div class="s">파이프라인 속도<b>11일</b></div></div>
        <div class="cy-charts" data-k="charts"><div class="cy-cfr"><h3>문의 → 상담 → 착수</h3><span class="n">n = 38</span><div class="cy-bars" data-k="fb"></div></div>
          <div class="cy-cfr"><h3>검색어·캠페인별 착수</h3><span class="n">n = 12</span><div class="cy-bars" data-k="kb"></div></div></div>
        <section class="cy-call" data-k="call"><div class="cy-shead"><div><h2>광고비 회수</h2><p>마케팅과 경영을 잇는 지표입니다. 착수 1건을 데려오는 데 쓴 돈을 평균 착수금과 견줍니다.</p></div><span class="cy-btn sec">다시 계산</span></div>
          <div class="cy-cm"><div>마케팅 비용<b data-k="r1">0원</b><small>입력한 채널 비용 전체</small></div><div>착수 1건 획득비<b data-k="r2">0원</b><small>착수 12건 기준</small></div><div>평균 착수금<b data-k="r3">0원</b></div><div>회수 배율<b data-k="r4">0</b><small>1 을 넘으면 착수금만으로는 광고비를 못 돌려받습니다</small></div></div></section>
      </div></section>
      <section class="cy-scr" data-s="sum"><div class="cy-mk">${mkHead('마케팅 요약', '노출 → 문의, 그리고 매체별로 착수까지 얼마가 들었나.')}<div class="cy-mkc">
        <div class="cy-kpi" data-k="kpi"><div><small>이번 달 지출</small><b data-k="k1">0원</b><span>지난달 같은 일수 대비 −8%</span></div><div><small>문의</small><b data-k="k2">0건</b><span>지난달 같은 일수 9건 · +44%</span></div><div><small>착수</small><b data-k="k3">0건</b><span>지난달 같은 일수 3건 · +67%</span></div></div>
        <div class="cy-sumg"><div class="cy-sug" data-k="sug"><h3>실행 제안</h3><p>최근 성과를 읽고 오늘 손댈 것입니다. 실행은 확인창을 누른 뒤에만 나갑니다.</p>
          <div class="cy-si" data-k="su1"><span class="cy-kind">입찰 인상</span><div><b>어깨 회전근개 산재 불승인</b><p>문의 2건 · 착수 1건 — 클릭당 문의가 평균의 2배, 지금 평균 순위 4.1위</p></div><span class="cy-btn pri" data-k="run">실행</span></div>
          <div class="cy-si" data-k="su2"><span class="cy-kind">콘텐츠</span><div><b>퇴근길 교통사고 산재 — 블로그 글</b><p>검색량 많고 광고 경쟁 높음 → 글로 먹는다 · 지식iN 미답변 질문 3개</p></div><span class="cy-btn sec">보러 가기</span></div>
          <div class="cy-si" data-k="su3"><span class="cy-kind st">중지</span><div><b>산재 휴업급여 계산</b><p>노출 412회 · 클릭 0 — 정보만 찾는 검색어, 손대지 않는다</p></div><span class="cy-btn sec">실행</span></div></div>
          <div class="cy-chan" data-k="chan"><h3>매체별 — 착수 1건에 든 돈</h3><p>이번 달 · 지출은 장부, 문의·착수는 문의 대장에서</p>
            <table class="cy-tbl" style="margin-top:8px"><thead><tr><th>매체</th><th class="r">지출</th><th class="r">문의</th><th class="r">착수</th><th class="r">착수 1건</th></tr></thead><tbody data-k="chanBody">${chanHtml}</tbody></table></div></div>
      </div></div></section>
    </main>
    <footer class="cy-foot"><span>0.7.10-local</span><span>외부 업무 서버 없음</span><span>개인 컴퓨터용</span><b>개인금고 정상</b></footer>
  </div>
  <div class="cy-back2" data-k="dlg" style="display:none"><div class="cy-cfm"><strong>「${GROUP}」 광고그룹을 만들까요?</strong><ul>
          <li>캠페인: 산재 상담</li><li>하루 최대 7,140원 — 한 달 내내 다 써도 약 217,200원</li><li>광고를 누르면 가는 곳: 사무소 홈페이지 (홈페이지)</li>
          <li>검색어별 주소(UTM): …/?utm_source=naver&amp;utm_medium=cpc&amp;utm_term={검색어}</li><li data-k="dlgCopy"></li><li>만든 그룹에는 아직 검색어가 없어 돈이 나가지 않습니다.</li></ul>
          <div><span class="cy-btn qt">취소</span><span class="cy-btn pri" data-k="dlgGo">광고그룹 만들기</span></div></div></div>
</div>
<div class="cy-ring" data-k="ring"></div>
<div class="cy-ptr" data-k="ptr">${PTR}</div>
</div>`;
      stage.querySelectorAll<HTMLElement>('[data-k]').forEach((n) => (el[n.dataset.k!] = n));
      el.world = stage.querySelector('.cy-world') as HTMLElement;
      rows = [...el.kwBody.querySelectorAll('tr')] as HTMLElement[];
      inqRows = [...el.inqBody.querySelectorAll('tr')] as HTMLElement[];
      chanRows = [...el.chanBody.querySelectorAll('tr')] as HTMLElement[];
      screens = [...el.world.querySelectorAll<HTMLElement>('.cy-scr')];
      navs = [...el.world.querySelectorAll<HTMLElement>('[data-nav]')];
      tabEls = [...el.world.querySelectorAll<HTMLElement>('[data-tab]')];
      el.fb.innerHTML = ['문의 접수', '상담까지', '착수'].map((l) => `<div class="cy-bar"><span>${l}</span><span class="tr"><i></i></span><b></b></div>`).join('');
      el.kb.innerHTML = ['어깨 회전근개 산재 불승인', '산재 재심사 청구 방법', '소음성 난청 산재 신청', '산재 요양급여 신청 서류', '(유입 검색어 없음)'].map((l) => `<div class="cy-bar" style="grid-template-columns:180px 1fr 30px"><span>${l}</span><span class="tr"><i></i></span><b></b></div>`).join('');

      // ---- 자리 재기(무대 좌표, CSS 변형은 무시) ----
      const R = (n: Element): Rect => {
        const h = n as HTMLElement; let x = 0, y = 0, e: HTMLElement | null = h;
        while (e && e !== el.world) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
        return { x, y, w: h.offsetWidth, h: h.offsetHeight };
      };
      const C = (n: Element, dx = 0.5, dy = 0.5, sy = 0): [number, number] => { const r = R(n); return [r.x + r.w * dx, r.y + r.h * dy - sy]; };
      const up = (r: Rect, sy: number): Rect => ({ ...r, y: r.y - sy });
      const q = (s: string, root: ParentNode = el.world) => root.querySelector(s) as HTMLElement;
      const scr = (id: string) => q(`[data-s="${id}"]`);

      // 일별 추이(시연, 14일) — 칸 폭에 맞춰 그림
      const chartW = el.chart.offsetWidth - 28;
      const N = 14, imp = [820, 910, 760, 1020, 1180, 640, 590, 1240, 1310, 1160, 1420, 1510, 880, 820], clk = [21, 26, 19, 31, 38, 15, 13, 40, 44, 37, 49, 55, 27, 24], cost = [18.4, 22.9, 16.7, 27.3, 33.4, 13.2, 11.4, 35.2, 38.7, 32.5, 43.1, 48.4, 23.7, 21.3];
      const x0 = 46, x1 = chartW - 16, X = (i: number) => x0 + (i / (N - 1)) * (x1 - x0), Y = (v: number, mx: number) => 168 - (v / mx) * 148;
      const path = (arr: number[], mx: number) => arr.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v, mx).toFixed(1)}`).join(' ');
      el.dl.setAttribute('viewBox', `0 0 ${chartW} 196`);
      el.dl.innerHTML = [0, 1, 2].map((k) => `<line x1="${x0}" x2="${x1}" y1="${20 + k * 74}" y2="${20 + k * 74}" stroke="#e7ecea"/>`).join('') + `<line x1="${x0}" x2="${x1}" y1="168" y2="168" stroke="#c9d3d0"/>`
        + `<line class="hl" x1="0" x2="0" y1="16" y2="168" stroke="#8fa19c" stroke-dasharray="3 3" opacity="0"/>`
        + [['#3b78d8', path(imp, 1600)], ['#2fb35a', path(clk, 64)], ['#bd8a35', path(cost, 64)]].map(([c, d], i) => `<path data-l="${i}" d="${d}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`).join('')
        + Array.from({ length: N }, (_, i) => (i % 2 === 0 ? `<text x="${X(i).toFixed(1)}" y="186" font-size="11" fill="#6b7a76" text-anchor="middle" font-family="Pretendard Variable">10/${String(1 + i).padStart(2, '0')}</text>` : '')).join('')
        + [0, 800, 1600].map((v, k) => `<text x="${x0 - 8}" y="${172 - k * 74}" font-size="11" fill="#3b78d8" text-anchor="end" font-family="Pretendard Variable">${num(v)}</text>`).join('');
      el.hl = el.dl.querySelector('.hl') as unknown as HTMLElement;
      const TIPD = 11; TIPX = X(TIPD);                                                     // 10/12 — 클릭이 가장 많던 날
      el.tip.innerHTML = `<b>10월 12일 (일)</b><br><i style="background:#3b78d8"></i>노출 ${num(imp[TIPD])}<br><i style="background:#2fb35a"></i>클릭 ${clk[TIPD]}<br><i style="background:#bd8a35"></i>광고비 ${won(cost[TIPD] * 1000)}`;
      el.tip.style.left = `${14 + TIPX - 190}px`; el.tip.style.top = '62px';
      el.hl.setAttribute('x1', TIPX.toFixed(1)); el.hl.setAttribute('x2', TIPX.toFixed(1));

      // ---- 화면 넘김 양 ----
      const mkhH = q('.cy-mkh', scr('kw')).offsetHeight, TOP = 48 + mkhH;              // 붙박이 머리(제목·탭) 아래 = 내용이 보이기 시작하는 곳
      const rF = R(el.fun);
      SCROLL = Math.max(0, Math.min(R(el.lim).y - TOP - 6, rF.y + rF.h - 700));        // 키워드: '한도로 고르기'와 깔때기가 작업 칸 아래쪽에 들어오게
      SC_FORM = Math.max(0, R(el.fs).y - TOP - 14);                                       // 광고: 문구 칸이 머리 바로 아래
      el.note.style.display = 'flex'; NH = el.note.offsetHeight + 12; el.note.style.display = 'none';

      // ---- 카메라 ----
      // 넓게 = 앱 전체. 작업 칸 = 왼쪽 메뉴·머리줄·바닥줄을 모두 뺀 화면(배율 1.21, 위 = 머리줄 아래)
      const S_WORK = 1.21, WORK: Shot = [W - W / 2 / S_WORK, 48 + H / 2 / S_WORK, S_WORK], WIDE: Shot = [W / 2, H / 2, 1];
      const k = (t: number, c: Shot): CamKey => [t, c[0], c[1], c[2], 0];
      el.note.style.display = 'flex'; const rNote = R(el.note); el.note.style.display = 'none';                 // 알림은 숨겨 둔 채로는 자리가 0 — 펼쳐서 잰다
      const rFs = up(R(el.fs), SC_FORM), rChart = R(el.chart);
      const S_FORM = 1.42, formShot: Shot = [rFs.x - 26 + W / 2 / S_FORM, rFs.y - 10 + H / 2 / S_FORM, S_FORM];   // 왼쪽 끝 = 문구 칸 바로 앞(메뉴 안 보이게)
      const noteShot: Shot = [rNote.x - 30 + W / 2 / 1.5, rNote.y - 70 + H / 2 / 1.5, 1.5];
      const chartShot: Shot = [rChart.x + rChart.w / 2, rChart.y + rChart.h / 2 - 10, 1.24];
      const a = (u: number) => T_AD + u, d = (u: number) => T_DASH + u, iq = (u: number) => T_INQ + u, b = (u: number) => T_BIZ + u, s = (u: number) => T_SUM + u;
      CAMK = [
        k(0, WIDE), k(1.6, WIDE), k(3.6, WORK), k(11.6, WORK),
        k(a(1.2), WORK), k(a(2.2), formShot), k(a(4.6), formShot), k(a(5.3), WORK), k(a(6.6), WORK), k(a(7.4), noteShot), k(a(8.4), noteShot), k(a(9.1), WORK), k(a(9.6), formShot), k(a(10.4), formShot), k(a(10.9), WORK),
        k(d(0.2), WORK), k(d(1.9), WORK), k(d(2.8), chartShot), k(d(4.0), chartShot), k(d(4.6), WORK), k(d(5.1), WIDE),
        k(iq(0.3), WIDE), k(iq(1.3), WORK), k(iq(6.0), WORK), k(iq(6.8), WIDE),
        k(b(0.1), WIDE), k(b(1.1), WORK), k(b(3.9), WORK), k(b(4.6), WIDE),
        k(s(0.1), WIDE), k(s(1.2), WORK), k(s(4.0), WORK), k(DUR, [WORK[0] - 40, WORK[1] + 8, 1.15]),
      ];
      // 좁은 화면(휴대폰, 칸 폭 ≈ 360px → 무대 배율 ≈ 0.25): 읽을 곳만 잡아 글자를 키운다 — 배율 = 그 곳이 칸에 꽉 차는 값(최대 3.2).
      // 메뉴 쪽으로는 가지 않는다(먼 휙 이동 대신 화면 전환은 제자리에서) — 왼쪽 끝은 늘 메뉴 오른쪽
      const nf = (r: Rect, smax = 3.2, ax = 0.5, ay = 0.5, pad = 18): Shot => { const sc = Math.min(smax, W / (r.w + 2 * pad), H / (r.h + 2 * pad)); return [r.x + r.w * ax, r.y + r.h * ay, sc]; };
      const n = (t: number, c: Shot): CamKey => k(t, [Math.max(c[0], 236 + W / 2 / c[2]), c[1], c[2]]);
      const part = (r: Rect, f0: number, f1: number, y0 = 0, h = r.h): Rect => ({ x: r.x + r.w * f0, y: r.y + y0, w: r.w * (f1 - f0), h });
      const rKw = R(el.kwTbl), rTot = up(R(el.tot), SCROLL), rFun = up(R(el.fun), SCROLL), rTitle = R(q('.cy-mkh h1', scr('kw')));
      const rTIn = { ...up(R(el.tIn.parentElement!), SC_FORM), w: 470 }, rDIn = { ...up(R(el.dIn.parentElement!), SC_FORM), w: 520 },   // 휴대폰: 친 글자가 있는 왼쪽만
        rPrev = up(R(el.prev), SC_FORM), rMk = up(R(el.mk), SC_FORM);
      const rTiles = R(el.tiles), rVerd = R(el.verd), rS3 = R(el.s3);
      const rRow = R(inqRows[0]), rAct = R(el.act), rRec = R(el.rec), rMet = R(el.met), rCharts = R(el.charts), rCall = R(el.call), rKpi = R(el.kpi), rSug = R(el.sug);
      const titleBox: Rect = { x: rTitle.x, y: rTitle.y - 10, w: 520, h: 130 };
      const noteBox: Rect = { ...rNote, w: 500 };
      const doneBox: Rect = { x: rNote.x, y: rNote.y, w: rNote.w * 0.62, h: rS3.y + NH + 70 - rNote.y };
      NCAMK = [
        n(0, nf(titleBox, 2.6)), n(1.4, nf(titleBox, 2.6)),
        n(2.6, nf(part(rKw, 0, 0.45, 0, 150))), n(4.6, nf(part(rKw, 0, 0.45, 0, 150))), n(5.6, nf(part(rKw, 0.55, 1, 30, 100))), n(7.2, nf(part(rKw, 0.55, 1, 30, 100))),
        n(8.6, nf({ ...rTot, w: 460 })), n(9.4, nf(part(rFun, 0, 0.62))), n(11.3, nf(part(rFun, 0, 0.62))),
        n(a(0.6), nf(part(rS3, 0, 0.6, 0, 70))), n(a(1.4), nf(rTIn, 3.0)), n(a(2.8), nf(rTIn, 3.0)), n(a(3.2), nf(rDIn, 3.0)), n(a(4.5), nf(rDIn, 3.0)), n(a(4.8), nf({ ...rPrev, y: rMk.y - 40, h: 80 }, 2.4, 0.2)),
        n(a(5.2), [720, 405, 2.0]), n(a(5.9), [720, 405, 2.0]), n(a(6.6), nf(noteBox, 3.0)), n(a(8.5), nf(noteBox, 3.0)),
        n(a(9.3), nf({ ...rTIn, y: rTIn.y + NH }, 3.0)), n(a(10.5), nf({ ...rTIn, y: rTIn.y + NH }, 3.0)), n(a(10.9), [720, 405, 2.0]), n(a(11.6), [720, 405, 2.0]),
        n(a(12.4), nf(doneBox, 2.6)), n(a(13.2), nf(doneBox, 2.6)),
        n(d(0.3), nf(part(rTiles, 0, 0.5), 3.0)), n(d(1.6), nf(part(rTiles, 0, 0.5), 3.0)), n(d(2.2), nf(part(rTiles, 0.5, 1), 3.0)), n(d(2.9), nf(part(rTiles, 0.5, 1), 3.0)),
        n(d(3.4), nf(part(rChart, 0.45, 1), 2.4)), n(d(4.2), nf(part(rChart, 0.45, 1), 2.4)), n(d(4.8), nf(part(rVerd, 0, 0.5), 3.0)), n(d(5.6), nf(part(rVerd, 0, 0.5), 3.0)),
        n(iq(0.5), nf(part(rRow, 0, 0.55), 2.8)), n(iq(1.8), nf(part(rRow, 0, 0.55), 2.8)), n(iq(2.4), nf(rRec, 2.2, 0.5, 0.42)), n(iq(3.0), nf({ ...rAct, h: 200 }, 3.0)), n(iq(4.6), nf({ ...rAct, h: 200 }, 3.0)), n(iq(5.2), nf({ ...rAct, h: 150 }, 3.0)), n(iq(7.3), nf({ ...rAct, h: 150 }, 3.0)),
        n(b(0.3), nf(part(rMet, 0, 0.42), 3.0)), n(b(1.6), nf(part(rMet, 0, 0.42), 3.0)), n(b(2.2), nf(part(rCharts, 0, 0.5), 2.4)), n(b(3.0), nf(part(rCall, 0, 0.55), 2.4, 0.5, 0.6)), n(b(5.1), nf(part(rCall, 0, 0.55), 2.4, 0.5, 0.6)),
        n(s(0.4), nf(part(rKpi, 0, 0.7), 2.6)), n(s(1.5), nf(part(rKpi, 0, 0.7), 2.6)), n(s(2.2), nf(part(rSug, 0, 1, 0, 150), 2.4)), n(s(3.6), nf(part(rSug, 0, 1, 90, 160), 2.4)), n(DUR, nf(part(rSug, 0, 1, 90, 160), 2.4)),
      ];

      // ---- 포인터(누름 = 4번째 1) · 누른 곳 = 메뉴/탭/단추 강조에도 씀 ----
      const P = (t: number, p: [number, number], down = 0): PtrKey => [t, p[0], p[1], down];
      CLICKS = [];
      const click = (t: number, p: [number, number], tag: string, before = 0.5): PtrKey[] => { CLICKS.push([t, tag]); return [P(t - before, p), P(t - 0.06, p, 1), P(t + 0.12, p)]; };
      const tabAd = C(q('[data-tab="검색광고"]', scr('kw'))), row0 = R(rows[0]);
      const tIn = C(el.tIn, 0.5, 0.5, SC_FORM), dIn = C(el.dIn, 0.62, 0.5, SC_FORM), mk = C(el.mk, 0.5, 0.5, SC_FORM), mk2: [number, number] = [mk[0], mk[1] + NH], tIn2: [number, number] = [rTIn.x + 230, tIn[1] + NH];
      // 확인창 단추: 창이 무대 가운데에 놓이므로 실제로 펼쳐 잰다(그린 직후 다시 숨김)
      const dlgGo: [number, number] = [0, 0];
      { el.dlg.style.display = 'grid'; const r = R(el.dlgGo); dlgGo[0] = r.x + r.w / 2; dlgGo[1] = r.y + r.h / 2; el.dlg.style.display = 'none'; }
      const modeA = C(el.modeA, 0.3, 0.5);
      const navC = (id: string) => C(q(`[data-nav="${id}"]`), 0.42, 0.5);
      const rowC: [number, number] = [rRow.x + rRow.w * 0.9, rRow.y + rRow.h / 2];
      const sel = C(el.stSel), go = C(el.goBtn);
      el.opts.style.display = 'block'; const opt = C(el.opt); el.opts.style.display = 'none';
      const runC = C(el.run);
      PTRK = [
        P(0, [1180, 700]), P(0.9, [1180, 700]), P(3.2, [1040, 520]),
        P(5.0, [row0.x + row0.w * 0.66, row0.y + row0.h / 2]), P(7.0, [row0.x + row0.w * 0.68, row0.y + row0.h / 2 + 4]),
        P(8.6, [rTot.x + 420, rTot.y + 16]), P(9.8, [rFun.x + 660, rFun.y + 64]), P(10.4, [rFun.x + 668, rFun.y + 66]),
        ...click(11.38, tabAd, 'tab', 0.6),
        P(a(0.9), [tIn[0] + 120, tIn[1] + 60]), ...click(a(A.t1), tIn, 'in', 0.6), P(a(2.6), [tIn[0] + 60, tIn[1] + 40]),
        ...click(a(A.d1), dIn, 'in', 0.4), P(a(4.4), [dIn[0] + 40, dIn[1] + 50]),
        ...click(a(A.mk1), mk, 'mk', 0.4), ...click(a(A.ok1), dlgGo, 'dlg', 0.6), P(a(6.9), [dlgGo[0] + 40, dlgGo[1] + 120]), P(a(8.6), [dlgGo[0] + 50, dlgGo[1] + 124]),
        ...click(a(A.t2), tIn2, 'in', 0.6), P(a(10.4), [tIn2[0] + 20, tIn2[1] + 34]),
        ...click(a(A.mk2), mk2, 'mk', 0.3), ...click(a(A.ok2), dlgGo, 'dlg', 0.5), P(a(12.4), [modeA[0] + 160, modeA[1] + 160]),
        ...click(a(A.mode), modeA, 'mode', 0.6),
        P(d(1.2), [rTiles.x + rTiles.w * 0.55, rTiles.y + 100]), P(d(2.6), [rChart.x + 14 + TIPX, rChart.y + 120]), P(d(3.9), [rChart.x + 16 + TIPX, rChart.y + 122]),
        ...click(T_INQ - 0.12, navC('inq'), 'nav:inq', 0.7),
        P(iq(1.2), [rowC[0] - 60, rowC[1] + 50]), ...click(iq(Q.open), rowC, 'row', 0.6),
        ...click(iq(Q.sel), sel, 'sel', 0.7), ...click(iq(Q.pick), opt, 'opt', 0.45), ...click(iq(Q.go), go, 'go', 0.7), P(iq(6.0), [go[0] + 20, go[1] + 90]),
        ...click(T_BIZ - 0.12, navC('biz'), 'nav:biz', 0.8), P(b(1.5), [rMet.x + 300, rMet.y + 120]), P(b(3.4), [rCall.x + rCall.w * 0.6, rCall.y + rCall.h + 40]),
        ...click(T_SUM - 0.12, navC('mk'), 'nav:mk', 0.8),
        P(s(2.2), [runC[0] - 170, runC[1] + 24]), P(s(3.2), runC), P(DUR, [runC[0] + 4, runC[1] + 2]),
      ];
    },
    render(t, narrow) {
      {
        const c = camAt(narrow ? NCAMK : CAMK, t) as [number, number, number, number];
        c[2] *= 1 + 0.015 * clamp01((1.15 - c[2]) / 0.15);                         // 넓은 장면만 살짝 넘치게(기울기로 가장자리가 비지 않게)
        c[3] = lerp(-1.1, 1.1, t / DUR);                                            // 좌우 기울기 = 한 방향으로 천천히
        el.world.style.transform = camCss(clampCam(c, W, H), W / 2, H / 2);
      }
      const [, sid, navOn, tab] = scrAt(t);
      screens.forEach((sc, i) => { const st = SCR[i], nx = SCR[i + 1]; const al = (st[0] === 0 ? 1 : seg(t, st[0], 0.18)) * (nx ? 1 - seg(t, nx[0], 0.18) : 1); sc.style.opacity = al.toFixed(3); sc.style.visibility = al > 0.001 ? 'visible' : 'hidden'; });
      // 누르기 직전 0.45초 = 마우스가 올라간 상태
      const hovTag = CLICKS.find(([c]) => t > c - 0.45 && t < c + 0.05)?.[1] ?? '';
      navs.forEach((nv) => { nv.classList.toggle('on', nv.dataset.nav === navOn); nv.classList.toggle('hov', hovTag === `nav:${nv.dataset.nav}` && nv.dataset.nav !== navOn); });
      tabEls.forEach((tb) => { tb.classList.toggle('on', tb.dataset.tab === tab); tb.classList.toggle('hov', hovTag === 'tab' && tb.dataset.tab === '검색광고' && tab !== '검색광고'); });

      // ---- 키워드: 새벽 수집 → 표가 참 → 한도로 고르기 → 클릭·문의·손님 ----
      if (sid === 'kw') {
        const collecting = t < 2.6;
        el.freshT.textContent = collecting ? '수집 중 — 검색광고 키워드 도구 · 지식iN · 블로그 문서 수' : '10월 14일 05:12 수집 · 검색어 412개 중 산재 관련 287개';
        el.dot.style.opacity = collecting ? (0.4 + 0.6 * Math.abs(Math.sin(t * 3.2))).toFixed(2) : '1';
        el.freshB.textContent = collecting ? '수집 중…' : '지금 최신화';
        rows.forEach((r, i) => { const al = outExpo((t - 1.0 - i * 0.16) / 0.5); r.style.opacity = al.toFixed(3); r.style.transform = `translateY(${(6 * (1 - al)).toFixed(1)}px)`; r.classList.toggle('hl', i === 0 && t > 4.8 && t < 8.0); });
        const kk = outExpo(clamp01((t - 1.0) / 2.4));
        el.kwN.textContent = num(287 * kk); el.c0.textContent = num(287 * kk); el.c1.textContent = num(41 * kk); el.c2.textContent = num(96 * kk); el.c3.textContent = num(150 * kk);
        el.kwTime.textContent = t > 2.6 ? '기회 점수순' : '';
        el.kwIn.style.transform = `translateY(${(-soft((t - 7.4) / 1.3) * SCROLL).toFixed(1)}px)`;
        el.tot1.textContent = `${Math.round(count(t, 8.5, 0.9, 6))}개`; el.tot2.textContent = won(count(t, 8.5, 0.9, 97400)); el.tot3.textContent = `${num(count(t, 8.5, 0.9, 96))}회`;
        el.f1.textContent = num(count(t, 9.1, 0.8, 96)); el.f2.textContent = num(count(t, 9.6, 0.7, 3)); el.f3.textContent = num(count(t, 10.1, 0.6, 1));
      }
      // ---- 검색광고 ③ 광고그룹 만들기: 문구 → 만들기 → 확인창 → 엔진이 막음 → 고쳐서 다시 → 완료 ----
      if (sid === 'ad') {
        const u = t - T_AD;
        el.adIn.style.transform = `translateY(${(-adScroll(u)).toFixed(1)}px)`;
        const tt = titleAt(u), dd = typed(DESC, clamp01((u - A.tD[0]) / (A.tD[1] - A.tD[0])));
        const caret = '<i class="cy-car"></i>';
        const tFocus = (u > A.t1 && u < A.d1) || (u > A.t2 && u < A.mk2), dFocus = u > A.d1 && u < A.mk1;
        el.tIn.innerHTML = (tt || '') + (tFocus ? caret : '');
        el.dIn.innerHTML = (dd || '') + (dFocus ? caret : '');
        el.tIn.className = `cy-in${tFocus ? ' foc' : ''}`; el.dIn.className = `cy-in${dFocus ? ' foc' : ''}`;
        el.tN.textContent = `${tt.length}/15자`; el.dN.textContent = `${dd.length}/45자 · 20자 이상`;
        el.pT.textContent = tt || '제목'; el.pD.textContent = dd || '설명';
        el.mk.classList.toggle('hov', hovTag === 'mk');
        const dlgA = Math.max(seg(u, A.dlg1, 0.18) * (1 - seg(u, A.ok1 + 0.05, 0.15)), seg(u, A.dlg2, 0.18) * (1 - seg(u, A.ok2 + 0.05, 0.15)));
        el.dlg.style.display = dlgA > 0.002 ? 'grid' : 'none'; el.dlg.style.opacity = dlgA.toFixed(3);
        (el.dlg.firstElementChild as HTMLElement).style.transform = `translateY(${(8 * (1 - dlgA)).toFixed(1)}px)`;
        el.dlgCopy.textContent = `광고 문구: 새로 씁니다 — 「${u > A.dlg2 - 0.1 ? GOOD : BAD}」 / ${DESC}(네이버 검수 뒤 노출)`;
        el.dlgGo.classList.toggle('hov', hovTag === 'dlg');
        const okDone = u >= A.done, err = u >= A.err && !okDone;
        el.note.style.display = u >= A.err ? 'flex' : 'none';
        el.note.className = `cy-note ${okDone ? 'ok' : 'dng'}`;
        el.note.firstElementChild!.innerHTML = ICON[okDone ? 'check' : 'alert'];
        el.noteT.textContent = okDone ? '광고그룹' : '멈췄습니다';
        el.noteP.textContent = okDone ? `「${GROUP}」 광고그룹을 만들었습니다 — 하루 7,140원 · 문구 1개는 네이버 검수 뒤 노출` : ENGINE_NO;
        el.note.style.opacity = (okDone ? seg(u, A.done, 0.25) : err ? seg(u, A.err, 0.25) : 0).toFixed(3);
        el.s3.className = `cy-step ${okDone ? 'done' : 'todo'}`;
        el.s3S.innerHTML = okDone ? `「${GROUP}」 · 하루 7,140원 · 검색어 0개` : '검색어는 광고그룹에 들어갑니다. 하루 예산이 켜진 파워링크 그룹만 고를 수 있습니다.';
        el.s3T.innerHTML = okDone ? `${svg('check')}완료` : `${svg('dot')}할 일`;
        el.modeA.classList.toggle('hov', hovTag === 'mode');
      }
      // ---- 성과 한눈에: 숫자 → 일별 추이 → 그날 값 → 잘 되는 것·손볼 것 ----
      if (sid === 'dash') {
        const u = t - T_DASH;
        const vals: [number, (v: number) => string, string][] = [[14280, (v) => num(v), '▲ 12%'], [437, (v) => num(v), '▲ 18%'], [3.06, (v) => `${v.toFixed(2)}%`, '▲ 0.2%p'], [384200, (v) => won(v), '▼ 4%'], [879, (v) => `${num(v)}원`, '▼ 19%'], [3.4, (v) => `${v.toFixed(1)}위`, '▲ 0.6계단']];
        vals.forEach(([v, f, dlt], i) => { el['ti' + i].textContent = f(count(u, 0.4 + i * 0.1, 1.1, v)); el['td' + i].textContent = u > 1.3 + i * 0.1 ? dlt : ''; });
        el.dl.querySelectorAll<SVGPathElement>('path[data-l]').forEach((p, i) => { const L = 2600; p.setAttribute('stroke-dasharray', `${L}`); p.setAttribute('stroke-dashoffset', `${(L * (1 - soft((u - 0.7 - i * 0.2) / 2.0))).toFixed(1)}`); });
        const tipA = seg(u, 3.0, 0.25) * (1 - seg(u, 4.4, 0.25));
        el.tip.style.opacity = tipA.toFixed(3); el.hl.setAttribute('opacity', tipA.toFixed(3));
        el.vg.style.opacity = seg(u, 3.6, 0.5).toFixed(3); el.va.style.opacity = seg(u, 3.9, 0.5).toFixed(3);
      }
      // ---- 문의·상담: 광고로 온 새 문의 → 상담 열기 → 상태 '착수 검토' → 고객·사건 정보 입력 → 착수 전환 완료 ----
      if (sid === 'inq') {
        const u = t - T_INQ;
        const nk = outExpo((u - Q.row) / 0.6);
        inqRows[0].style.opacity = nk.toFixed(3); inqRows[0].style.transform = `translateY(${(-10 * (1 - nk)).toFixed(1)}px)`;
        inqRows[0].classList.toggle('hl', u > Q.row);
        el.pi1.textContent = u > Q.row ? '6' : '5'; el.sg0.textContent = u > Q.row ? '6' : '5'; el.sg1.textContent = u > Q.row ? '2' : '1'; el.inqN.textContent = `${u > Q.row ? 6 : 5}건 · 내부망 실명 표시`;
        const det = seg(u, Q.open + 0.08, 0.2);
        el.inqList.style.opacity = (1 - det).toFixed(3); el.inqList.style.visibility = det < 0.999 ? 'visible' : 'hidden';
        el.inqDet.style.opacity = det.toFixed(3); el.inqDet.style.visibility = det > 0.001 ? 'visible' : 'hidden';
        const st = u < Q.pick ? '새 문의' : u < Q.go + 0.1 ? '착수 검토' : '착수 전환';
        el.detSt.innerHTML = `<span class="cy-pill ${st === '착수 전환' ? 'ok' : st === '착수 검토' ? 'att' : ''}">${st}</span>`;
        const open = u > Q.sel && u < Q.pick + 0.05;
        el.stSel.textContent = st === '착수 전환' ? '착수 검토' : st; el.stSel.className = `cy-in sel${open ? ' foc' : ''}`;
        el.opts.style.display = open ? 'block' : 'none';
        el.opt.className = u > Q.pick - 0.3 ? 'hov' : '';
        el.goT.textContent = u < Q.pick ? '착수하고 고객·사건 만들기' : '고객·사건 정보 입력';
        el.goBtn.classList.toggle('hov', hovTag === 'go');
        const conv = u >= Q.go + 0.1;
        el.actLive.style.display = conv ? 'none' : 'flex'; el.conv.style.display = conv ? 'flex' : 'none'; el.conv.style.opacity = seg(u, Q.go + 0.1, 0.25).toFixed(3);
      }
      // ---- 경영 분석(영업) ----
      if (sid === 'biz') {
        const u = t - T_BIZ;
        el.m1.textContent = `${num(count(u, 0.4, 0.9, 38))}건`; el.m2.textContent = `${num(count(u, 0.5, 0.9, 32))}%`;
        el.fb.querySelectorAll<HTMLElement>('.cy-bar').forEach((bar, i) => { const v = [38, 24, 12][i], kk = soft((u - 0.9 - i * 0.25) / 1.0); (bar.querySelector('i') as HTMLElement).style.width = `${(v / 38) * 100 * kk}%`; (bar.querySelector('b') as HTMLElement).textContent = kk > 0.02 ? `${Math.round(v * kk)}` : ''; });
        el.kb.querySelectorAll<HTMLElement>('.cy-bar').forEach((bar, i) => { const v = [4, 3, 2, 2, 1][i], kk = soft((u - 1.3 - i * 0.16) / 0.9); (bar.querySelector('i') as HTMLElement).style.width = `${(v / 4) * 100 * kk}%`; (bar.querySelector('b') as HTMLElement).textContent = kk > 0.02 ? `${Math.round(v * kk)}` : ''; });
        el.r1.textContent = won(count(u, 2.4, 1.0, 3380000), 1000); el.r2.textContent = won(count(u, 2.5, 1.0, 281700));
        el.r3.textContent = won(count(u, 2.6, 1.0, 550000), 10000); el.r4.textContent = count(u, 2.7, 1.0, 0.51).toFixed(2);
      }
      // ---- 마케팅 요약: 결과가 다시 데이터로 → 실행 제안 ----
      if (sid === 'sum') {
        const u = t - T_SUM;
        el.k1.textContent = won(count(u, 0.4, 1.0, 1146000), 1000); el.k2.textContent = `${num(count(u, 0.5, 1.0, 13))}건`; el.k3.textContent = `${num(count(u, 0.6, 1.0, 5))}건`;
        ['su1', 'su2', 'su3'].forEach((kk, i) => { const al = outExpo((u - 1.2 - i * 0.3) / 0.6); el[kk].style.opacity = al.toFixed(3); el[kk].style.transform = `translateY(${(8 * (1 - al)).toFixed(1)}px)`; });
        chanRows.forEach((r, i) => { r.style.opacity = outExpo((u - 1.5 - i * 0.12) / 0.5).toFixed(3); });
        el.run.classList.toggle('hov', u > 3.0);
      }
      // ---- 포인터 + 누른 자리 표시 ----
      const p = ptrAt(PTRK, t);
      el.ptr.style.transform = `translate(${(p.x - 3).toFixed(1)}px, ${(p.y - 2).toFixed(1)}px) scale(${p.down ? 0.86 : 1})`;
      el.ptr.style.opacity = (seg(t, 0.5, 0.4) * (1 - seg(t, DUR - 0.9, 0.4))).toFixed(3);
      const ck = CLICKS.find(([c]) => t >= c - 0.06 && t < c + 0.45);
      if (ck) { const kk = clamp01((t - ck[0] + 0.06) / 0.5); el.ring.style.opacity = (0.5 * (1 - kk)).toFixed(3); el.ring.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${(0.5 + 0.7 * kk).toFixed(3)})`; }
      else el.ring.style.opacity = '0';
    },
  };
}
