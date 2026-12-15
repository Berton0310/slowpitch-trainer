// 所有 src/data/*.json 都從這裡進來，並套上 types.ts 的型別。
import categoriesJson from '../data/categories.json';
import exercisesJson from '../data/exercises.json';
import scheduleJson from '../data/schedule.json';
import glossaryJson from '../data/glossary.json';
import siteJson from '../data/site.json';
import warmupJson from '../data/warmup.json';
import runPlanJson from '../data/run-plan.json';
import type { Category, Exercise, GlossaryEntry, RunPlan, ScheduleDay, Site, WarmupItem } from '../data/types';

export const categories = categoriesJson as Category[];
export const exercises = exercisesJson as Exercise[];
export const schedule = scheduleJson as ScheduleDay[];
export const site = siteJson as Site;
export const warmup = warmupJson as WarmupItem[];
export const glossary = glossaryJson as GlossaryEntry[];
// JSON 推出來的型別太寬（kind 是 string），先轉 unknown 再套型別
export const runPlan = runPlanJson as unknown as RunPlan;

const byId = new Map(exercises.map((e) => [e.id, e]));

export function findExercise(id: string | undefined): Exercise | undefined {
  return id ? byId.get(id) : undefined;
}

export function youtubeSearchUrl(exercise: Exercise): string {
  const query = exercise.video || `${exercise.name} 教學`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

/** public/motion/<id>/<file>，相對於部署路徑。 */
export function motionUrl(id: string, file: string): string {
  return `${import.meta.env.BASE_URL}motion/${id}/${file}`;
}
