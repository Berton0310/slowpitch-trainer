// 所有 src/data/*.json 都從這裡進來，並套上 types.ts 的型別。
import categoriesJson from '../data/categories.json';
import exercisesJson from '../data/exercises.json';
import scheduleJson from '../data/schedule.json';
import glossaryJson from '../data/glossary.json';
import siteJson from '../data/site.json';
import warmupJson from '../data/warmup.json';
import type { Category, Exercise, GlossaryEntry, ScheduleDay, Site, WarmupItem } from '../data/types';

export const categories = categoriesJson as Category[];
export const exercises = exercisesJson as Exercise[];
export const schedule = scheduleJson as ScheduleDay[];
export const site = siteJson as Site;
export const warmup = warmupJson as WarmupItem[];
export const glossary = glossaryJson as GlossaryEntry[];

export const exercisesById = new Map(exercises.map((e) => [e.id, e]));

/** 已移除動作的名稱對照表（供歷史紀錄 fallback，避免白屏或只顯示英文 ID） */
export const DEPRECATED_EXERCISE_NAMES: Record<string, string> = {
  'lateral-bound': '側向單腳跳（已移除）',
};

export function findExercise(id: string | undefined): Exercise | undefined {
  return id ? exercisesById.get(id) : undefined;
}

/** 依優先順序取得動作顯示名稱：現行動作庫 → 歷史快照 → 已移除名稱表 → 原始 id */
export function exerciseDisplayName(id: string, snapshotName?: string): string {
  const current = exercisesById.get(id);
  if (current) return current.name;
  if (snapshotName) return snapshotName;
  if (DEPRECATED_EXERCISE_NAMES[id]) return DEPRECATED_EXERCISE_NAMES[id];
  return id;
}

export function youtubeSearchUrl(exercise: Exercise): string {
  const query = exercise.video || `${exercise.name} 教學`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

/** public/motion/<id>/<file>，相對於部署路徑。 */
export function motionUrl(id: string, file: string): string {
  return `${import.meta.env.BASE_URL}motion/${id}/${file}`;
}
