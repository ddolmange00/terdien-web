// OptiFrame 대표 장면 — 실제 앱(orca/EVdesign ui/desk, Svelte, 2026-10-13 'CAE 화면' + '모서리 각지게' 반영) 화면을 HTML + three.js 로 그대로 다시 지은 제품 영상.
// 화면·문구·색·크기 = 앱 소스(style.css · App.svelte · JobMonitor.svelte · charts/*.svelte · Scene.svelte · viz.ts · studio.ts) 그대로. 모서리 0, 1px 선, 장식 빛 없음.
// 데이터 = 실제 설계 기록 ev-f7366259875280ebc931(초기안 r1 S355 강관 58부재 271.26 kg → 수정안 r2 6082-T6 알루미늄 51부재 100.01 kg, 같은 하중·지지 재해석).
// 이야기: 쇼룸(플랫폼 고름) → 조건 설정(X-ray · 치수선) → 생성 작업(형상 → 구조 해석) → 테스트룸(응력 · 하중 · 변형) → AI 재설계 작업 → 전후 비교(63.1%).
import { clamp01, lerp, seg, soft, outExpo, camAt, camCss, clampCam, ptrAt, type CamKey, type PtrKey, type UiFilm } from '../uifilm/player';
import { createOfScene, turbo, type OfData, type OfScene, type View, type Mode } from './scene3d';

const W = 1440, H = 810, HD = 60, FT = 30, WS = H - HD - FT;     // 머리 60 · 바닥 30 · 작업 칸 720
const T_MIS = 6.0, T_JOB = 12.0, T_TEST = 17.5, T_RJ = 29.0, T_CMP = 32.4, DUR = 44;
const UI = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', system-ui, sans-serif";
const MONO = "'Geist Mono', 'JetBrains Mono', 'IBM Plex Mono', Consolas, ui-monospace, monospace";
const C = { bg: '#05070a', p0: '#080b0f', p1: '#0c1015', p2: '#11171e', p3: '#18202a', p4: '#1f2933', line: '#1e2731', line2: '#2b3743', line3: '#3a4a59', ink: '#e6ebef', ink2: '#a3aeb9', ink3: '#6f7b87', acc: '#7cc4ff', acc2: '#b4ddff', accS: '#122638', accL: '#2c4d68', ok: '#3ddc84', pre: '#60a5fa', stale: '#f59e0b', unk: '#8c96a0', fx: '#e08a68', crit: '#f0555c', load: '#ff8a4c', sup: '#4ade80' };
const nf = (v: number, d = 2) => v.toLocaleString('ko-KR', { maximumFractionDigits: d });
const TURBO_CSS = 'linear-gradient(90deg,#23171b 0%,#4b4ccc 8.3%,#3887f9 16.7%,#26bde1 25%,#2fe5ad 33.3%,#58fb79 41.7%,#96fa50 50%,#d5e336 58.3%,#ffb827 66.7%,#ff801d 75%,#e34613 83.3%,#ad1905 91.7%,#900d00 100%)';
// 화면: [시작, 화면, 머리 단계(1..4), 3D 칸 왼쪽 패널 폭, 오른쪽 패널 폭]
const SCR: [number, string, number, number, number][] = [[0, 'show', 1, 0, 0], [T_MIS, 'mission', 2, 404, 0], [T_JOB, 'job', 2, 300, 388], [T_TEST, 'test', 3, 276, 348], [T_RJ, 'rjob', 3, 300, 388], [T_CMP, 'compare', 4, 276, 348]];
const scrAt = (t: number) => { let s = SCR[0]; for (const x of SCR) if (t >= x[0]) s = x; return s; };
// 작업 단계(JobMonitor.svelte) — [제목, 단계 키, 설명], 시작 시각(작업 화면 안)
const BUILD: [string, string, string][] = [['작업 대기열', 'QUEUED', '계산 슬롯을 기다립니다 · 동시 실행 1'], ['형상 생성', 'GEOMETRY', '입체 골격 노드·부재, 배터리·모터·좌석·바퀴 배치, 외장 mesh'], ['구조 해석', 'STRUCTURAL_ANALYSIS', '하중 사례별 실제 3D 보 요소 해석 · 평형 검사'], ['모델 추론 · 차량 평가', 'SURROGATE_AND_VEHICLE', '학습 모델 추론(연결 시) · 정상속도 주행 방정식'], ['결과 저장', 'SAVED', '불변 설계 record와 계산 결과 저장']];
const BUILD_T = [0, 0.6, 2.6, 4.2, 4.9, 5.35];
const REDO: [string, string, string][] = [['작업 대기열', 'QUEUED', '계산 슬롯을 기다립니다 · 동시 실행 1'], ['초기 재현 · 후보 탐색', 'REPRODUCING_INITIAL_AND_SEARCHING', '같은 하중·지지로 재료·단면·두께·부재 후보를 실제 solver로 평가'], ['최종 재해석', 'FINAL_REANALYSIS', '선택 후보를 초기안과 동일한 하중 행렬로 다시 해석'], ['저장 · 전후 비교', 'SAVED', '수정 revision과 해결·잔존·신규 문제 기록']];
const REDO_T = [0, 0.4, 2.2, 2.9, 3.3];
const ROLE: Record<string, string> = { side_sill: '사이드 실', roof_rail: '루프 레일', floor_crossmember: '플로어 크로스멤버', roof_crossmember: '루프 크로스멤버', pillar: '필러', diagonal: '대각 보강', brace: '보강재' };
const CL: Record<string, string> = { bending: '굽힘 강성', torsion: '비틀림 강성', displacement: '최대 변위', parent_yield: '모재 항복', member_euler_buckling: '부재 좌굴', target_mass: '목표 프레임 질량', welded_joint_safety: '용접 접합부 정밀 안전성', local_plate_buckling: '국부 판 좌굴' };

