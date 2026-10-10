# 입체 금속 로고 렌더 (홈 히어로)

- 원본 도형: `public/brand/terdien-wordmark.svg`(`npm run brand`). 로고 모양을 바꾸면 brand → 렌더 → 인코드 순서로 다시.
- 렌더: `blender -b --factory-startup -P tools/brand-render/render.py -- --frames 0-179 --samples 64` (RTX 5070 Ti 기준 프레임당 약 7초, 전체 20분 남짓. 메모리가 빠듯하면 `--frames 98-179`처럼 나눠서)
- 검수 스틸: `-- --still 0,60,90 --samples 48` · 반사 위치 진단: `--debug-card`(판 높이를 0.05 간격 색 띠로)
- 인코드: `node tools/brand-render/encode.mjs` → `public/brand/hero-metal.{webm,mp4,jpg}` (1920폭, 검정 바탕 — 사이트가 `mix-blend-mode: screen`으로 겹친다)
- 사이트: `src/pages/index.astro`(.metal), `src/lib/hero.ts`(재생·대체). 부모에 transform 을 걸면 screen 합성이 배경까지 안 닿으니 기울기는 자식에.
- 이음매: 179→0 프레임 차이 PSNR 39.3dB, 평소 한 프레임 차이 ≈40dB(눈에 안 보임).
- 크롬 요령: 거칠기 0.035 이하(더 거칠면 판 반사가 번져 지평선이 사라짐), 카메라 뒤 그라데이션 판의 지평선을 글자 가운데에(판 Generated Y ≈0.243).
