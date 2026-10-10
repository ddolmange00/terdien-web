// 사이트맵 — 홈·일하는 방식·작업 페이지 전부(작업은 src/content/projects 를 따라 자동)
import type { APIRoute } from 'astro';
import { allProjects } from '../lib/projects';

export const GET: APIRoute = ({ site }) => {
  const base = (site ?? new URL('https://terdien.com')).href.replace(/\/$/, '');
  const paths = ['/', '/how', ...allProjects().map(p => `/work/${p.slug}`)];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(p => `  <url><loc>${base}${p === '/' ? '/' : p}</loc></url>`).join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