const CSS = `
.of { position:absolute; inset:0; background:${C.bg}; color:${C.ink}; font:400 13px/1.5 ${UI}; -webkit-font-smoothing:antialiased; overflow:hidden; letter-spacing:-.005em; }
.of * { box-sizing:border-box; border-radius:0 !important; }
.of .mono { font-family:${MONO}; font-variant-numeric:tabular-nums; letter-spacing:-.01em; }
.of .eb { font:600 10px ${MONO}; letter-spacing:.16em; text-transform:uppercase; color:${C.ink3}; }
.of .ph { display:flex; align-items:center; gap:8px; font:500 9.5px ${MONO}; letter-spacing:.14em; text-transform:uppercase; color:${C.ink3}; margin:16px 0 8px; } .of .ph::after { content:''; flex:1; height:1px; background:${C.line2}; }
.of .bdg { display:inline-flex; align-items:center; font:500 9.5px ${MONO}; letter-spacing:.04em; padding:1px 6px; border:1px solid; white-space:nowrap; }
.of .bdg.v { color:${C.ok}; border-color:#2d6b49; background:#3ddc8410; } .of .bdg.p { color:${C.pre}; border-color:#2f5584; background:#60a5fa10; } .of .bdg.u { color:${C.unk}; border-color:${C.line3}; border-style:dashed; }
.of .chp { display:inline-flex; align-items:center; gap:5px; font:500 10px ${MONO}; padding:2px 7px; border:1px solid ${C.line2}; color:${C.ink2}; background:#0b1016cc; white-space:nowrap; }
.of .chp.fx { color:${C.fx}; border-color:#6b3e2d; } .of .chp.in { color:${C.load}; border-color:#6b3c22; } .of .chp.calc { color:${C.acc}; border-color:${C.accL}; }
.of .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:34px; padding:7px 12px; background:${C.p3}; border:1px solid ${C.line2}; color:${C.ink}; font:500 12px ${UI}; white-space:nowrap; }
.of .btn.on { background:${C.accS}; border-color:${C.accL}; color:${C.acc2}; }
.of .pri { display:flex; align-items:center; justify-content:space-between; gap:10px; min-height:42px; padding:0 16px; background:${C.acc}; color:#07121c; font:650 14px ${UI}; border:0; }
.of .pri.hov { background:${C.acc2}; } .of .btn.hov { border-color:${C.line3}; background:${C.p4}; }
/* 머리 */
.of-hd { position:absolute; left:0; right:0; top:0; height:${HD}px; display:flex; align-items:center; gap:24px; padding:0 20px; background:${C.p0}; border-bottom:1px solid ${C.line2}; z-index:5; }
.of-brand { display:flex; align-items:center; gap:10px; } .of-mark { width:30px; height:30px; display:grid; place-items:center; background:${C.accS}; border:1px solid ${C.accL}; font:800 14px ${UI}; color:${C.acc}; } .of-mark small { font:700 11px ${UI}; color:${C.ink}; margin-left:1px; }
.of-brand b { display:block; font:700 16px ${UI}; letter-spacing:-.03em; } .of-brand span { display:block; font:500 8.5px ${MONO}; letter-spacing:.18em; color:${C.ink3}; }
.of-steps { position:absolute; left:50%; top:0; height:${HD}px; transform:translateX(-50%); display:flex; align-items:center; gap:10px; }
.of-st { position:relative; display:flex; align-items:center; gap:8px; height:${HD}px; font:500 12px ${UI}; color:${C.ink3}; padding:0 4px; }
.of-st i { width:22px; height:18px; display:grid; place-items:center; font:500 9px ${MONO}; font-style:normal; border:1px solid ${C.line3}; color:${C.ink3}; }
.of-st.done i { border-color:#2d6b49; background:#3ddc8412; color:${C.ok}; } .of-st.done { color:${C.ink2}; }
.of-st.on { color:${C.ink}; } .of-st.on i { background:${C.acc}; border-color:${C.acc}; color:#07121c; } .of-st.on::after { content:''; position:absolute; left:10px; right:10px; bottom:0; height:2px; background:${C.acc}; }
.of-ln { width:34px; height:1px; background:${C.line3}; } .of-ln.done { background:${C.accL}; }
.of-hr { margin-left:auto; display:flex; align-items:center; gap:10px; font:500 10px ${MONO}; color:${C.ink2}; }
.of-hr .eng { display:flex; align-items:center; gap:7px; padding:5px 9px; border:1px solid ${C.line2}; } .of-hr .eng i { width:6px; height:6px; background:${C.ok}; } .of-hr .eng span { color:${C.ink3}; }
.of-hr .btn { min-height:32px; background:transparent; font-size:11px; }
/* 바닥 상태줄 */
.of-ft { position:absolute; left:0; right:0; bottom:0; height:${FT}px; display:flex; align-items:center; background:#07090d; border-top:1px solid ${C.line}; font:400 10px ${MONO}; color:${C.ink3}; z-index:5; }
.of-ft span { padding:0 12px; border-right:1px solid ${C.line}; white-space:nowrap; } .of-ft span:first-child { display:flex; align-items:center; gap:6px; } .of-ft span:first-child i { width:6px; height:6px; background:${C.ok}; } .of-ft .r { margin-left:auto; border-right:0; border-left:1px solid ${C.line}; }
/* 작업 칸 */
.of-ws { position:absolute; left:0; right:0; top:${HD}px; height:${WS}px; overflow:hidden; }
.of-ws canvas { position:absolute; left:0; top:0; width:${W}px; height:${WS}px; display:block; }
.of-vig { position:absolute; inset:0; pointer-events:none; background:radial-gradient(ellipse 75% 70% at 50% 48%, transparent 55%, #000a 100%), linear-gradient(180deg, #05070a99, transparent 18%, transparent 82%, #05070acc); }
.of-scr { position:absolute; inset:0; }
.of-pl { position:absolute; top:0; bottom:0; background:${C.p1}; overflow:hidden; padding:26px 22px; }
.of-pl.l { left:0; border-right:1px solid ${C.line2}; } .of-pl.r { right:0; border-left:1px solid ${C.line2}; }
.of-pl h1 { margin:6px 0 0; font:700 23px/1.25 ${UI}; letter-spacing:-.03em; } .of-pl .intro { margin:8px 0 0; color:${C.ink2}; font-size:12.5px; line-height:1.55; }
.of-lbl { position:absolute; } .of-lbl h2 { margin:4px 0 6px; font:700 22px ${UI}; letter-spacing:-.03em; } .of-lbl .row { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
.of-lab3 { position:absolute; transform:translate(-50%,-50%); padding:3px 7px; background:#0a1118ee; border:1px solid ${C.accL}; font:600 10.5px ${MONO}; color:${C.acc2}; white-space:nowrap; pointer-events:none; }
.of-lab3.ld { border-color:#7a3f1f; color:${C.load}; } .of-lab3 small { display:block; font:400 8.5px ${MONO}; color:${C.ink3}; }
/* 쇼룸 */
.of-sh-t { position:absolute; left:0; right:0; top:6.5%; text-align:center; } .of-sh-t .eb b { color:${C.acc}; font-weight:600; }
.of-sh-t h1 { margin:10px 0 4px; font:700 60px/1 ${UI}; letter-spacing:-.05em; } .of-sh-t p { margin:0; color:${C.ink2}; font-size:14px; }
.of-arr { position:absolute; top:44%; width:40px; height:48px; display:grid; place-items:center; border:1px solid ${C.line2}; background:#0b1016cc; } .of-arr svg { width:16px; height:16px; stroke:${C.ink2}; fill:none; stroke-width:1.6; }
.of-card { position:absolute; left:50%; bottom:36px; width:760px; transform:translateX(-50%); background:#0b1016f2; border:1px solid ${C.line2}; padding:14px 16px 12px; }
.of-seg5 { display:grid; grid-template-columns:repeat(5,1fr); border:1px solid ${C.line2}; } .of-seg5 div { display:flex; flex-direction:column; align-items:center; gap:3px; padding:8px 0 6px; font:500 11px ${UI}; color:${C.ink3}; border-left:1px solid ${C.line2}; } .of-seg5 div:first-child { border-left:0; }
.of-seg5 div.on { background:#1d3a52; color:${C.ink}; box-shadow:inset 0 -2px 0 ${C.acc}; }
.of-spec { display:grid; grid-template-columns:repeat(5,1fr); margin-top:12px; } .of-spec div { padding:0 10px; border-left:1px solid ${C.line}; font:400 10px ${MONO}; color:${C.ink3}; } .of-spec div:first-child { border-left:0; padding-left:2px; }
.of-spec b { display:block; font:500 21px ${MONO}; color:${C.ink}; margin:2px 0; letter-spacing:-.02em; } .of-cnt { margin:10px 0; font:400 10.5px ${MONO}; color:${C.ink2}; } .of-foot { margin-top:8px; font:400 10px ${UI}; color:${C.ink3}; text-align:center; }
/* 조건 설정 */
.of-tabs { display:grid; grid-template-columns:repeat(3,1fr); gap:1px; background:${C.line2}; border:1px solid ${C.line2}; margin-top:16px; } .of-tabs div { display:flex; align-items:center; gap:7px; padding:9px 10px; background:${C.p1}; font:500 12px ${UI}; color:${C.ink3}; }
.of-tabs div i { width:16px; height:16px; display:grid; place-items:center; border:1px solid ${C.line3}; font:600 9px ${MONO}; font-style:normal; } .of-tabs div.on { background:${C.p2}; color:${C.ink}; box-shadow:inset 0 -2px 0 ${C.acc}; } .of-tabs div.on i { border-color:${C.acc}; color:${C.acc}; }
.of-pl h2 { margin:18px 0 10px; font:650 15px ${UI}; }
.of-fld { margin-bottom:12px; } .of-fld .top { display:flex; align-items:center; justify-content:space-between; } .of-fld .top span { font:500 12px ${UI}; color:${C.ink2}; }
.of-fld .num { display:flex; align-items:center; width:118px; height:30px; background:${C.p0}; border:1px solid ${C.line2}; padding:0 8px; font:500 12.5px ${MONO}; } .of-fld .num em { margin-left:auto; font-style:normal; color:${C.ink3}; font-size:10.5px; }
.of-fld .num.foc { border-color:${C.acc}; }
.of-rng { position:relative; height:14px; margin-top:6px; } .of-rng::before { content:''; position:absolute; left:0; right:0; top:6px; height:3px; background:${C.p3}; } .of-rng i { position:absolute; left:0; top:6px; height:3px; background:${C.acc}; } .of-rng b { position:absolute; top:0; width:6px; height:14px; margin-left:-3px; background:${C.ink}; }
.of-sc { display:flex; justify-content:space-between; font:400 9.5px ${MONO}; color:${C.ink3}; margin-top:2px; }
.of-note { font:400 11px/1.5 ${UI}; color:${C.ink3}; padding:8px 10px; border:1px solid ${C.line}; background:${C.p0}; }
.of-sub { position:absolute; left:0; right:0; bottom:0; padding:14px 22px 16px; background:${C.p1}; border-top:1px solid ${C.line2}; } .of-sub small { display:block; margin-top:7px; font:400 9px ${MONO}; letter-spacing:.06em; color:${C.ink3}; text-align:center; }
.of-chk { position:absolute; right:20px; top:6px; width:250px; border:1px solid ${C.line2}; padding:10px 12px; background:#0b1016ee; } .of-chk h4 { margin:0 0 6px; font:600 12px ${UI}; }
.of-chk div { display:grid; grid-template-columns:16px 1fr auto; gap:8px; align-items:center; padding:5px 0; border-top:1px solid ${C.line}; font:400 11px ${UI}; color:${C.ink2}; } .of-chk div i { width:16px; height:16px; display:grid; place-items:center; border:1px solid #2d6b49; color:${C.ok}; font:700 10px ${MONO}; font-style:normal; } .of-chk div b { font:500 10.5px ${MONO}; color:${C.ink}; }
.of-lay { position:absolute; left:50%; bottom:16px; transform:translateX(-50%); display:flex; gap:0; align-items:center; } .of-lay .btn { min-height:30px; padding:5px 12px; font-size:11.5px; margin-left:-1px; }
.of-strip { display:flex; gap:0; margin-top:10px; } .of-strip span { padding:2px 10px; border-left:1px solid ${C.line2}; font:400 10.5px ${MONO}; color:${C.ink2}; } .of-strip span:first-child { border-left:0; padding-left:0; } .of-strip b { color:${C.ink}; font-weight:500; }
/* 작업 감시 */
.of-deck { display:grid; gap:0; } .of-deck h5 { margin:12px 0 4px; font:600 11px ${UI}; color:${C.ink2}; } .of-deck div { display:flex; justify-content:space-between; gap:8px; padding:4px 0; border-bottom:1px dashed ${C.line}; font:400 11px ${UI}; color:${C.ink3}; } .of-deck div b { font:500 11px ${MONO}; color:${C.ink}; }
.of-job h1 { font-size:21px; } .of-jid { display:flex; align-items:center; gap:10px; margin-top:10px; font:500 11px ${MONO}; color:${C.ink2}; } .of-jst { display:inline-flex; align-items:center; gap:6px; padding:2px 7px; border:1px solid ${C.accL}; color:${C.acc}; font:500 10px ${MONO}; } .of-jst i { width:6px; height:6px; background:currentColor; }
.of-clk { margin-top:14px; padding:10px 12px; border:1px solid ${C.line2}; background:${C.p0}; } .of-clk small { font:400 10px ${UI}; color:${C.ink3}; } .of-clk b { display:block; font:500 34px ${MONO}; letter-spacing:-.02em; margin:2px 0; } .of-clk em { font:400 9.5px ${MONO}; font-style:normal; color:${C.ink3}; }
.of-pipe { margin-top:14px; border:1px solid ${C.line2}; } .of-pipe > div { position:relative; display:grid; grid-template-columns:22px 1fr auto; gap:10px; align-items:start; padding:9px 10px; border-top:1px solid ${C.line}; } .of-pipe > div:first-child { border-top:0; }
.of-pipe i { width:22px; height:20px; display:grid; place-items:center; border:1px solid ${C.line3}; font:500 9.5px ${MONO}; font-style:normal; color:${C.ink3}; } .of-pipe b { display:block; font:600 12px ${UI}; color:${C.ink2}; } .of-pipe small { display:block; font:400 10px/1.4 ${UI}; color:${C.ink3}; margin-top:2px; } .of-pipe em { font:400 10px ${MONO}; font-style:normal; color:${C.ink3}; white-space:nowrap; }
.of-pipe .done i { border-color:#2d6b49; color:${C.ok}; background:#3ddc8412; } .of-pipe .done b { color:${C.ink}; }
.of-pipe .act { background:${C.accS}; } .of-pipe .act i { background:${C.acc}; border-color:${C.acc}; color:#07121c; } .of-pipe .act b { color:${C.ink}; } .of-pipe .act em { color:${C.acc}; }
.of-pipe .act::after { content:''; position:absolute; left:0; bottom:0; height:2px; width:30%; background:${C.acc}; transform:translateX(var(--bar)); }
.of-log { margin-top:12px; font:400 10px/1.6 ${MONO}; color:${C.ink3}; } .of-log .hd2 { display:flex; justify-content:space-between; color:${C.ink2}; font:600 11px ${UI}; margin-bottom:4px; } .of-log span { color:${C.acc}; }
.of-stg { position:absolute; text-align:left; } .of-stg .k { font:500 10px ${MONO}; letter-spacing:.14em; color:${C.acc}; } .of-stg h3 { margin:4px 0 0; font:700 22px ${UI}; letter-spacing:-.03em; }
/* 테스트룸 */
.of-cnt3 { display:grid; grid-template-columns:repeat(3,1fr); margin-top:14px; border:1px solid ${C.line2}; } .of-cnt3 div { padding:8px 10px; border-left:1px solid ${C.line2}; font:400 10.5px ${UI}; color:${C.ink3}; } .of-cnt3 div:first-child { border-left:0; } .of-cnt3 b { display:block; font:500 22px ${MONO}; color:${C.ink}; } .of-cnt3 b.w { color:${C.stale}; }
.of-cap { margin-top:8px; font:400 10px/1.5 ${MONO}; color:${C.ink3}; }
.of-modes { display:grid; grid-template-columns:1fr 1fr; gap:1px; background:${C.line2}; border:1px solid ${C.line2}; margin-top:12px; } .of-modes div { padding:7px 9px; background:${C.p1}; font:500 11.5px ${UI}; color:${C.ink2}; } .of-modes div em { font:600 9px ${MONO}; font-style:normal; color:${C.ink3}; margin-right:6px; } .of-modes div small { display:block; font:500 9px ${MONO}; margin-top:2px; }
.of-modes div.on { background:${C.accS}; color:${C.ink}; box-shadow:inset 2px 0 0 ${C.acc}; }
.of-prob { margin-top:8px; padding:9px 10px; border:1px solid ${C.line2}; background:${C.p0}; } .of-prob b { display:flex; justify-content:space-between; align-items:center; font:600 12px ${UI}; } .of-prob small { display:block; margin-top:4px; font:400 10.5px/1.45 ${UI}; color:${C.ink3}; } .of-prob em { display:block; margin-top:6px; font:500 10.5px ${MONO}; font-style:normal; color:${C.acc}; }
.of-ctl { position:absolute; left:50%; bottom:14px; transform:translateX(-50%); display:flex; align-items:center; gap:14px; padding:8px 12px; background:#0b1016ee; border:1px solid ${C.line2}; white-space:nowrap; }
.of-ctl .grp { display:flex; } .of-ctl .grp .btn { min-height:28px; padding:4px 10px; font-size:11px; margin-left:-1px; }
.of-sel { position:relative; display:flex; align-items:center; gap:6px; font:500 11px ${UI}; color:${C.ink2}; } .of-sel > div { min-width:112px; height:28px; display:flex; align-items:center; justify-content:space-between; padding:0 8px; background:${C.p0}; border:1px solid ${C.line2}; color:${C.ink}; } .of-sel > div::after { content:'▾'; color:${C.ink3}; font-size:9px; margin-left:8px; }
.of-sel .opts { position:absolute; left:34px; top:-110px; height:104px; min-width:132px; background:${C.p2}; border:1px solid ${C.line3}; display:none; } .of-sel .opts div { padding:6px 9px; font:500 11px ${UI}; color:${C.ink2}; } .of-sel .opts div.hov { background:${C.accS}; color:${C.acc2}; }
.of-tg { display:flex; align-items:center; gap:6px; font:500 11px ${UI}; color:${C.ink2}; } .of-tg i { width:14px; height:14px; border:1px solid ${C.line3}; background:${C.p0}; display:grid; place-items:center; font:700 9px ${MONO}; font-style:normal; color:#07121c; } .of-tg i.on { background:${C.acc}; border-color:${C.acc}; }
.of-cb { position:absolute; left:50%; bottom:64px; width:520px; transform:translateX(-50%); } .of-cb .h { display:flex; justify-content:space-between; align-items:center; font:500 10.5px ${UI}; color:${C.ink2}; margin-bottom:4px; } .of-cb .h span { display:flex; gap:6px; align-items:center; }
.of-cb .bar { height:8px; background:${TURBO_CSS}; } .of-cb .tk { display:flex; justify-content:space-between; font:400 9.5px ${MONO}; color:${C.ink3}; margin-top:3px; }
.of-lc { display:grid; grid-template-columns:1fr 1fr; gap:1px; background:${C.line2}; border:1px solid ${C.line2}; } .of-lc div { padding:7px 9px; background:${C.p1}; font:500 11.5px ${UI}; color:${C.ink2}; } .of-lc div em { display:block; font:500 9px ${MONO}; font-style:normal; color:${C.ink3}; } .of-lc div.on { background:${C.accS}; color:${C.ink}; box-shadow:inset 2px 0 0 ${C.acc}; }
.of-kpi { display:grid; grid-template-columns:1fr 1fr; gap:1px; background:${C.line2}; border:1px solid ${C.line2}; margin-top:10px; } .of-kpi div { padding:8px 10px; background:${C.p0}; font:400 10.5px ${UI}; color:${C.ink3}; } .of-kpi b { display:block; font:500 20px ${MONO}; color:${C.ink}; letter-spacing:-.02em; } .of-kpi b em { font-size:11px; font-style:normal; color:${C.ink3}; margin-left:3px; }
.of-cbar { padding:6px 0 7px; border-bottom:1px solid ${C.line}; } .of-cbar .h { display:flex; justify-content:space-between; font:500 11px ${UI}; color:${C.ink2}; } .of-cbar .h b { font:500 10px ${MONO}; } .of-cbar .h b.ok { color:${C.ok}; } .of-cbar .h b.no { color:${C.stale}; } .of-cbar .h b.u { color:${C.unk}; }
.of-cbar .tr { position:relative; height:4px; background:${C.p3}; margin:5px 0 3px; } .of-cbar .tr i { position:absolute; left:0; top:0; bottom:0; background:#2f9d63; } .of-cbar .tr i.no { background:${C.stale}; } .of-cbar .tr u { position:absolute; top:-2px; width:1px; height:8px; background:${C.ink}; } .of-cbar .tr.u { background:none; border-top:1px dashed ${C.line3}; height:0; margin-top:7px; }
.of-cbar small { font:400 9.5px ${MONO}; color:${C.ink3}; }
.of-hist svg { display:block; width:100%; } .of-hist .cap { display:flex; justify-content:space-between; font:400 9.5px ${MONO}; color:${C.ink3}; margin-top:4px; }
.of-top div { display:grid; grid-template-columns:34px 1fr 54px 52px; gap:6px; align-items:center; padding:4px 0; font:400 10.5px ${UI}; color:${C.ink2}; border-bottom:1px solid ${C.line}; } .of-top div b { font:500 10px ${MONO}; color:${C.ink3}; } .of-top div i { height:4px; background:#d18b3a; display:block; } .of-top div em { font:500 10.5px ${MONO}; font-style:normal; text-align:right; color:${C.ink}; }
.of-redo { position:absolute; left:0; right:0; bottom:0; padding:12px 22px 14px; background:${C.p1}; border-top:1px solid ${C.line2}; } .of-redo small { display:block; margin-top:6px; font:400 10.5px/1.45 ${UI}; color:${C.ink3}; }
/* 전후 비교 */
.of-grp { margin-top:12px; } .of-grp > b { display:block; font:600 11.5px ${UI}; margin-bottom:6px; } .of-grp.ok > b { color:${C.ok}; } .of-grp.rem > b { color:${C.stale}; } .of-grp.new > b { color:${C.crit}; }
.of-big { margin-top:14px; font:500 64px/1 ${MONO}; color:${C.acc}; letter-spacing:-.04em; } .of-big span { font-size:26px; margin-left:2px; }
.of-mb { margin-top:12px; } .of-mb div { display:grid; grid-template-columns:52px 1fr 70px; gap:8px; align-items:center; margin:6px 0; font:500 11px ${UI}; color:${C.ink2}; } .of-mb i { height:8px; display:block; background:#4b5d6e; transform-origin:0 50%; } .of-mb i.f { background:${C.acc}; } .of-mb em { font:500 11px ${MONO}; font-style:normal; color:${C.ink}; text-align:right; }
.of-cmp { margin-top:10px; border-top:1px solid ${C.line}; } .of-cmp div { display:flex; justify-content:space-between; padding:5px 0; border-bottom:1px solid ${C.line}; font:400 11px ${UI}; color:${C.ink2}; } .of-cmp b { font:500 11px ${MONO}; color:${C.ink}; } .of-cmp b span { color:${C.ok}; margin-left:6px; }
.of-evo svg { display:block; width:100%; } .of-evo .lg { display:flex; gap:12px; font:400 9.5px ${MONO}; color:${C.ink3}; margin-top:4px; } .of-evo .lg i { display:inline-block; width:7px; height:7px; margin-right:4px; vertical-align:0; }
.of-rev { position:absolute; left:50%; bottom:14px; transform:translateX(-50%); display:flex; } .of-rev .btn { min-height:34px; font:500 11.5px ${MONO}; margin-left:-1px; } .of-rev .btn small { color:${C.ink3}; margin-left:6px; }
.of-ptr { position:absolute; left:0; top:0; width:22px; height:22px; z-index:40; pointer-events:none; }
.of-ring { position:absolute; left:0; top:0; width:34px; height:34px; margin:-17px 0 0 -17px; border:2px solid ${C.acc}; border-radius:50% !important; z-index:39; pointer-events:none; opacity:0; }
`;
const PTR = `<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2 L3 18 L7.6 13.9 L10.6 20.4 L13.4 19.1 L10.5 12.7 L16.6 12.7 Z" fill="#fff" stroke="#111" stroke-width="1.2" stroke-linejoin="round"/></svg>`;
// 플랫폼 옆모습 글리프(52×20)
const carGlyph = (on: boolean) => `<svg viewBox="0 0 52 20" width="52" height="20"><path d="M4 14 L6 9 L15 8 L21 4 L34 4 L41 8 L48 9.5 L49 14 Z" fill="${on ? '#1d3a52' : '#2a3846'}" stroke="${on ? C.acc : '#5b7184'}" stroke-width="1"/><circle cx="14" cy="15" r="3.4" fill="#0a0e13" stroke="${on ? C.acc : '#7f95a8'}"/><circle cx="39" cy="15" r="3.4" fill="#0a0e13" stroke="${on ? C.acc : '#7f95a8'}"/></svg>`;

