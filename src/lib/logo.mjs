// TERDIEN 브랜드 로고 — 글꼴이 아니라 직접 설계한 도형(상표용 고유 형태). 사이트(Logo.astro)와 자산 굽기(scripts/build-brand.mjs)가 같이 쓴다.
// 축: '금색 I' — 가운데 선 한 사람(I). 영문 I · 한글 '디'의 ㅣ · 심볼 T 의 기둥이 같은 금색 세로획이다.
//   흰 가로획(계획) 아래 금색 기둥(맡아서 해내는 사람) = 심볼. '한 사람이 맡아도, 일은 팀처럼 돌아갑니다.'
// 좌표: 대문자 높이 100(위 0 → 아래 100). 세로획 V, 가로획 H(조금 가늘게 — 넓은 비례에 긴장감).
// 영문은 글자마다 외곽선 하나(입체 렌더 tools/brand-render 와 공용), 한글은 획 도형을 따로 그린다.
export const SPARK = '#e2b45c';
const V = 19, H = 15, TRACK = 24;

const r = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const poly = (...p) => `M${p.map(q => q.join(' ')).join('L')}Z`;

// 영문 글자: { w: 너비, d: 도형 목록, g?: 금색 도형 목록 } — 글자마다 겹침 없는 외곽선 하나(입체로 뽑아도 이음매가 없다). 속(D·R)은 같은 경로 안 안쪽 고리(evenodd)
const LAT = {
  T: { w: 94, d: [poly([0, 0], [94, 0], [94, H], [47 + V / 2, H], [47 + V / 2, 100], [47 - V / 2, 100], [47 - V / 2, H], [0, H])] },
  E: { w: 78, d: [poly([0, 0], [78, 0], [78, H], [V, H], [V, 50 - H / 2], [66, 50 - H / 2], [66, 50 + H / 2], [V, 50 + H / 2], [V, 100 - H], [78, 100 - H], [78, 100], [0, 100])] },
  // R: 각진 원 모양 볼이 그대로 사선 다리로 흘러내린다(되꺾임 없는 외곽선 — 입체 모서리가 튀지 않게)
  R: { w: 89, d: [`M0 0H51C73 0 85 11 85 30C85 45 78 55 65.5 58.6L89 100H67L47.8 60H${V}V100H0Z` + `M${V} ${H}H49C62 ${H} 67 21 67 30C67 39 62 ${60 - H} 49 ${60 - H}H${V}Z`] },
  D: { w: 96, d: ['M0 0H53C81 0 96 17 96 50C96 83 81 100 53 100H0Z' + `M${V} ${H}H51C69 ${H} 77 28 77 50C77 72 69 ${100 - H} 51 ${100 - H}H${V}Z`] },
  // I: 금색 세로획(한 사람)
  I: { w: V, d: [], g: [r(0, 0, V, 100)] },
  // N: 두 기둥 + 사선, 겹친 자리를 계산해 외곽선 하나로
  N: { w: 96, d: [poly([0, 0], [25, 0], [96 - V, 100 * (96 - V - 25) / 71], [96 - V, 0], [96, 0], [96, 100], [71, 100], [V, 100 * V / 71], [V, 100], [0, 100])] },
};

const KV = 17, KH = 14;
// 한글 '테르디엔': 영문과 같은 굵기 체계(세로 17·가로 14), 모음 세로획은 자음보다 위아래로 조금 길게
const KO = [
  // 테: ㅌ + ㅔ
  { w: 104, d: [r(0, 0, KV, 100), r(0, 0, 46, KH), r(0, 43, 42, KH), r(0, 100 - KH, 48, KH), r(54, 43, 14, KH), r(66, -5, KV, 110), r(87, -5, KV, 110)] },
  // 르: ㄹ + ㅡ
  { w: 98, d: [r(4, 0, 90, KH), r(94 - KV, 0, KV, 36), r(4, 22, 90, KH), r(4, 22, KV, 36), r(4, 50, 90, KH), r(-4, 86, 106, KH)] },
  // 디: ㄷ + ㅣ(금색)
  { w: 94, d: [r(0, 0, 54, KH), r(0, 0, KV, 100), r(0, 100 - KH, 58, KH)], g: [r(77, -5, KV, 110)] },
  // 엔: ㅇ + ㅔ + 받침 ㄴ
  { w: 104, d: ['M26 0A26 26 0 1 1 25.99 0ZM26 14A12 12 0 1 0 26.01 14Z', r(54, 19, 14, KH), r(66, -5, KV, 66), r(87, -5, KV, 66), r(6, 70, KV, 35), r(6, 105 - KH, 98, KH)] },
];

