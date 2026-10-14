// 모든 페이지 공통 — 영상 재생기(MEDIA, 명세 §4-5) · 영상 멈춤 · 등장 연출 · 머리줄 · 메일 복사.
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => mqReduce.matches;
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* 저장 못 해도 동작은 같다 */ } },
};

// ── 영상 재생기: 화면에 보이면 재생, 벗어나면 정지. 동시 재생 PC 2 · 휴대폰 1, 전체 멈춤, 실패하면 누르면 재생 ──
type V = { ratio: number };
const vids = new Map<HTMLVideoElement, V>();
let holdAll = store.get('tdn-hold') === '1';
export const held = () => holdAll;
const phone = () => innerWidth < 820;
const maxPlaying = () => (phone() ? 1 : 2);
const playAt = () => (phone() ? 0.6 : 0.5);   // 보이는 비율이 이만큼 넘으면 재생 후보
const boxOf = (v: HTMLVideoElement) => v.closest<HTMLElement>('.phone-comp, .frame, .pst') || v.parentElement;
const io = new IntersectionObserver(es => {
  es.forEach(e => { const s = vids.get(e.target as HTMLVideoElement); if (s) s.ratio = e.intersectionRatio; });
  schedule();
}, { threshold: [0, 0.2, 0.5, 0.6, 0.8, 1] });

export function watch(root: ParentNode = document) {
  $$<HTMLVideoElement>('video[data-auto]', root).forEach(v => {
    if (vids.has(v)) return;
    vids.set(v, { ratio: 0 });
    io.observe(v);
    const wrap = v.closest('.vid');
    v.addEventListener('playing', () => wrap?.classList.add('live'));
    const box = boxOf(v);
    if (box && !$('.play-btn', box)) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'play-btn';
      b.innerHTML = '<svg aria-hidden="true"><use href="#ply"/></svg>재생';
      b.addEventListener('click', ev => {
        ev.preventDefault(); ev.stopPropagation();
        v.dataset.user = '1';
        if (v.preload === 'none') v.preload = 'auto';
        v.play().then(() => box.classList.remove('blocked')).catch(() => {});
      });
      box.appendChild(b);
    }
  });
  schedule();
}

let pend = 0;
export function schedule() { cancelAnimationFrame(pend); pend = requestAnimationFrame(apply); }
function apply() {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const visible = [...vids.entries()].filter(([v, s]) => v.isConnected && v.offsetParent !== null && s.ratio >= playAt());
  visible.sort((a, b) => b[1].ratio - a[1].ratio);
  const keep = new Set(visible.slice(0, maxPlaying()).map(([v]) => v));
  for (const [v, s] of vids) {
    const box = boxOf(v);
    const user = v.dataset.user === '1';
    const want = keep.has(v) && !holdAll && !document.hidden && (!reduced() || user) && !(saveData && !user);
    if (want && v.paused) {
      if (v.preload === 'none') v.preload = 'auto';
      v.play().then(() => box?.classList.remove('blocked')).catch(() => box?.classList.add('blocked'));
    } else if (!want && !v.paused && (s.ratio < 0.2 || holdAll || document.hidden || !keep.has(v))) {
      v.pause();
    }
    if (box && (reduced() || saveData) && v.paused && !user) box.classList.add('blocked');
    if (box && !reduced() && !holdAll && keep.has(v) && !v.paused) box.classList.remove('blocked');
  }
}
document.addEventListener('visibilitychange', schedule);
addEventListener('resize', schedule, { passive: true });
mqReduce.addEventListener('change', schedule);

// ── 영상 멈춤(머리줄): 모든 영상·움직임 정지, 새로고침 뒤에도 유지 ──
const holdBtn = $<HTMLButtonElement>('[data-hold]');
function setHold(on: boolean) {
  holdAll = on;
  store.set('tdn-hold', on ? '1' : '0');
  holdBtn?.setAttribute('aria-pressed', String(on));
  holdBtn?.setAttribute('aria-label', on ? '영상 재생' : '영상 멈춤');
  document.dispatchEvent(new CustomEvent('tdn-hold', { detail: on }));
  schedule();
}
holdBtn?.addEventListener('click', () => setHold(!holdAll));
setHold(holdAll);

// ── 머리줄: 내리면 숨고 올리면 나타남, 맨 위가 아니면 반투명 면 ──
const hdr = $('[data-hdr]');
let lastY = scrollY;
const onScroll = () => {
  const y = scrollY;
  hdr?.classList.toggle('hide', y > lastY && y > 160);
  hdr?.classList.toggle('solid', y > 40);
  lastY = y;
};
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ── 메일 복사 ──
$$<HTMLButtonElement>('[data-copy]').forEach(b => b.addEventListener('click', async () => {
  const t = $('[data-copy-t]', b)!;
  try { await navigator.clipboard.writeText(b.dataset.copy!); b.classList.add('done'); t.textContent = '복사했습니다'; }
  catch {
    const mail = $('[data-mail]');
    if (mail) { const r = document.createRange(); r.selectNodeContents(mail); const s = getSelection(); s?.removeAllRanges(); s?.addRange(r); }
    t.textContent = '길게 눌러 복사하세요';
  }
  setTimeout(() => { b.classList.remove('done'); t.textContent = '주소 복사'; }, 2000);
}));

