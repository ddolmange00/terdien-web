// H-1 히어로: 천천히 흐르는 입자 + 포인터 비켜나기, 워드마크가 포인터 쪽으로 약간 기운다(최대 6°).
export function mountHeroField(canvas: HTMLCanvasElement, word: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 입체 금속 로고 영상: 첫 프레임을 그릴 수 있으면 도형 로고와 바꾼다. 동작 줄이기면 포스터(정지)만
  const metal = word.querySelector<HTMLVideoElement>('[data-metal]');
  if (metal) {
    const show = () => word.classList.add('has-metal');
    if (reduce) { metal.removeAttribute('loop'); metal.preload = 'none'; const img = new Image(); img.onload = show; img.src = metal.poster; }
    else {
      if (metal.readyState >= 2) show(); else { metal.addEventListener('loadeddata', show, { once: true }); metal.addEventListener('playing', show, { once: true }); }
      metal.play().catch(() => { /* 저전력 모드 등: 포스터만 */ const img = new Image(); img.onload = show; img.src = metal.poster; });
      new IntersectionObserver(es => { if (es[0].isIntersecting) metal.play().catch(() => {}); else metal.pause(); }).observe(metal);
    }
  }
  const ctx = canvas.getContext('2d')!;
  let W = 0, H = 0, DPR = 1;
  const N = innerWidth < 760 ? 260 : 520;
  const px = new Float32Array(N), py = new Float32Array(N), sp = new Float32Array(N), sz = new Float32Array(N), al = new Float32Array(N);
  const pointer = { x: -9999, y: -9999 };
  function seed() {
    for (let i = 0; i < N; i++) { px[i] = Math.random() * W; py[i] = Math.random() * H; sp[i] = 6 + Math.random() * 18; sz[i] = Math.random() < 0.08 ? 2 : 1.2; al[i] = 0.15 + Math.random() * 0.5; }
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height; DPR = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    seed();
  }
  resize();
  addEventListener('resize', resize);
  canvas.parentElement!.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    if (!reduce) {
      const nx = (pointer.x / W - 0.5) * 2, ny = (pointer.y / H - 0.5) * 2;
      word.style.setProperty('--ry', `${(nx * 6).toFixed(2)}deg`);
      word.style.setProperty('--rx', `${(-ny * 4).toFixed(2)}deg`);
    }
  });
  canvas.parentElement!.addEventListener('pointerleave', () => { pointer.x = pointer.y = -9999; word.style.setProperty('--rx', '0deg'); word.style.setProperty('--ry', '0deg'); });

  let last = performance.now(), visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(canvas);
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (visible) {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < N; i++) {
        if (!reduce) { px[i] += sp[i] * dt; if (px[i] > W + 4) { px[i] = -4; py[i] = Math.random() * H; } }
        let x = px[i], y = py[i];
        const dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy;
        if (d2 < 120 * 120 && d2 > 0.1) { const d = Math.sqrt(d2), f = (1 - d / 120); x += dx / d * f * f * 40; y += dy / d * f * f * 40; }
        ctx.fillStyle = i % 9 === 0 ? `rgba(226,180,92,${al[i]})` : `rgba(167,196,194,${al[i] * 0.8})`;
        ctx.fillRect(x, y, sz[i], sz[i]);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
