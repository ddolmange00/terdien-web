// 프로젝트 = src/content/projects/*.md 파일 하나. 파일을 더하면 홈 목록과 /work/<slug> 가 자동으로 생긴다(명세 AC-7).
export interface Project {
  slug: string;
  title: string;
  oneLiner: string;
  category: 'trading' | 'ai-data' | 'app' | 'game' | 'tool';
  status: string;
  badges: string[];
  featured: boolean;
  order: number;
  year: number;
  accent: string;
  poster?: string;
  scene?: string | null;
  facts: string[];
  role: string;
  stack: string[];
  credits?: string[];   // 자산 출처 표기(라이선스가 요구하는 문구는 원문 그대로)
  link?: { href: string; label: string };   // 바깥 사이트(장면 대신 사이트로 보내는 프로젝트)
  games?: { name: string; sub?: string; href?: string; desc: string }[];   // 사이트 안 게임 소개
}

export const CATEGORIES: { id: Project['category'] | 'all'; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'trading', label: '트레이딩' },
  { id: 'ai-data', label: 'AI·데이터' },
  { id: 'app', label: '앱' },
  { id: 'game', label: '게임' },
  { id: 'tool', label: '도구' },
];

const files = import.meta.glob<{ frontmatter: Project }>('../content/projects/*.md', { eager: true });

export function allProjects(): Project[] {
  return Object.values(files)
    .map(f => f.frontmatter)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.order - b.order || b.year - a.year);
}

export function nextProject(slug: string): Project {
  const list = allProjects();
  const i = list.findIndex(p => p.slug === slug);
  return list[(i + 1) % list.length];
}

/** 프로젝트 페이지 끝 '다른 작업': 홈 작업 목록과 같은 순서에서 앞·뒤 작업과 몇 번째인지 */
export function neighbors(slug: string) {
  const list = allProjects();
  const i = list.findIndex(p => p.slug === slug), n = list.length;
  return { prev: list[(i - 1 + n) % n], next: list[(i + 1) % n], index: i + 1, total: n };
}
