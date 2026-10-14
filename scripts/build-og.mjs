// 공유 미리보기(OG 1200×630) 굽기 — 페이지마다 그 작업의 대표 화면 + 이름 + 워드마크. 설치된 Chrome 의 headless 스크린샷만 쓴다(의존성 없음).
//   npm run og            # 홈 · /how · 작업 전부
//   ONLY=trading npm run og
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { wordmarkPaths } from '../src/lib/logo.mjs';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ROOT = process.cwd();
const PUB = path.join(ROOT, 'public');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'terdien-og-'));
const only = (process.env.ONLY || '').split(',').filter(Boolean);
const f = u => pathToFileURL(path.join(PUB, u)).href;

// 콘텐츠 파일 앞머리(YAML)에서 필요한 칸만 읽는다
function front(file) {
  const t = fs.readFileSync(file, 'utf8').split('---')[1];
  const get = k => { const m = new RegExp(`^${k}:\\s*"?([^"\\n]+)"?`, 'm').exec(t); return m ? m[1].trim() : ''; };
  const media = /^media:\s*\{([^\n]+)\}/m.exec(t)?.[1] ?? '';
  const pick = k => new RegExp(`${k}:\\s*([^,}\\s]+)`).exec(media)?.[1];
  const still = media.includes('t: video') || media.includes('t: phone') ? (pick('poster') ?? pick('src')) : pick('src');
  return { slug: get('slug'), title: get('title'), sub: get('sub'), one: get('oneLiner'), status: get('status'), still, phone: media.includes('t: phone'), og: get('ogImage') };
}
const CAT = { trading: '트레이딩', algae: 'AI·데이터', 'flight-log': '앱', civilization: '게임', terdiengame: '게임', optiframe: 'AI·데이터', 'labor-office': '도구', brainstorm: '도구' };

const css = `
@font-face{font-family:"Wanted Sans Variable";font-weight:400 1000;src:url('${pathToFileURL(path.join(ROOT, 'tools/fonts/src/WantedSansVariable.ttf')).href}')}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;background:#0b0b0c;color:#ededee;font-family:"Wanted Sans Variable","Pretendard Variable",sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}
.shade{position:absolute;inset:0;background:linear-gradient(90deg,#0b0b0cf5 0%,#0b0b0cd9 34%,#0b0b0c66 62%,#0b0b0c10 100%)}
.phone{position:absolute;right:120px;top:50%;transform:translateY(-50%);height:540px;aspect-ratio:1080/2400;border-radius:30px;padding:8px;background:#050505;box-shadow:0 0 0 1px #2a2a2e,0 40px 80px -30px #000}
.phone img{width:100%;height:100%;object-fit:cover;border-radius:23px;display:block}
.wm{position:absolute;left:64px;top:56px;height:20px;color:#ededee}
.tx{position:absolute;left:64px;bottom:64px;right:520px}
.k{font-size:22px;color:#a3a3a8;letter-spacing:-.01em}
h1{margin-top:14px;font-size:76px;line-height:1.04;font-weight:600;letter-spacing:-.03em;word-break:keep-all}
.one{margin-top:18px;font-size:26px;line-height:1.4;color:#a3a3a8;letter-spacing:-.012em;word-break:keep-all}
`;
const wm = `<svg class="wm" viewBox="-2 -2 698 104">${wordmarkPaths()}</svg>`;
function page({ bg, phone, k, title, one }) {
  const media = phone ? `<div class="bg" style="background:radial-gradient(70% 90% at 70% 50%,#16181a,#0b0b0c 70%)"></div><div class="phone"><img src="${f(bg)}"></div>` : `<div class="bg" style="background-image:url('${f(bg)}')"></div>`;
  return `<!doctype html><meta charset="utf-8"><style>${css}</style>${media}<div class="shade"></div>${wm}<div class="tx"><p class="k">${k}</p><h1>${title}</h1>${one ? `<p class="one">${one}</p>` : ''}</div>`;
}
function shoot(name, html) {
  const src = path.join(TMP, `${name}.html`), png = path.join(TMP, `${name}.png`), out = path.join(PUB, 'og', `${name}.jpg`);
  fs.writeFileSync(src, html);
  const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', '--virtual-time-budget=4000', '--window-size=1200,630', `--screenshot=${png}`, pathToFileURL(src).href], { stdio: 'ignore' });
  if (r.status !== 0 || !fs.existsSync(png)) throw new Error(`Chrome 스크린샷 실패: ${name}`);
  spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', png, '-q:v', '3', out]);
  console.log(`  og/${name}.jpg  ${Math.round(fs.statSync(out).size / 1024)} KB`);
}

const jobs = [];
for (const file of fs.readdirSync(path.join(ROOT, 'src/content/projects')).filter(n => n.endsWith('.md'))) {
  const p = front(path.join(ROOT, 'src/content/projects', file));
  jobs.push([p.slug, page({ bg: p.og || p.still, phone: p.phone && !p.og, k: `${CAT[p.slug] ?? ''} · ${p.status}`, title: p.title, one: p.sub || p.one })]);
}
jobs.push(['home', page({ bg: '/media/algae-style.jpg', k: 'TERDIEN — 개발 스튜디오', title: '기획부터 운영까지,<br>한 사람이 끝까지.', one: '' })]);
jobs.push(['how', page({ bg: '/media/civ-city.jpg', k: '일하는 방식', title: '한 사람이 맡아도,<br>일은 팀처럼.', one: '' })]);
for (const [name, html] of jobs) if (!only.length || only.includes(name)) shoot(name, html);
fs.rmSync(TMP, { recursive: true, force: true });