function setLine(glyphs, track) {
  let x = 0; const parts = [], golds = [];
  for (const gl of glyphs) {
    for (const d of gl.d) parts.push(`<path transform="translate(${x} 0)" d="${d}"/>`);
    for (const d of gl.g ?? []) golds.push(`<path transform="translate(${x} 0)" d="${d}"/>`);
    x += gl.w + track;
  }
  return { w: x - track, parts, golds };
}
const svg = (vb, title, cls, defs, body) => `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="${title}"><title>${title}</title>${defs}${body}</svg>`;
// 히어로용: 은빛 금속 + 금빛 금속(금색 I)
const metal = id => `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset="0" stop-color="#f6f8fb"/><stop offset=".55" stop-color="#bcc6d2"/><stop offset="1" stop-color="#7f8c9b"/></linearGradient><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset="0" stop-color="#f6d999"/><stop offset=".55" stop-color="#e2b45c"/><stop offset="1" stop-color="#b8852f"/></linearGradient></defs>`;

/** 영문 워드마크. fill = 글자색(기본 currentColor), gradient = 금속 그라데이션 id(히어로) */
export function wordmark({ fill = 'currentColor', spark = SPARK, gradient, title = 'TERDIEN', cls = '' } = {}) {
  const L = setLine([...'TERDIEN'].map(c => LAT[c]), TRACK), pad = 2;
  return svg(`${-pad} ${-pad} ${L.w + pad * 2} ${100 + pad * 2}`, title, cls, gradient ? metal(gradient) : '',
    `<g fill="${gradient ? `url(#${gradient})` : fill}" fill-rule="evenodd">${L.parts.join('')}</g><g fill="${gradient ? `url(#${gradient}g)` : spark}">${L.golds.join('')}</g>`);
}

/** 워드마크 도형만 — <symbol viewBox="-2 -2 698 104"> 안에 넣어 여러 곳에서 <use>로 다시 쓴다(글자 currentColor, I 금색) */
export function wordmarkPaths({ spark = SPARK } = {}) {
  const L = setLine([...'TERDIEN'].map(c => LAT[c]), TRACK);
  return `<g fill="currentColor" fill-rule="evenodd">${L.parts.join('')}</g><g fill="${spark}">${L.golds.join('')}</g>`;
}

/** 한글 워드마크 '테르디엔' */
export function wordmarkKo({ fill = 'currentColor', spark = SPARK, title = '테르디엔', cls = '' } = {}) {
  const L = setLine(KO, 20), pad = 6;
  return svg(`${-pad - 4} ${-pad - 5} ${L.w + pad * 2 + 8} ${110 + pad * 2}`, title, cls, '',
    `<g fill="${fill}" fill-rule="evenodd">${L.parts.join('')}</g><g fill="${spark}">${L.golds.join('')}</g>`);
}

/** 심볼: 흰 가로획(계획) 아래 떨어져 선 금색 기둥(맡아서 해내는 사람) = T. bg 를 주면 둥근 사각 바탕(앱 아이콘), pad = 안쪽 여백(%) */
export function symbol({ fill = 'currentColor', spark = SPARK, bg, title = 'TERDIEN', cls = '', pad = 0 } = {}) {
  const back = bg ? `<rect width="100" height="100" rx="22" fill="${bg}"/>` : '';
  const k = 1 - pad * 2 / 100, t = `translate(${pad} ${pad}) scale(${k})`;
  return svg('0 0 100 100', title, cls, '', `${back}<g transform="${t}"><path d="${r(14, 15, 72, 17)}" fill="${fill}"/><path d="${r(50 - 10.5, 15 + 17 + 8, 21, 86 - 15 - 17 - 8)}" fill="${spark}"/></g>`);
}