async function loadData(): Promise<OfData> {
  const base = (globalThis as unknown as { __ofBase?: string }).__ofBase ?? '/films/optiframe/';
  return new Promise((res, rej) => { const x = new XMLHttpRequest(); x.open('GET', base + 'of.json'); x.onload = () => (x.status === 200 || x.status === 0 ? res(JSON.parse(x.responseText)) : rej(new Error(String(x.status)))); x.onerror = () => rej(new Error('of.json')); x.send(); });
}

export function createOptiFilm(): UiFilm {
  const el: Record<string, HTMLElement> = {};
  let D: OfData, S: OfScene, canvas: HTMLCanvasElement, stageEl: HTMLElement;
  let CAMK: CamKey[] = [], NCAMK: CamKey[] = [], PTRK: PtrKey[] = [], CLICKS: [number, string][] = [];
  let screens: HTMLElement[] = [], steps: HTMLElement[] = [], lastPR = 0;
  const dimEls: HTMLElement[] = [];
  return {
    stage: [W, H],
    dur: DUR,
    fps: 30,
    async build(stage) {
      stageEl = stage;
      D = await loadData();
      const R1 = D.rev.initial, R2 = D.rev.final;
      const cons = (R: typeof R1) => R.constraints;
      const stepsHtml = ['쇼룸', '조건 설정', '테스트룸', '전후 비교'].map((s, i) => `${i ? '<span class="of-ln" data-ln></span>' : ''}<span class="of-st" data-st><i>0${i + 1}</i>${s}</span>`).join('');
      const field = (lb: string, v: number, u: string, mn: number, mx: number, k = '') => `<div class="of-fld"${k ? ` data-k="${k}"` : ''}><div class="top"><span>${lb}</span><div class="num mono">${nf(v)}<em>${u}</em></div></div><div class="of-rng"><i style="width:${((v - mn) / (mx - mn)) * 100}%"></i><b style="left:${((v - mn) / (mx - mn)) * 100}%"></b></div><div class="of-sc"><span>${mn}</span><span>${mx} ${u}</span></div></div>`;
      const pipe = (rows: [string, string, string][], k: string) => `<div class="of-pipe" data-k="${k}">${rows.map(([a, , d], i) => `<div><i>${i + 1}</i><div><b>${a}</b><small>${d}</small></div><em>—</em></div>`).join('')}</div>`;
      const hist = (R: typeof R1) => { const s = R.cases.service_vertical.stress, mx = R.cases.service_vertical.max_stress, n = 14, bins = new Array(n).fill(0); s.forEach((v) => bins[Math.min(n - 1, Math.floor((v / mx) * n))]++); const pk = Math.max(...bins); return `<svg viewBox="0 0 280 96" preserveAspectRatio="none"><line x1="0" x2="280" y1="${96 - 88}" y2="${96 - 88}" stroke="${C.line2}" stroke-dasharray="2 3"/><line x1="0" x2="280" y1="${96 - 44}" y2="${96 - 44}" stroke="${C.line2}" stroke-dasharray="2 3"/>${bins.map((b, i) => { const [r, g, bl] = turbo((i + 0.5) / n); const h = (b / pk) * 88; return `<rect data-hb x="${i * 20 + 1}" y="${96 - h}" width="18" height="${h}" fill="rgb(${(r * 255) | 0},${(g * 255) | 0},${(bl * 255) | 0})"/>`; }).join('')}</svg>`; };
      const topM = (R: typeof R1) => { const s = R.cases.service_vertical.stress; const idx = s.map((v, i) => [v, i] as [number, number]).sort((a, b) => b[0] - a[0]).slice(0, 5); const mx = idx[0][0]; return idx.map(([v, i]) => `<div><b>#${R.members[i][5]}</b><span>${ROLE[R.members[i][4]] ?? R.members[i][4]}</span><i style="width:${(v / mx) * 100}%"></i><em>${v.toFixed(1)}</em></div>`).join(''); };
      const cbars = (R: typeof R1) => cons(R).filter(([id]) => ['bending', 'torsion', 'displacement', 'target_mass', 'welded_joint_safety'].includes(id)).map(([id, a, l, u, pass]) => {
        if (a === null || l === null) return `<div class="of-cbar"><div class="h"><span>${CL[id]}</span><b class="u">UNKNOWN</b></div><div class="tr u"></div><small>근거 없음</small></div>`;
        const sc = Math.max(Math.abs(a), Math.abs(l)) * 1.12, unit = u === 'N m/deg' ? 'N·m/°' : u;
        return `<div class="of-cbar"><div class="h"><span>${CL[id]}</span><b class="${pass ? 'ok' : 'no'}">${pass ? '통과' : '미달'}</b></div><div class="tr"><i class="${pass ? '' : 'no'}" style="width:${(Math.abs(a) / sc) * 100}%"></i><u style="left:${(Math.abs(l) / sc) * 100}%"></u></div><small>${nf(a, 3)} / 기준 ${nf(l, 3)} ${unit}</small></div>`;
      }).join('');
      const kpis = (R: typeof R1) => { const c = R.cases.service_vertical; return `<div><span>프레임 질량</span><b>${nf(R.mass)}<em>kg</em></b></div><div><span>최대 응력</span><b>${nf(c.max_stress)}<em>MPa</em></b></div><div><span>최대 변위</span><b>${nf(c.max_disp, 3)}<em>mm</em></b></div><div><span>변형 에너지</span><b>${nf(c.energy, 3)}<em>J</em></b></div>`; };
      const cntTest = (R: typeof R1) => { const pass = cons(R).filter((c) => c[4] === true).length, all = cons(R).length, probs = R.issues.length; return `<div>하중 사례<b>4</b></div><div>확인할 문제<b class="${probs ? 'w' : ''}">${probs}</b></div><div>제약 통과<b>${pass}/${all}</b></div>`; };
      const probsTest = R1.issues.map(([id, st]) => `<div class="of-prob"><b>${CL[id] ?? id}<span class="bdg ${st === 'VERIFIED' ? 'v' : 'u'}">${st}</span></b><small>${id === 'target_mass' ? `프레임 질량 ${nf(R1.mass)} kg — 목표 250 kg 초과` : '접합부 상세 해석 근거가 없어 판정하지 않습니다'}</small>${id === 'target_mass' ? '<em>하중·결과 재현 →</em>' : ''}</div>`).join('');
      // 진화 차트(EvolutionChart.svelte: 290×150, x = 반복, y = 질량)
      const ev = D.evolution, xMax = Math.max(...ev.map((e) => e[0])), yMin = 38, yMax = 282;
      const ex = (i: number) => 26 + (i / xMax) * 256, ey = (m: number) => 8 + (1 - (m - yMin) / (yMax - yMin)) * 124;
      const evoSvg = `<svg viewBox="0 0 290 150"><line x1="26" x2="282" y1="${ey(271.26)}" y2="${ey(271.26)}" stroke="${C.ink3}" stroke-dasharray="3 3"/><text x="282" y="${ey(271.26) - 3}" fill="${C.ink3}" font-size="8" text-anchor="end" font-family="Geist Mono">초기 271.3 kg</text><line x1="26" x2="282" y1="${ey(100.01)}" y2="${ey(100.01)}" stroke="${C.acc}" stroke-dasharray="3 3"/><text x="282" y="${ey(100.01) + 10}" fill="${C.acc}" font-size="8" text-anchor="end" font-family="Geist Mono">최종 100 kg</text>`
        + [38, 160, 282].map((v) => `<text x="22" y="${ey(v) + 3}" fill="${C.ink3}" font-size="8" text-anchor="end" font-family="Geist Mono">${v}</text>`).join('')
        + `<line x1="26" x2="282" y1="140" y2="140" stroke="${C.line2}"/>` + ev.map(([i, m, f, a]) => a ? `<rect data-ev="${i}" x="${ex(i) - 3.5}" y="${ey(m) - 3.5}" width="7" height="7" fill="#3ddc84" stroke="#05070a" stroke-width="1.5"/>` : f ? `<rect data-ev="${i}" x="${ex(i) - 2.2}" y="${ey(m) - 2.2}" width="4.4" height="4.4" fill="${C.acc}"/>` : `<path data-ev="${i}" d="M${ex(i) - 2.2},${ey(m) - 2.2}l4.4,4.4M${ex(i) + 2.2},${ey(m) - 2.2}l-4.4,4.4" stroke="${C.ink3}" stroke-width="1"/>`).join('') + '</svg>';
      const nFeas = ev.filter((e) => e[2]).length;
      stage.innerHTML = `<style>${CSS}</style>
<div class="of-world" style="position:absolute;inset:0;transform-origin:0 0">
<div class="of">
  <header class="of-hd"><div class="of-brand"><span class="of-mark">O<small>F</small></span><div><b>OptiFrame</b><span>EV BODY STRUCTURE STUDIO</span></div></div>
    <div class="of-steps">${stepsHtml}</div>
    <div class="of-hr"><span class="eng"><i></i>ENGINE v0.1.0 <span>| 모델 연결</span></span><span class="btn">저장된 설계</span><span class="btn" data-k="evid">계산 근거</span></div></header>
  <div class="of-ws"><canvas data-k="cv"></canvas><div class="of-vig" data-k="vig"></div>
    <div data-k="labs"></div>
    <section class="of-scr" data-s="show">
      <div class="of-sh-t"><div class="eb"><b>01</b> / 05 · SELECT YOUR PLATFORM</div><h1>COMPACT EV</h1><p>도심 주행을 위한 소형 플랫폼</p></div>
      <span class="of-arr" style="left:4.5%"><svg viewBox="0 0 16 16"><path d="M10 3 5 8l5 5"/></svg></span><span class="of-arr" style="right:4.5%"><svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5"/></svg></span>
      <div style="position:absolute;left:22px;bottom:40px;display:flex;flex-direction:column;gap:6px;align-items:flex-start"><span class="chp fx">턴테이블 회전 · 연출</span><span class="chp">형상 미리보기 · 해석 전</span></div>
      <div class="of-card"><div class="of-seg5">${['소형 전기차', '세단', '스포츠', 'SUV', '유틸리티'].map((n, i) => `<div class="${i === 0 ? 'on' : ''}">${carGlyph(i === 0)}${n}</div>`).join('')}</div>
        <div class="of-spec">${[['L 전장', 3600], ['W 전폭', 1600], ['H 전고', 1500], ['WB 축거', 2400], ['T 윤거', 1400]].map(([l, v]) => `<div>${l}<b>${nf(v as number)}</b>mm</div>`).join('')}</div>
        <div class="of-cnt">노드 24 · 부재 58 · 외장 삼각형 128 · 부품 8</div>
        <div class="pri" data-k="go1"><span>이 플랫폼으로 설계하기</span><span>→</span></div>
        <div class="of-foot">시연용 치수 프리셋 · 기존 생성기의 실제 형상 · 구조·공력 계산 전</div></div>
    </section>
    <section class="of-scr" data-s="mission">
      <div class="of-pl l" style="width:404px"><div class="eb">DESIGN MISSION · 02</div><h1>어떤 차를 만들까요?</h1><p class="intro">플랫폼 치수와 골격 부재, 재료와 목표를 정하면 엔진이 골격을 만들고 실제 구조 해석까지 돌립니다.</p>
        <div class="of-tabs"><div class="on"><i>A</i>차량·골격</div><div><i>B</i>재료</div><div><i>C</i>목표·하중</div></div>
        <h2>차량과 골격 치수</h2>
        ${field('전장', 3.6, 'm', 2.8, 4.8)}${field('전폭', 1.6, 'm', 1.3, 2)}${field('전고', 1.5, 'm', 1.1, 1.9)}${field('축거', 2.4, 'm', 1.8, 3.2)}${field('윤거', 1.4, 'm', 1, 1.8)}${field('부재 단면', 60, 'mm', 30, 140, 'secF')}
        <div class="of-sub"><div class="pri" data-k="go2"><span>골격 생성 · 실제 구조 해석</span><span>→</span></div><small>INPUT → GEOMETRY → FEA → MODEL → SAVE</small></div></div>
      <div class="of-lbl" style="left:434px;top:22px"><div class="eb">LIVE GEOMETRY PREVIEW</div><h2 style="font-size:24px">COMPACT EV</h2><div class="row"><span class="chp calc">입력 치수로 생성 · 해석 전</span><span class="chp">치수선 = 입력값</span></div>
        <div class="of-strip"><span>노드 <b>24</b></span><span>부재 <b>58</b></span><span>삼각형 <b>128</b></span><span>부품 <b>8</b></span></div></div>
      <div class="of-chk"><h4>입력 검사</h4><div><i>✓</i><span>축거 ≤ 전장 − 0.6 m</span><b>2.4 / 3 m</b></div><div><i>✓</i><span>윤거 ≤ 전폭</span><b>1.4 / 1.6 m</b></div><div><i>✓</i><span>치수·부재 입력 범위</span><b>8 / 8</b></div><div><i>✓</i><span>생성기 형상 검사</span><b>통과</b></div></div>
      <div class="of-lay" style="margin-left:202px"><span class="btn">외장</span><span class="btn on">X-ray</span><span class="btn">골격</span><span class="of-tg" style="margin-left:14px"><i class="on">✓</i>치수선</span></div>
    </section>
    ${['job', 'rjob'].map((k) => `<section class="of-scr" data-s="${k}">
      <div class="of-pl l" style="width:300px"><div class="eb">${k === 'job' ? 'INPUT DECK' : 'BASELINE DECK'}</div><h1 style="font-size:19px">${k === 'job' ? '엔진으로 보낸 입력' : '기준 설계'}</h1>
        <div class="of-deck">${k === 'job' ? `<h5>차량 패키지</h5><div>전장 · 전폭 · 전고<b>3.6 · 1.6 · 1.5 m</b></div><div>축거 · 윤거<b>2.4 · 1.4 m</b></div><div>지지 차량 질량<b>900 kg</b></div><h5>골격 부재</h5><div>부재 단면<b>60 mm</b></div><div>부재 두께<b>3 mm</b></div><h5>하중 · 목표</h5><div>최소 굽힘 강성<b>4,000 N/mm</b></div><div>최소 비틀림 강성<b>4,500 N·m/°</b></div><div>최대 변위<b>3 mm</b></div><div>목표 프레임 질량<b>250 kg</b></div><h5>재료</h5><div>SSAB Domex Tube<b>S355J2H</b></div>`
          : `<h5>기준 설계</h5><div>설계<b>ev-…80ebc931</b></div><div>revision<b>r1</b></div><div>프레임 질량<b>${nf(R1.mass)} kg</b></div><div>재료<b>S355J2H</b></div><div>구조 제약 통과<b>${cons(R1).filter((c) => c[4] === true).length}/8</b></div><h5>고정 하중 사례</h5><div>하중 · 지지<b>120 loads · 4 supports</b></div><h5>탐색 변수</h5><div>재료<b>4종</b></div><div>단면 · 두께<b>연속</b></div><div>선택 부재<b>대각·보강</b></div><h5>제약 기준</h5><div>굽힘 · 비틀림<b>초기안 이상</b></div><div>최대 변위<b>3 mm 이하</b></div>`}</div></div>
      <div class="of-pl r of-job" style="width:388px"><div class="eb">${k === 'job' ? 'SOLVER JOB · INITIAL GENERATION' : 'SOLVER JOB · AUTO REDESIGN'}</div><h1>${k === 'job' ? '설계를 만들고 있습니다' : '같은 조건으로 수정안을 찾습니다'}</h1>
        <div class="of-jid">JOB ${k === 'job' ? '3f9c21a7' : 'b84e0d52'}<span class="of-jst" data-k="${k}St"><i></i>RUNNING</span></div>
        <div class="of-clk"><small>경과 시간</small><b data-k="${k}Clk">00:00.0</b><em>브라우저 측정</em></div>
        ${pipe(k === 'job' ? BUILD : REDO, k + 'Pipe')}
        <div class="of-log"><div class="hd2"><span>작업 로그</span><em style="font:400 9.5px ${MONO};font-style:normal;color:${C.ink3}" data-k="${k}N">응답 0회 · 2 s 폴링</em></div><div data-k="${k}Log"></div></div></div>
      <div class="of-stg" style="left:${300 + 24}px;top:22px"><span class="chp fx">연출 · 계산 field 아님</span><div class="k" data-k="${k}Key" style="margin-top:10px">QUEUED</div><h3 data-k="${k}Ttl">작업 대기열</h3></div>
      <div class="of-strip" style="position:absolute;left:${300 + 24}px;bottom:18px"><span>노드 <b>24</b></span><span>부재 <b>${k === 'job' ? 58 : '58 → ?'}</b></span><span>외장 삼각형 <b>128</b></span><span>부품 <b>8</b></span><span style="color:${C.ink3}">${k === 'job' ? '입력 초안 형상 · 해석 전' : '후보 탐색 중 · 표시 = 초기안'}</span></div>
    </section>`).join('')}
    <section class="of-scr" data-s="test">
      <div class="of-pl l" style="width:276px"><div class="eb">TEST ROOM · 03</div><h1>설계 검증</h1>
        <div class="of-cnt3">${cntTest(R1)}</div><div class="of-cap">모재 선형 보 해석 · 공력·피로는 별도 평가 · optiframe-timoshenko-3d-0.1.0</div>
        <div class="of-modes">${[['STR', '구조 해석', '계산 완료', C.ok], ['CFD', '풍동', 'UNKNOWN', C.unk], ['DRV', '주행·전비', 'UNKNOWN', C.unk], ['FAT', '피로', 'UNKNOWN', C.unk], ['ASM', '조립', '실제 배치', C.pre], ['TOP', '경량화', '선택 실행', C.ink3]].map(([c, n, s, col], i) => `<div class="${i === 0 ? 'on' : ''}"><em>${c}</em>${n}<small style="color:${col}">${s}</small></div>`).join('')}</div>
        <div class="ph">확인할 문제 ${R1.issues.length}</div>${probsTest}</div>
      <div class="of-lbl" style="left:${276 + 24}px;top:20px"><div class="eb">STRUCTURE · STR</div><h2>수직 서비스 하중</h2><div class="row"><span class="bdg v">VERIFIED</span><span class="mono" style="font-size:10.5px;color:${C.ink2}">ev-f7366259875280ebc931 · r1</span></div>
        <div class="row" style="margin-top:8px"><span class="chp in">하중·지지 = 계산 입력</span><span class="chp" data-k="dfChip" style="opacity:0">변형 ×100 · 계산 재생</span><span class="chp fx" data-k="vbChip" style="opacity:0">진동 · 연출</span></div></div>
      <div class="of-cb" data-k="cb" style="margin-left:${(276 - 348) / 2}px"><div class="h"><span>부재 최대 응력 <em style="font:400 10px ${MONO};color:${C.ink3};font-style:normal">MPa</em> <span class="bdg v">VERIFIED</span></span><span class="mono" style="color:${C.ink3};font-size:9.5px">수직 서비스 하중</span></div><div class="bar"></div><div class="tk">${[0, 0.25, 0.5, 0.75, 1].map((k) => `<span>${(R1.cases.service_vertical.max_stress * k).toFixed(1)}</span>`).join('')}</div></div>
      <div class="of-ctl" style="margin-left:${(276 - 348) / 2}px"><div class="grp"><span class="btn on">골격</span><span class="btn">외장</span><span class="btn">X-ray</span></div>
        <div class="of-sel">결과<div data-k="resSel">재료 표시</div><div class="opts" data-k="resOpts"><div>재료 표시</div><div data-k="resOpt">응력 · MPa</div><div>변위 · mm</div><div>실제 압력 · Cp</div></div></div>
        <span class="of-tg"><i>✓</i>단면</span><span class="of-tg"><i class="on">✓</i>하중·지지</span><span class="of-tg" data-k="dfTg"><i>✓</i>변형 ×100</span><span class="of-tg"><i>✓</i>진동</span><span class="of-tg"><i>✓</i>초기 골격 겹치기</span></div>
      <div class="of-pl r" style="width:348px"><div class="eb">LOAD CASE</div>
        <div class="of-lc" style="margin-top:8px"><div class="on"><em>LC1</em>수직 서비스 하중</div><div><em>LC2</em>굽힘 강성</div><div><em>LC3</em>비틀림 강성</div><div><em>LC4</em>횡방향 안정 하중</div></div>
        <div class="of-kpi">${kpis(R1)}</div>
        <div class="of-cap" style="margin-top:8px">정의된 구조 제약 ${cons(R1).filter((c) => c[4] === true).length}/8 통과 · <span class="bdg v">VERIFIED</span> · 하중 120 · 지지 4</div>
        <div class="ph">제약 여유</div><div data-k="cbars">${cbars(R1)}</div>
        <div class="ph">부재 응력 분포</div><div class="of-hist" data-k="hist">${hist(R1)}<div class="cap"><span>수직 서비스 하중</span><span>부재 ${R1.members.length}개</span></div></div>
        <div class="ph">응력 상위 부재</div><div class="of-top">${topM(R1)}</div>
        <div class="of-redo"><div class="pri" data-k="go3"><span>AI Auto Redesign</span><span>→</span></div><small>재료·단면·두께·부재를 탐색하고 같은 조건으로 재해석합니다.</small></div></div>
    </section>
    <section class="of-scr" data-s="compare">
      <div class="of-pl l" style="width:276px"><div class="eb">SAME CONDITIONS · REVALIDATED</div><h1>수정 결과</h1>
        <div class="of-cnt3">${cntTest(R2)}</div>
        <div class="of-grp ok"><b>해결된 문제 ${D.issues.resolved.length}</b>${D.issues.resolved.map((i) => `<div class="of-prob"><b>${CL[i] ?? i}<span class="bdg v">VERIFIED</span></b><small>프레임 질량 ${nf(R1.mass)} → ${nf(R2.mass)} kg · 목표 250 kg</small><em>조건 재현 →</em></div>`).join('')}</div>
        <div class="of-grp rem"><b>남은 문제 ${D.issues.remaining.length}</b>${D.issues.remaining.map((i) => `<div class="of-prob"><b>${CL[i] ?? i}<span class="bdg u">UNKNOWN</span></b><small>접합부 상세 해석 근거가 없어 판정하지 않습니다</small></div>`).join('')}</div>
        <div class="of-grp new"><b>새로 생긴 문제 ${D.issues.new.length}</b></div>
        <div class="btn" style="margin-top:12px;width:100%">후보 탐색 기록 보기 ↗</div></div>
      <div class="of-lbl" style="left:${276 + 24}px;top:20px"><div class="eb">BEFORE / AFTER</div><h2>수정 설계</h2><div class="row"><span class="bdg v">VERIFIED</span><span class="mono" style="font-size:10.5px;color:${C.ink2}">ev-f7366259875280ebc931 · r2</span><span class="chp" data-k="ghChip" style="opacity:0">초기 골격 겹치기</span></div></div>
      <div class="of-cb" style="margin-left:${(276 - 348) / 2}px;bottom:66px"><div class="h"><span>부재 최대 응력 <em style="font:400 10px ${MONO};color:${C.ink3};font-style:normal">MPa</em> <span class="bdg v">VERIFIED</span></span><span class="mono" style="color:${C.ink3};font-size:9.5px">수직 서비스 하중 · r2</span></div><div class="bar"></div><div class="tk">${[0, 0.25, 0.5, 0.75, 1].map((k) => `<span>${(R2.cases.service_vertical.max_stress * k).toFixed(1)}</span>`).join('')}</div></div>
      <div class="of-rev" style="margin-left:${(276 - 348) / 2}px"><span class="btn">초기안<small>r1 · 271.3 kg</small></span><span class="btn on">수정안<small>r2 · 100 kg</small></span></div>
      <div class="of-pl r" style="width:348px"><div class="eb">INITIAL → FINAL</div><div style="display:flex;align-items:center;gap:8px;margin-top:8px"><b style="font:650 15px ${UI}">수정안 채택</b><span class="bdg v">VERIFIED</span></div>
        <div class="of-big" data-k="big">0.0<span>%</span></div><div class="of-cap" style="margin-top:6px;font-family:${UI};font-size:11px">프레임 질량 감소 · 동일 하중·지지·solver</div>
        <div class="of-mb"><div>초기안<i data-k="mb1" style="width:100%"></i><em>${nf(R1.mass)} kg</em></div><div>최종안<i class="f" data-k="mb2" style="width:${(R2.mass / R1.mass) * 100}%"></i><em>${nf(R2.mass)} kg</em></div></div>
        <div class="of-cmp"><div>굽힘 강성<b>${nf(R1.cases.bending.stiff ?? 0)} → ${nf(R2.cases.bending.stiff ?? 0)} N/mm<span>+21.9%</span></b></div><div>비틀림 강성<b>${nf(R1.cases.torsion.stiff ?? 0)} → ${nf(R2.cases.torsion.stiff ?? 0)} N·m/°<span>+1.5%</span></b></div></div>
        <div class="ph">후보 탐색</div><div class="of-evo" data-k="evo">${evoSvg}<div class="lg"><span><i style="background:${C.acc}"></i>제약 통과</span><span>× 탈락</span><span><i style="background:${C.ok}"></i>채택</span></div></div>
        <div class="of-cap">${ev.length}개 실제 평가 · ${nFeas}개 구조 제약 통과</div><div class="of-cap" style="color:#dbb66b">응력·변위가 증가한 하중도 전체 비교에 표시합니다.</div>
        <div class="btn" style="margin-top:10px;width:100%">모든 하중·수치 전후 비교 ↗</div><div style="margin-top:8px;font:400 10.5px ${UI};color:#8bb99f">✓ 초기안·최종안·계산 결과 자동 저장됨</div></div>
    </section>
  </div>
  <footer class="of-ft"><span><i></i>엔진 연결</span><span data-k="ftRev">PREVIEW GEOMETRY</span><span data-k="ftMat">SSAB Domex Tube S355J2H</span><span>optiframe-timoshenko-3d-0.1.0</span><span>SI · m · N · MPa</span><span>X 전(−)→후(+) · Y 좌→우 · Z 상</span><span class="r">렌더 60 fps · 측정</span></footer>
</div>
<div class="of-ring" data-k="ring"></div>
<div class="of-ptr" data-k="ptr">${PTR}</div>
</div>`;
      stage.querySelectorAll<HTMLElement>('[data-k]').forEach((n) => (el[n.dataset.k!] = n));
      el.world = stage.querySelector('.of-world') as HTMLElement;
      screens = [...stage.querySelectorAll<HTMLElement>('.of-scr')];
      steps = [...stage.querySelectorAll<HTMLElement>('[data-st]')];
      canvas = el.cv as unknown as HTMLCanvasElement;
      const lite = matchMedia('(max-width: 820px)').matches || (navigator.hardwareConcurrency ?? 8) <= 4;   // 휴대폰·약한 기기 = 그림자 지도 작게
      S = createOfScene(canvas, D, lite);
      for (const d of S.dimLabels) { const e = document.createElement('div'); e.className = 'of-lab3'; e.textContent = d.label; el.labs.appendChild(e); dimEls.push(e); }
      { const e = document.createElement('div'); e.className = 'of-lab3 ld'; e.innerHTML = `${S.loadLabel('initial').kn.toFixed(2)} kN<small>최대 절점 하중</small>`; el.labs.appendChild(e); el.ldLab = e; }

      // ---- 자리 재기(무대 좌표) ----
      // 가운데 맞춤(translateX(-50%))한 칸이 있어 실제 그려진 상자로 잰다 — 세상은 아직 변형 없음, 무대만 맞춤 배율
      const R = (n: Element) => { const r = n.getBoundingClientRect(), w = el.world.getBoundingClientRect(), k = w.width / W; return { x: (r.left - w.left) / k, y: (r.top - w.top) / k, w: r.width / k, h: r.height / k }; };
      const Cn = (n: Element, dx = 0.5, dy = 0.5): [number, number] => { const r = R(n); return [r.x + r.w * dx, r.y + r.h * dy]; };
      const vis = (s: string, f: () => void) => { const sc = stage.querySelector<HTMLElement>(`[data-s="${s}"]`)!; const v = sc.style.visibility; sc.style.visibility = 'visible'; f(); sc.style.visibility = v; };
      let go1: [number, number] = [0, 0], go2: [number, number] = [0, 0], go3: [number, number] = [0, 0], sel: [number, number] = [0, 0], opt: [number, number] = [0, 0], dfTg: [number, number] = [0, 0];
      let rBig = { x: 0, y: 0, w: 0, h: 0 }, rPipe = { x: 0, y: 0, w: 0, h: 0 }, rKpi = { x: 0, y: 0, w: 0, h: 0 }, rEvo = { x: 0, y: 0, w: 0, h: 0 }, rCard = { x: 0, y: 0, w: 0, h: 0 };
      vis('show', () => { go1 = Cn(el.go1, 0.4); rCard = R(stage.querySelector('.of-card')!); });
      vis('mission', () => { go2 = Cn(el.go2, 0.4); });
      vis('test', () => { go3 = Cn(el.go3, 0.4); sel = Cn(el.resSel); el.resOpts.style.display = 'block'; opt = Cn(el.resOpt); el.resOpts.style.display = ''; dfTg = Cn(el.dfTg, 0.2); rKpi = R(stage.querySelector('[data-s="test"] .of-kpi')!); });
      vis('job', () => { rPipe = R(el.jobPipe); });
      vis('compare', () => { rBig = R(el.big); rEvo = R(el.evo); });

      // ---- 카메라(CSS): 앱 전체가 기본, 숫자·단계를 볼 때만 다가감 ----
      const k = (t: number, x: number, y: number, s: number): CamKey => [t, x, y, s, 0];
      const WIDE: [number, number, number] = [W / 2, H / 2, 1];
      const fit = (r: { x: number; y: number; w: number; h: number }, s: number, ax = 0.5, ay = 0.5): [number, number, number] => [r.x + r.w * ax, r.y + r.h * ay, s];
      const card = fit(rCard, 1.22, 0.5, 0.42), pipeS: [number, number, number] = [W - (W - 300) / 2, rPipe.y + rPipe.h / 2 - 40, W / (W - 300)]   /* 오른쪽 패널 + 3D 칸, 왼쪽 끝 = 왼쪽 패널 경계 */, kpiS = fit({ ...rKpi, h: 420 }, 1.3, 0.5, 0.5), bigS: [number, number, number] = [W - W / 2 / 1.45, rBig.y + 150, 1.45];
      CAMK = [
        k(0, ...WIDE), k(3.6, ...WIDE), k(5.0, ...card), k(5.9, ...card),
        k(T_MIS + 0.4, ...WIDE), k(T_MIS + 5.3, 640, 420, 1.06),
        k(T_JOB + 0.3, ...WIDE), k(T_JOB + 1.6, ...pipeS), k(T_JOB + 4.8, ...pipeS), k(T_TEST - 0.2, ...WIDE),
        k(T_TEST + 3.6, ...WIDE), k(T_TEST + 4.8, 720, 380, 1.18), k(T_TEST + 6.6, 720, 380, 1.18), k(T_TEST + 7.6, ...kpiS), k(T_TEST + 9.6, ...kpiS), k(T_RJ - 0.3, ...WIDE),
        k(T_RJ + 3.0, ...WIDE), k(T_CMP + 0.8, ...WIDE), k(T_CMP + 1.8, ...bigS), k(T_CMP + 4.8, ...bigS), k(T_CMP + 6.0, ...fit({ ...rEvo, y: rEvo.y - 40, h: rEvo.h + 80 }, 1.4)), k(T_CMP + 8.0, ...fit({ ...rEvo, y: rEvo.y - 40, h: rEvo.h + 80 }, 1.4)), k(T_CMP + 9.2, ...WIDE), k(DUR, ...WIDE),
      ];
      // 휴대폰: 3D 칸·숫자를 가까이
      NCAMK = [
        k(0, 720, 380, 1.5), k(3.6, 720, 380, 1.5), k(5.0, ...fit(rCard, 1.9, 0.5, 0.5)), k(5.9, ...fit(rCard, 1.9, 0.5, 0.5)),
        k(T_MIS + 0.4, 920, 420, 1.6), k(T_MIS + 5.5, 920, 420, 1.6),
        k(T_JOB + 0.3, 676, 430, 1.7), k(T_JOB + 2.4, 676, 430, 1.7), k(T_JOB + 3.2, ...fit({ ...rPipe, h: 300 }, 2.2)), k(T_JOB + 5.3, ...fit({ ...rPipe, h: 300 }, 2.2)),
        k(T_TEST + 0.4, 684, 420, 1.75), k(T_TEST + 6.6, 684, 420, 1.75), k(T_TEST + 7.6, ...fit({ ...rKpi, h: 160 }, 2.6)), k(T_TEST + 9.6, ...fit({ ...rKpi, h: 160 }, 2.6)), k(T_RJ - 0.2, 676, 430, 1.7),
        k(T_RJ + 3.2, 676, 430, 1.7), k(T_CMP + 0.8, 684, 420, 1.75), k(T_CMP + 1.8, ...fit({ ...rBig, w: 300, h: 160 }, 2.6, 0.5, 0.6)), k(T_CMP + 4.8, ...fit({ ...rBig, w: 300, h: 160 }, 2.6, 0.5, 0.6)), k(T_CMP + 6.0, ...fit(rEvo, 2.2)), k(T_CMP + 8.4, ...fit(rEvo, 2.2)), k(T_CMP + 9.4, 684, 420, 1.75), k(DUR, 684, 420, 1.75),
      ];
      // ---- 포인터 ----
      const P = (t: number, p: [number, number], down = 0): PtrKey => [t, p[0], p[1], down];
      CLICKS = [];
      const click = (t: number, p: [number, number], tag: string, before = 0.5): PtrKey[] => { CLICKS.push([t, tag]); return [P(t - before, p), P(t - 0.06, p, 1), P(t + 0.12, p)]; };
      PTRK = [
        P(0, [1150, 650]), P(2.6, [1080, 620]), ...click(5.5, go1, 'go1', 1.0),
        P(T_MIS + 1.2, [300, 520]), P(T_MIS + 3.6, [330, 560]), ...click(T_MIS - 0.12 + 6.0 - 0.0, go2, 'go2', 1.4),
        P(T_JOB + 2.0, [go2[0] + 120, go2[1] - 60]), P(T_TEST + 1.0, [760, 560]),
        ...click(T_TEST + 2.0, sel, 'sel', 0.7), ...click(T_TEST + 2.6, opt, 'opt', 0.4), P(T_TEST + 3.4, [opt[0] + 160, opt[1] - 40]), ...click(T_TEST + 4.2, dfTg, 'df', 0.6), P(T_TEST + 6.0, [900, 400]),
        ...click(T_RJ - 0.12, go3, 'go3', 1.2), P(T_RJ + 2.0, [go3[0] - 60, go3[1] - 200]), P(T_CMP + 2.0, [1180, 300]), P(DUR, [1150, 330]),
      ];
    },
    render(t, narrow) {
      // CSS 카메라
      { const c = camAt(narrow ? NCAMK : CAMK, t) as [number, number, number, number]; c[2] *= 1 + 0.015 * clamp01((1.15 - c[2]) / 0.15); c[3] = lerp(-0.9, 0.9, t / DUR); el.world.style.transform = camCss(clampCam(c, W, H), W / 2, H / 2); }
      const [, sid, stepNo] = scrAt(t);
      screens.forEach((sc) => { const i = SCR.findIndex((x) => x[1] === sc.dataset.s), st = SCR[i], nx = SCR[i + 1]; const a = (st[0] === 0 ? 1 : seg(t, st[0], 0.2)) * (nx ? 1 - seg(t, nx[0], 0.2) : 1); sc.style.opacity = a.toFixed(3); sc.style.visibility = a > 0.001 ? 'visible' : 'hidden'; });
      steps.forEach((s, i) => { s.classList.toggle('on', i + 1 === stepNo); s.classList.toggle('done', i + 1 < stepNo); if (i + 1 < stepNo) s.querySelector('i')!.textContent = '✓'; else s.querySelector('i')!.textContent = `0${i + 1}`; });
      el.world.querySelectorAll<HTMLElement>('[data-ln]').forEach((l, i) => l.classList.toggle('done', i + 2 <= stepNo));
      const hov = CLICKS.find(([c]) => t > c - 0.45 && t < c + 0.05)?.[1] ?? '';
      for (const [kk, tag] of [['go1', 'go1'], ['go2', 'go2'], ['go3', 'go3']] as const) el[kk].classList.toggle('hov', hov === tag);
      el.vig.style.opacity = sid === 'show' ? '1' : '0';

      // ---- 3D 칸 ----
      // 캔버스 해상도: 화면에 실제로 그려지는 크기(맞춤 배율 × CSS 카메라 배율 × 기기 배율), 최대 2배
      const fitK = stageEl.getBoundingClientRect().width / W, camS = parseFloat(/scale\(([\d.]+)\)/.exec(el.world.style.transform)?.[1] ?? '1') || 1;
      const pr = Math.min(2, Math.max(0.5, fitK * Math.max(1, camS) * (devicePixelRatio || 1)));
      if (Math.abs(pr - lastPR) / Math.max(pr, 0.01) > 0.12) { S.setSize(W, WS, pr); lastPR = pr; }
      // 화면별 3D 칸 범위(패널에 가린 곳 제외) — 화면이 바뀌면 0.6초에 걸쳐 옮김(앱 시점 전환 1.05초보다 짧게)
      const rect = (s: typeof SCR[number]) => [s[3], W - s[3] - s[4]] as [number, number];
      const cur = scrAt(t), prev = SCR[Math.max(0, SCR.indexOf(cur) - 1)], kk = soft((t - cur[0]) / 0.6);
      const [x0, w0] = rect(prev), [x1, w1] = rect(cur);
      const v: View = { mode: 'test' as Mode, rev: 'initial', t, grow: 1, glow: 0, sweep: null, result: 0, deform: 0, ghost: 0, loads: 0, xray: 0, paint: 0, parts: 1, frame: 1, dims: 0, az: 0, stageX: lerp(x0, x1, kk), stageW: lerp(w0, w1, kk) };
      const osc = (p: number) => 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / p);
      if (sid === 'show') { Object.assign(v, { mode: 'show', paint: 1, frame: 0, parts: 1 }); }
      else if (sid === 'mission') { const u = t - T_MIS; Object.assign(v, { mode: 'mission', xray: 1, frame: 1, dims: seg(u, 0.6, 0.8), az: lerp(0, -0.06, clamp01(u / 6)) }); }
      else if (sid === 'job' || sid === 'rjob') {
        const u = t - (sid === 'job' ? T_JOB : T_RJ), T = sid === 'job' ? BUILD_T : REDO_T;
        Object.assign(v, { mode: 'job', xray: 1 });
        if (sid === 'job') { v.grow = clamp01((u - T[1]) / 2.0); v.glow = u < T[2] + 0.3 ? 1 : 0; if (u > T[2] && u < T[3] + 0.3) v.sweep = Math.sin(((u - T[2]) / 1.3) * Math.PI) * 2.0; }
        else { v.sweep = Math.sin(((u - T[1]) / 1.3) * Math.PI) * 2.0; v.ghost = 0; if (u > T[3]) v.sweep = null; }
        v.az = lerp(-0.03, 0.03, clamp01(u / 5));
      } else if (sid === 'test') {
        const u = t - T_TEST;
        Object.assign(v, { mode: 'test', loads: seg(u, 0.3, 0.5), result: soft((u - 2.7) / 0.8), az: lerp(-0.05, 0.08, clamp01(u / 11)) });
        if (u > 4.3) v.deform = 100 * osc(2.2) * seg(u, 4.3, 0.4);
      } else if (sid === 'compare') {
        const u = t - T_CMP;
        Object.assign(v, { mode: 'compare', rev: 'final', result: 1, grow: soft(u / 1.15), glow: u < 1.3 ? 1 : 0, ghost: seg(u, 5.0, 0.6), az: lerp(0.06, -0.06, clamp01(u / 11)) });
      }
      S.render(v);
      // 3D 위 라벨(치수선 · 최대 하중)
      dimEls.forEach((e, i) => { const [x, y] = S.project(S.dimLabels[i].at); e.style.left = `${x.toFixed(1)}px`; e.style.top = `${y.toFixed(1)}px`; e.style.opacity = v.dims.toFixed(3); e.style.display = v.dims > 0.01 ? 'block' : 'none'; });
      { const ll = S.loadLabel(v.rev); const [x, y] = S.project(ll.p); el.ldLab.style.left = `${x.toFixed(1)}px`; el.ldLab.style.top = `${y.toFixed(1)}px`; el.ldLab.style.opacity = v.loads.toFixed(3); el.ldLab.style.display = v.loads > 0.01 ? 'block' : 'none'; }

      // ---- 작업 감시 ----
      for (const k of ['job', 'rjob'] as const) {
        if (sid !== k) continue;
        const u = t - (k === 'job' ? T_JOB : T_RJ), T = k === 'job' ? BUILD_T : REDO_T, rows = k === 'job' ? BUILD : REDO;
        const act = T.findIndex((x, i) => i < rows.length && u >= x && u < T[i + 1]), done = u >= T[rows.length];
        [...el[k + 'Pipe'].children].forEach((r, i) => { const ri = r as HTMLElement; ri.className = done || i < act ? 'done' : i === act ? 'act' : ''; ri.querySelector('i')!.textContent = done || i < act ? '✓' : `${i + 1}`; const em = ri.querySelector('em')!; em.textContent = done || i < act ? `≈ 00:0${(T[i + 1] - T[i]).toFixed(1)}` : i === act ? `00:0${(u - T[i]).toFixed(1)}` : '—'; ri.style.setProperty('--bar', `${(((u * 0.7) % 1) * 340 - 40).toFixed(0)}%`); });
        el[k + 'Clk'].textContent = `00:${(u < 10 ? '0' : '') + Math.max(0, u).toFixed(1)}`;
        const key = done ? 'SAVED' : rows[Math.max(0, act)][1];
        el[k + 'Key'].textContent = key; el[k + 'Ttl'].textContent = done ? '결과 저장 완료' : rows[Math.max(0, act)][0];
        const st = el[k + 'St']; st.innerHTML = `<i></i>${done ? 'COMPLETED' : 'RUNNING'}`; st.style.color = done ? C.ok : C.acc; st.style.borderColor = done ? '#2d6b49' : C.accL;
        const n = Math.floor(u / 0.7); el[k + 'N'].textContent = `응답 ${Math.max(0, n)}회 · 2 s 폴링`;
        const clock = (s: number) => { const tt = 14 * 3600 + 12 * 60 + 3 + s; const h = Math.floor(tt / 3600), m = Math.floor(tt / 60) % 60, se = tt % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${se.toFixed(1).padStart(4, '0')}`; };
        el[k + 'Log'].innerHTML = [`${clock(0)}  <span>REQUEST</span>  작업 등록 요청`, ...rows.map((r, i) => (u >= T[i] ? `${clock(T[i])}  <span>${i === rows.length - 1 && done ? 'COMPLETED' : 'RUNNING'}</span>  ${r[1]}` : '')).filter(Boolean)].slice(-7).join('<br>');
      }
      // ---- 테스트룸 ----
      if (sid === 'test') {
        const u = t - T_TEST, open = u > 2.0 && u < 2.65;
        el.resOpts.style.display = open ? 'block' : 'none'; el.resOpt.className = u > 2.25 ? 'hov' : '';
        el.resSel.textContent = u > 2.6 ? '응력 · MPa' : '재료 표시';
        el.cb.style.opacity = seg(u, 2.7, 0.5).toFixed(3);
        const df = u > 4.2; el.dfTg.querySelector('i')!.className = df ? 'on' : ''; el.dfChip.style.opacity = df ? '1' : '0'; el.vbChip.style.opacity = '0';
        el.ftRev.textContent = 'ev-…80ebc931 · r1'; el.ftMat.textContent = 'SSAB Domex Tube S355J2H';
        el.hist.querySelectorAll('rect[data-hb]').forEach((r, i) => ((r as SVGElement).style.opacity = seg(u, 2.9 + i * 0.03, 0.3).toFixed(3)));
      }
      // ---- 전후 비교 ----
      if (sid === 'compare') {
        const u = t - T_CMP;
        const k2 = 1 - Math.pow(1 - clamp01((u - 1.0) / 1.3), 3);   // 1.3초 cubic-out
        el.big.innerHTML = `${(63.13 * k2).toFixed(1)}<span>%</span>`;
        const g = outExpo((u - 1.4) / 0.9); el.mb1.style.transform = `scaleX(${g.toFixed(3)})`; el.mb2.style.transform = `scaleX(${g.toFixed(3)})`;
        el.evo.querySelectorAll('[data-ev]').forEach((p) => { const i = +(p as SVGElement).dataset.ev!; (p as SVGElement).style.opacity = seg(u, 4.6 + (i / 93) * 2.4, 0.15).toFixed(3); });
        el.ghChip.style.opacity = seg(u, 5.0, 0.4).toFixed(3);
        el.ftRev.textContent = 'ev-…80ebc931 · r2'; el.ftMat.textContent = 'EN AW-6082 T6 extruded aluminium';
      }
      if (sid === 'show' || sid === 'mission' || sid === 'job') { el.ftRev.textContent = 'PREVIEW GEOMETRY'; el.ftMat.textContent = 'SSAB Domex Tube S355J2H'; }
      // ---- 포인터 ----
      const p = ptrAt(PTRK, t);
      el.ptr.style.transform = `translate(${(p.x - 3).toFixed(1)}px, ${(p.y - 2).toFixed(1)}px) scale(${p.down ? 0.86 : 1})`;
      el.ptr.style.opacity = (seg(t, 0.8, 0.4) * (1 - seg(t, DUR - 0.9, 0.4))).toFixed(3);
      const ck = CLICKS.find(([c]) => t >= c - 0.06 && t < c + 0.45);
      if (ck) { const q = clamp01((t - ck[0] + 0.06) / 0.5); el.ring.style.opacity = (0.5 * (1 - q)).toFixed(3); el.ring.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${(0.5 + 0.7 * q).toFixed(3)})`; } else el.ring.style.opacity = '0';
    },
  };
}
