// 브랜드 자산 굽기 — 로고 도형 원본(src/lib/logo.mjs) 하나에서 파비콘·앱 아이콘·로고 파일·홈 미리보기·브랜드 시트를 만든다.
// 사용: node scripts/build-brand.mjs   (npm run brand)
// Playwright: 환경변수 PLAYWRIGHT_MJS → 이 PC 의 공용 설치본 → 'playwright' 패키지
import fs from 'node:fs';
import { wordmark, wordmarkKo, symbol, SPARK } from '../src/lib/logo.mjs';
const known = 'C:/Users/ddolm/orca/workspaces/control/kelpie/gpt-6/web/node_modules/playwright/index.mjs';
const pw = process.env.PLAYWRIGHT_MJS || (fs.existsSync(known) ? known : '');
const { chromium } = await import(pw ? 'file:///' + pw.replace(/\\/g, '/') : 'playwright');

const BG = '#0c1016', INK = '#e6ebf1', DARK = '#111418', SPARK_ON_LIGHT = '#c08a2a';
const xml = s => `<?xml version="1.0" encoding="UTF-8"?>\n${s.replace('<svg class=""', '<svg')}\n`;
fs.mkdirSync('public/brand', { recursive: true }); fs.mkdirSync('public/icons', { recursive: true }); fs.mkdirSync('docs/brand', { recursive: true });

// 벡터 원본(상표 출원·인쇄용)
const files = {
  'terdien-wordmark.svg': wordmark({ fill: INK }),
  'terdien-wordmark-dark.svg': wordmark({ fill: DARK, spark: SPARK_ON_LIGHT }),
  'terdien-wordmark-ko.svg': wordmarkKo({ fill: INK }),
  'terdien-wordmark-ko-dark.svg': wordmarkKo({ fill: DARK, spark: SPARK_ON_LIGHT }),
  'terdien-symbol.svg': symbol({ fill: INK }),
  'terdien-symbol-dark.svg': symbol({ fill: DARK, spark: SPARK_ON_LIGHT }),
  'terdien-app-icon.svg': symbol({ fill: INK, bg: BG, pad: 8 }),
};
for (const [f, s] of Object.entries(files)) fs.writeFileSync(`public/brand/${f}`, xml(s));
fs.writeFileSync('public/favicon.svg', xml(symbol({ fill: INK, bg: BG, pad: 6 })));

const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const shot = async (html, w, h, path, type = 'png') => {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await p.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden} svg{display:block}</style></head><body>${html}</body></html>`);
  await p.waitForTimeout(150); await p.screenshot({ path, type, ...(type === 'jpeg' ? { quality: 88 } : {}) }); await p.close();
};
// 앱 아이콘(둥근 사각은 기기가 깎으므로 꽉 찬 바탕)
for (const [n, out] of [[180, 'public/apple-touch-icon.png'], [192, 'public/icons/icon-192.png'], [512, 'public/icons/icon-512.png']]) {
  await shot(`<div style="width:${n}px;height:${n}px;background:${BG}">${symbol({ fill: INK, pad: 14 }).replace('<svg', `<svg width="${n}" height="${n}"`)}</div>`, n, n, out);
}
// 홈 링크 미리보기(1392×728): 워드마크 + 한글 + 한 줄
await shot(`<div style="width:1392px;height:728px;background:radial-gradient(60% 70% at 70% 30%, rgba(226,180,92,.10), transparent 70%), ${BG};display:grid;align-content:center;padding:0 120px;box-sizing:border-box;font-family:'Pretendard Variable',Pretendard,'Malgun Gothic',sans-serif">
  <div style="height:150px">${wordmark({ gradient: 'm' }).replace('<svg', '<svg height="150"')}</div>
  <div style="display:flex;align-items:center;gap:26px;margin-top:40px;color:${INK}"><div style="height:34px">${wordmarkKo({ fill: INK }).replace('<svg', '<svg height="34"')}</div><div style="font-size:34px;font-weight:600;color:#8796a8;letter-spacing:-.02em">아이디어를 현실로.</div></div>
</div>`, 1392, 728, 'public/og/home.jpg', 'jpeg');
// 브랜드 시트(검토·출원 준비용)
const cell = (bg, inner, label) => `<div style="background:${bg};border-radius:14px;padding:34px;display:grid;gap:18px;align-content:center;justify-items:start"><div>${inner}</div><div style="font:500 13px sans-serif;color:${bg === '#f3f1ec' ? '#555' : '#8796a8'}">${label}</div></div>`;
await shot(`<div style="width:1600px;height:1180px;background:#070a0e;padding:40px;box-sizing:border-box;display:grid;grid-template-columns:1fr 1fr;gap:20px;font-family:sans-serif">
  ${cell(BG, wordmark({ gradient: 's1' }).replace('<svg', '<svg width="640"'), '영문 워드마크 · 금속(히어로)')}
  ${cell('#f3f1ec', wordmark({ fill: DARK, spark: SPARK_ON_LIGHT }).replace('<svg', '<svg width="640"'), '영문 워드마크 · 밝은 바탕')}
  ${cell(BG, wordmarkKo({ fill: INK }).replace('<svg', '<svg width="360"'), '한글 워드마크 테르디엔')}
  ${cell(BG, `<div style="display:flex;gap:36px;align-items:center">${symbol({ fill: INK }).replace('<svg', '<svg width="140"')}${symbol({ fill: INK, bg: '#151b24', pad: 8 }).replace('<svg', '<svg width="140"')}${symbol({ fill: INK, bg: '#151b24', pad: 8 }).replace('<svg', '<svg width="48"')}${symbol({ fill: INK, bg: '#151b24', pad: 8 }).replace('<svg', '<svg width="20"')}</div>`, '심볼 · 앱 아이콘 · 작은 크기')}
  ${cell(BG, `<div style="display:flex;gap:22px;align-items:center;color:${INK}">${symbol({ fill: INK }).replace('<svg', '<svg height="78"')}<div style="display:grid;gap:14px">${wordmark({ fill: INK }).replace('<svg', '<svg height="46"')}${wordmarkKo({ fill: INK }).replace('<svg', '<svg height="26"')}</div></div>`, '조합형(심볼 + 영문 + 한글)')}
  ${cell(BG, `<div style="display:flex;gap:14px;align-items:center">${[['#e2b45c', '금색 I · #E2B45C'], ['#e6ebf1', '글자 · #E6EBF1'], ['#0c1016', '바탕 · #0C1016'], ['#c08a2a', '밝은 바탕 금색 · #C08A2A']].map(([c, t]) => `<div style="display:grid;gap:8px"><div style="width:120px;height:70px;border-radius:10px;background:${c};border:1px solid #2a3442"></div><div style="font:500 12px sans-serif;color:#8796a8">${t}</div></div>`).join('')}</div>`, '색')}
</div>`, 1600, 1180, 'docs/brand/terdien-brand-sheet.png');
await b.close();
console.log('ok brand', Object.keys(files).length, 'svg + favicon + icons + og/home + sheet', SPARK);
