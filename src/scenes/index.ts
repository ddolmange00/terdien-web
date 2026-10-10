// 장면 등록표 — 장면 하나 = `<이름>.meta.ts`(장·비트 정의, 서버·클라이언트 공용) + `<이름>.ts`(렌더 모듈, 페이지에서 따로 불러옴).
// 파일을 더하면 등록된다(명세 AC-7). 렌더 모듈이 없으면 페이지는 포스터로 대체한다(AC-3).
import type { SceneModule } from '../lib/stage';

export interface Chapter { id: string; rail: string; copy: string; first: number }
export interface SceneMeta { chapters: Chapter[]; durations: number[]; notes?: string[]; summary?: { name?: string; text: string; features: string[] } }

const metas = import.meta.glob<{ default: SceneMeta }>('./*.meta.ts', { eager: true });
export const SCENE_META: Record<string, SceneMeta> = Object.fromEntries(
  Object.entries(metas).map(([path, m]) => [path.slice(2, -'.meta.ts'.length), m.default]),
);

// 렌더 모듈은 지연 로딩 — 장면마다 별도 청크(Three.js 는 3D 장면 페이지에서만 받는다)
const modules = import.meta.glob<SceneModule>(['./*.ts', '!./*.meta.ts', '!./index.ts', '!./_*.ts']);
export const SCENE_LOADERS: Record<string, () => Promise<SceneModule>> = Object.fromEntries(
  Object.entries(modules).map(([path, load]) => [path.slice(2, -'.ts'.length), load]),
);
