// motion.js — one tokens file, imported everywhere, no inline numbers in the piece.
// Values and their sources: domains/create/video/12-모션-수치표.md.

export const EASE = {
  enter: 'cubic-bezier(0.16, 1, 0.3, 1)',    // ease-out-expo: text and logo reveals
  premium: 'cubic-bezier(0.22, 1, 0.36, 1)', // ease-out-quint: premium entrances
  move: 'cubic-bezier(0.76, 0, 0.24, 1)',    // ease-in-out-quart: moves and camera pushes
  exit: 'cubic-bezier(0.7, 0, 0.84, 0)',     // ease-in-expo: fast exits
  pop: 'cubic-bezier(0.34, 1.56, 0.64, 1)',  // ease-out-back: playful overshoot
};
export const MS = { feedback: 150, move: 400, hero: 750, exit: 240 };
export const STAGGER = { letter: 30, word: 90, item: 60 };

// Cubic-bezier easing as a pure function, for renderAt(t) code (CSS strings above are for keyframes).
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (u) => ((ax * u + bx) * u + cx) * u;
  const sy = (u) => ((ay * u + by) * u + cy) * u;
  const dx = (u) => (3 * ax * u + 2 * bx) * u + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let u = x;
    for (let i = 0; i < 8; i++) { // Newton, then bisection if the slope is too flat
      const e = sx(u) - x;
      if (Math.abs(e) < 1e-7) return sy(u);
      const d = dx(u);
      if (Math.abs(d) < 1e-6) break;
      u -= e / d;
    }
    let lo = 0, hi = 1;
    u = x;
    for (let i = 0; i < 40; i++) {
      const v = sx(u);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = u; else hi = u;
      u = (lo + hi) / 2;
    }
    return sy(u);
  };
}
export const ease = {
  enter: bezier(0.16, 1, 0.3, 1),
  premium: bezier(0.22, 1, 0.36, 1),
  move: bezier(0.76, 0, 0.24, 1),
  exit: bezier(0.7, 0, 0.84, 0),
  pop: bezier(0.34, 1.56, 0.64, 1),
};

// Damping ratio from any library's numbers (stiffness k, damping d, mass m): 1 = no bounce.
export const dampingRatio = (k, d, m = 1) => d / (2 * Math.sqrt(k * m));

// A spring as a pure function of time, from 0 to 1, so any frame renders on its own.
// zeta: damping ratio (1 no bounce, 0.7-0.85 premium, 0.4-0.6 playful). f: natural frequency in Hz.
export function spring(t, zeta = 0.7, f = 2) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * f;
  if (zeta >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const wd = w * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + ((zeta * w) / wd) * Math.sin(wd * t));
}

// Progress of a segment [start, start + dur) in seconds, clamped to 0..1.
export const seg = (t, start, dur) => Math.min(1, Math.max(0, (t - start) / dur));

// Beat grid: compute every beat from time and round per beat; never add a rounded frame count.
export const beatFrame = (n, bpm, fps) => Math.round((n * 60 * fps) / bpm);

// Seeded PRNG (mulberry32): the render contract bans unseeded Math.random.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// Loop helpers: phase in 0..1 with whole-number cycles lands frame N-1 back into frame 0.
export const phase = (t, loop) => (((t % loop) + loop) % loop) / loop;
export const loopSin = (t, loop, cycles = 1) => Math.sin(2 * Math.PI * cycles * phase(t, loop));
