// 스텝 컨트롤러(STEP) — plan/screens.md §4-4. 스크롤 한 번 = 한 비트.
// 장면 섹션 높이 = 비트 수 × 무대 높이, 비트마다 스크롤 앵커가 있다(스크롤바·앵커 링크가 그대로 동작).
// 무대가 고정된 동안에만 휠·터치·키 입력을 가로채고, 첫·마지막 비트에서 바깥 방향 입력은 일반 스크롤로 놓는다.
// 터치 기기: 무대는 touch-action:none(브라우저 스크롤과 싸우지 않게). 놓을 때는 한 화면 가까이 직접 스크롤하고,
// 관성으로 밀려 들어오면 들어온 쪽 끝 비트에 붙잡는다(관성이 비트를 건너뛰며 지나가지 않게).

export interface StepOptions {
  section: HTMLElement;          // 높이를 갖는 장면 섹션
  stage: HTMLElement;            // sticky 무대
  durations: number[];           // durations[b] = 비트 b-1 → b 전환 길이(초), durations[0] = 0
  onPos: (pos: number) => void;  // 연속 위치(비트 b + 진행 k)
  onBeat?: (beat: number) => void;
  /** 터치 몸짓 안에서 바로 불린다(iOS 저전력 모드는 몸짓 밖 영상 재생을 막는다) */
  onGesture?: (dir: 1 | -1) => void;
  /** 진단 패널용 */
  debug?: (k: string, v: unknown) => void;
}

export interface StepController {
  goTo(beat: number, quick?: boolean): void;
  skip(): void;
  get beat(): number;
}

const WHEEL_STEP = 40, SWIPE_STEP = 40, INERTIA_MS = 180, REVERSE_SPEED = 1.6;

