import { defineConfig } from 'astro/config';

// 정적 생성 — Cloudflare Pages 배포(대표님 승인 후). 장면은 클라이언트 모듈로만.
export default defineConfig({
  site: 'https://terdien.com',
  trailingSlash: 'never',
  build: { format: 'directory' },
  // 작업 목록은 홈에 있다(plan/screens.md §3)
  redirects: { '/work': '/#work' },
});