// ── 실제 화면 크게 보기: 주요 기능 사진을 누르면 원본 해상도로 화면 가득(Esc·바깥·닫기). 지원하면 누른 사진이 그 자리에서 커진다 ──
const dlg = $<HTMLDialogElement>('[data-zoom-dlg]');
if (dlg) {
  const zImg = $<HTMLImageElement>('[data-zoom-img]', dlg)!, zT = $('[data-zoom-t]', dlg)!;
  let from: HTMLImageElement | null = null;
  const vt = (fn: () => void) => {
    const d = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } };
    if (!d.startViewTransition || reduced()) { fn(); return; }
    if (from) from.style.viewTransitionName = 'zoom';
    const t = d.startViewTransition(() => { if (from) from.style.viewTransitionName = ''; zImg.style.viewTransitionName = 'zoom'; fn(); });
    t.finished.finally(() => { zImg.style.viewTransitionName = ''; });
  };
  const open = (box: HTMLElement) => {
    from = box.querySelector('img');
    zImg.src = from?.currentSrc || box.dataset.zoom!;
    zImg.alt = box.dataset.zoomCap ?? '';
    zT.textContent = box.dataset.zoomCap ?? '';
    // 화면에 걸린 것보다 큰 원본(JPEG)을 뒤에서 받아 바꿔 끼운다
    const hi = new Image(); hi.decoding = 'async'; hi.src = box.dataset.zoom!;
    hi.decode().then(() => { if (dlg.open) zImg.src = hi.src; }).catch(() => {});
    vt(() => { dlg.showModal(); document.documentElement.classList.add('zoomed'); });
  };
  const close = () => {
    if (!dlg.open) return;
    const shut = () => { dlg.close(); document.documentElement.classList.remove('zoomed'); };
    if (from) { const d = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } };
      if (d.startViewTransition && !reduced()) {
        zImg.style.viewTransitionName = 'zoom';
        const t = d.startViewTransition(() => { zImg.style.viewTransitionName = ''; from!.style.viewTransitionName = 'zoom'; shut(); });
        t.finished.finally(() => { if (from) from.style.viewTransitionName = ''; }); return;
      } }
    shut();
  };
  document.addEventListener('click', e => {
    const box = (e.target as Element).closest?.<HTMLElement>('[data-zoom]');
    if (box && !dlg.open) { e.preventDefault(); open(box); }
  });
  $$<HTMLElement>('[data-zoom]').forEach(b => { b.tabIndex = 0; b.setAttribute('role', 'button'); b.setAttribute('aria-label', `${b.dataset.zoomCap ?? '화면'} 크게 보기`);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(b); } }); });
  $('[data-zoom-x]', dlg)?.addEventListener('click', close);
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); close(); });
}

// ── 등장: 미리 숨겨 두지 않는다. 화면 밖이던 것이 첫 픽셀을 보일 때 그 자리에서 한 번 재생(스크립트·관찰이 없으면 그냥 보임) ──
const EXPO = 'cubic-bezier(.16,1,.3,1)';
const REVEAL: Record<string, (el: HTMLElement) => void> = {
  media(el) {
    el.animate([{ clipPath: 'inset(7% 6% 7% 6% round 8px)' }, { clipPath: 'inset(0 0 0 0 round 8px)' }], { duration: 1100, easing: EXPO, fill: 'backwards' });
    const inner = el.querySelector<HTMLElement>('.vid, img.fill, .phone-comp, .pair-in');
    inner?.animate([{ transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 1100, easing: EXPO, fill: 'backwards' });
  },
  title(el) { el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 80, easing: EXPO, fill: 'backwards' }); },
};
const rio = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  rio.unobserve(e.target);
  const el = e.target as HTMLElement;
  if (!reduced()) REVEAL[el.dataset.rv!]?.(el);
}), { threshold: 0 });
export function prepReveal(root: ParentNode = document) {
  const vh = innerHeight;
  $$('[data-reveal="media"]', root).forEach(el => { if (el.getBoundingClientRect().top > vh) { el.dataset.rv = 'media'; rio.observe(el); } });
  $$('[data-reveal="title"]', root).forEach(el => { if (el.getBoundingClientRect().top > vh) { el.dataset.rv = 'title'; rio.observe(el); } });
}

watch(document);
prepReveal(document);
