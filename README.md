# terdien-web

TERDIEN(테르디안) 포트폴리오 사이트 — https://terdien.com

Astro로 정적 생성해 Cloudflare에 배포하는 사이트입니다. Three.js 장면과 영상은 클라이언트 모듈로만 싣고, 페이지는 정적 HTML로 빌드됩니다.

## 구성
- `src/pages`, `src/content/projects` — 페이지와 프로젝트 글(녹조누리, 트레이딩 데스크 등)
- `public/films`, `public/media` — 프로젝트 소개 영상·이미지
- `scripts/` — 브랜드·미디어·OG 이미지 빌드, 배포 전 사이트 점검

## 스택
- Astro 7.3.4, Three.js 0.186.1
- 배포: Cloudflare (`wrangler deploy`)

## 명령
```bash
npm install
npm run dev      # http://localhost:4330
npm run build
npm run check
```