export function createStep(o: StepOptions): StepController {
  const N = o.durations.length;
  let cur = 0, pos = 0;
  let anim: { from: number; to: number; t0: number; dur: number } | null = null;
  let queued = 0;                 // 같은 방향 예약 1회(+1/-1)
  let acc = 0, accT = 0, lastWheel = 0, guard = false, active = false, syncing = false;

  const vh = () => o.stage.clientHeight || innerHeight;
  const top = () => o.section.getBoundingClientRect().top + scrollY;
  const anchor = (b: number) => top() + b * vh();
  const setPos = (p: number) => { pos = p; o.onPos(p); };
  const coarse = matchMedia('(pointer: coarse)').matches;
  // 즉시 이동 — 'instant' 값을 모르는 옛 사파리에서도 던지지 않게 위치 인자로
  const jump = (y: number) => { const el = document.documentElement, prev = el.style.scrollBehavior; el.style.scrollBehavior = 'auto'; scrollTo(0, Math.round(y)); el.style.scrollBehavior = prev; };

  function sync() {
    syncing = true;
    jump(anchor(cur));
    requestAnimationFrame(() => { syncing = false; });
  }

  function start(to: number, quick = false) {
    to = Math.max(0, Math.min(N - 1, to));
    if (to === cur && !anim) return;
    const from = anim ? pos : cur;
    let dur: number;
    if (quick) dur = 0.6;
    else if (Math.abs(to - from) <= 1.0001) {
      const span = o.durations[Math.max(Math.ceil(from), Math.ceil(to))] || 1;
      dur = (to < from ? span / REVERSE_SPEED : span) * Math.abs(to - from);
    } else dur = 0.6;
    anim = { from, to, t0: performance.now(), dur: Math.max(0.12, dur) * 1000 };
    cur = to;
    o.onBeat?.(cur);
  }

  function step(dir: 1 | -1) {
    if (anim) {
      const goingUp = anim.to > anim.from;
      if ((dir > 0) === goingUp) { queued = dir; return; }     // 같은 방향 → 1회 예약
      start(dir > 0 ? Math.ceil(pos) : Math.floor(pos));        // 반대 방향 → 그 자리에서 되감기
      queued = 0; return;
    }
    start(cur + dir);
  }

  function tick(now: number) {
    if (anim) {
      const k = Math.min(1, (now - anim.t0) / anim.dur);
      setPos(anim.from + (anim.to - anim.from) * k);
      if (k >= 1) {
        anim = null; setPos(cur); sync();
        if (queued) { const q = queued; queued = 0; start(cur + q); }
      }
    }
    if (guard && !anim && now - lastWheel > INERTIA_MS) guard = false;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  let prevTop = Infinity, leaving = 0;   // leaving = 직접 스크롤로 장면을 떠나는 중(그동안은 붙잡지 않는다)
  function measure() {
    const r = o.section.getBoundingClientRect();
    const was = active, fromAbove = prevTop > 1;
    prevTop = r.top;
    active = r.top <= 1 && r.bottom >= vh() - 1;
    o.debug?.('scroll', `top=${Math.round(r.top)} vh=${vh()} active=${active} cur=${cur}`);
    if (coarse) {
      o.stage.style.touchAction = active ? 'none' : '';      // 장면 안에서만 브라우저 스크롤을 끈다(밖에서 무대를 잡고 내려오는 건 그대로)
      if (performance.now() < leaving) return;
      if (active && !was && !anim) { const b = fromAbove ? 0 : N - 1; if (b !== cur) { cur = b; setPos(b); o.onBeat?.(b); } sync(); return; }
      if (!active && !anim) { const b = r.top > 0 ? 0 : N - 1; if (b !== cur) { cur = b; setPos(b); o.onBeat?.(b); } }
      if (active && !anim && !syncing && Math.abs(-r.top - cur * vh()) > 2) sync();   // 남은 관성은 붙잡는다
      return;
    }
    if (!active && !anim) {
      const b = r.top > 0 ? 0 : N - 1;                       // 위에 있으면 첫 비트, 지나갔으면 마지막 비트
      if (b !== cur) { cur = b; setPos(b); o.onBeat?.(b); }
    }
    if (active && !was) { guard = true; lastWheel = performance.now(); }   // 들어오는 관성은 무시하고 비트에 맞춘다
    if (active && !anim && !syncing) {
      const b = Math.max(0, Math.min(N - 1, Math.round(-r.top / vh())));
      if (b !== cur) { cur = b; setPos(b); o.onBeat?.(b); }     // 스크롤바·앵커 점프 → 가장 가까운 비트(전환 생략)
      if (!guard && Math.abs(-r.top - cur * vh()) > 2) sync();
    }
  }
  addEventListener('scroll', measure, { passive: true });
  addEventListener('resize', () => { measure(); if (active && !anim) sync(); });
  measure();

  const releasing = (dir: number) => !anim && !guard && ((cur === 0 && dir < 0) || (cur === N - 1 && dir > 0));

  addEventListener('wheel', e => {
    if (!active) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * vh() : e.deltaY;
    const dir = Math.sign(dy) as 1 | -1;
    if (!dir) return;
    if (releasing(dir)) return;                               // 끝에서 바깥 방향 → 일반 스크롤
    e.preventDefault();
    const now = performance.now(), gap = now - lastWheel;
    lastWheel = now;
    if (guard && gap <= INERTIA_MS) return;                  // 관성 꼬리: 180ms 끊기기 전까지는 같은 몸짓
    guard = false;                                           // 끊긴 뒤 들어온 입력 = 새 몸짓(전환 중이면 예약·되감기)
    if (now - accT > 200) acc = 0;
    acc += dy; accT = now;
    if (Math.abs(acc) >= WHEEL_STEP) { acc = 0; guard = true; step(dir); }
  }, { passive: false });

  let ty = 0, tActive = false;
  addEventListener('touchstart', e => { ty = e.touches[0].clientY; tActive = active; o.debug?.('touch', `start active=${active}`); }, { passive: true });
  addEventListener('touchmove', e => {
    if (!tActive || !active) return;
    if (e.cancelable) e.preventDefault();                    // 무대 위 스크롤은 전부 직접 처리
  }, { passive: false });
  addEventListener('touchend', e => {
    if (!tActive || !active) return;
    const dy = ty - e.changedTouches[0].clientY;
    o.debug?.('touch', `end dy=${Math.round(dy)} cur=${cur}`);
    if (Math.abs(dy) < SWIPE_STEP) return;
    const dir = Math.sign(dy) as 1 | -1;
    if (releasing(dir)) {                                   // 끝에서 바깥 방향 → 장면 밖으로 한 화면 가까이
      const y = dir > 0 ? top() + o.section.offsetHeight - vh() + vh() * 0.8 : top() - vh() * 0.8;
      leaving = performance.now() + 1200;
      scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
      return;
    }
    step(dir);
    o.onGesture?.(dir);
  });

  addEventListener('keydown', e => {
    if (!active || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target as HTMLElement;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    let dir = 0;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) dir = 1;
    if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) dir = -1;
    if (!dir || releasing(dir)) return;
    e.preventDefault();
    if (!e.repeat) step(dir as 1 | -1);
  });

  return {
    goTo(beat: number, quick = true) {
      if (!active) { jump(anchor(0)); measure(); }
      queued = 0; start(beat, quick);
    },
    skip() {
      anim = null; queued = 0; leaving = performance.now() + 1500;
      scrollTo({ top: Math.round(top() + o.section.offsetHeight - vh() + 2), behavior: 'smooth' });
    },
    get beat() { return cur; },
  };
}
