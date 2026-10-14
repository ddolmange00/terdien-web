// 작업 = src/content/projects/*.md 파일 하나. 파일을 더하면 홈 진열·작업 목록과 /work/<slug> 가 자동으로 생긴다(명세 AC-7).
// 화면 규칙 = plan/screens.md v4.1 §5. 매체 경로는 public/ 기준(/media/...). AVIF·AV1 짝 파일이 있으면 Media 가 알아서 붙인다.

/** 진열·작업 행·사례 첫 화면에 거는 대표 매체 */
export type MediaSpec =
  | { t: 'img'; src: string; pos?: string }
  | { t: 'video'; src: string; poster: string; tall?: { src: string; poster: string } }
  | { t: 'phone'; src: string; poster?: string; ratio?: string; bg?: string };   // 휴대폰 틀 하나(src = 영상 또는 사진)

/** 사례 페이지 '주요 기능' 한 칸 — 실제 화면 사진(또는 짧은 반복 영상) + 번호 + 제목 + 두 줄 설명 + 정직 표기 */
export interface Feature {
  t: string;
  d: string;
  label: string;
  img?: string;
  video?: string;
  poster?: string;
  phone?: string | string[];   // 휴대폰 화면 한 장 또는 여러 장(나란히)
  pair?: { img: string; tag: string }[];
  ratio?: string;     // 사진 비율이 16:10이 아니면 '가로 / 세로'
  pos?: string;       // object-position
  wide?: boolean;     // 한 줄 전체(가로로 긴 실제 화면)
  scale?: boolean;    // 녹조 고정 눈금 범례
}

/** 사례 첫 화면 대표 영상. video = 완성 영상, plan = 아직 영상 전(스타일 프레임 → 실제 화면 구성안) */
export interface Film {
  video?: string;
  live?: string;      // 실시간 재생 장면(예: 'trading3d') — 있으면 영상 대신 페이지 안에서 그린다. video 는 대체(WebGL2 없음·컨텍스트 잃음)
  fallback?: 'still'; // 실시간을 못 그릴 때 영상 대신 포스터 정지 화면(대체 영상을 따로 굽지 않는 장면 — 대표님 2026-10-14)
  poster?: string;
  chip?: string;
  cap?: string;
  plan?: boolean;
  style?: string;
  real?: string;
  styleCap?: string;
  realCap?: string;
  beats: [string, string][];
}

export interface Project {
  slug: string;
  title: string;
  sub?: string;
  oneLiner: string;
  category: 'trading' | 'ai-data' | 'app' | 'game' | 'tool';
  status: string;
  featured: boolean;
  order: number;
  year: number;
  role: string;
  stack: string[];
  facts: [string, string][];
  media: MediaSpec;
  real: boolean;          // 대표 매체가 실제 화면인가(칩 점이 밝아진다)
  label: string;          // 정직 표기(틀 오른쪽 위 칩)
  short?: string;         // 진열 포스터용 짧은 표기(없으면 real 로 정함)
  film?: Film;
  over?: [string, string][];   // 개요: 문제 · 만든 것 · 지금
  lead?: string;               // 개요 첫 문단(2~3문장) — 무엇이고 누가 쓰나
  nums?: [string, string, string?][];   // 숫자로 보는 작업: [값, 설명, 기준·출처] — 저장소·기록에 적힌 값만
  caps?: { t: string; d: string }[];    // 핵심 기능(글) — 화면 사진이 없는 기능까지
  arch?: { layers: { k: string; items: [string, string?][] }[]; flow?: string };   // 구조: 위(화면) → 아래(데이터·외부) 층, 칸 = [이름, 한 줄]
  spec?: [string, string][];   // 만든 방법 표(역할·기간·기술 세부·사용자·배포 …)
  feat?: Feature[];
  credits?: string[];          // 자산 출처(라이선스가 요구하는 문구는 원문 그대로)
  link?: { href: string; label: string };
}

export const CAT_LABEL: Record<Project['category'], string> = {
  trading: '트레이딩',
  'ai-data': 'AI·데이터',
  app: '앱',
  game: '게임',
  tool: '도구',
};

const files = import.meta.glob<{ frontmatter: Project }>('../content/projects/*.md', { eager: true });

/** 진열·목록 순서: 대표작 → order → 연도 내림차순(WRK-SORT-001) */
export function allProjects(): Project[] {
  return Object.values(files)
    .map(f => f.frontmatter)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.order - b.order || b.year - a.year);
}

export const featured = () => allProjects().filter(p => p.featured);
export const others = () => allProjects().filter(p => !p.featured);

/** 사례 페이지 끝 '다음 작업'과 몇 번째인지 */
export function position(slug: string) {
  const list = allProjects();
  const i = list.findIndex(p => p.slug === slug), n = list.length;
  return { next: list[(i + 1) % n], index: i + 1, total: n };
}

/** 진열 포스터의 짧은 표기 */
export function shortLabel(p: Project): string {
  if (p.short) return p.short;
  if (p.real) return '실제 화면';
  return p.film?.plan || p.film?.video ? '연출 → 실제 화면' : '연출';
}

/** 정지 사진 하나(목록 미리보기·OG·다음 작업) */
export function still(p: Project): string {
  const m = p.media;
  if (m.t === 'img') return m.src;
  if (m.t === 'video') return m.poster;
  return m.poster || m.src;
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
