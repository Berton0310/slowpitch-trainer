// 半馬分頁的日期計算：今天是第幾週、該跑什麼、做完的勾。
import { useState } from 'react';
import type { RunSession } from '../data/types';
import { runPlan } from './content';

export const WEEKDAY = ['一', '二', '三', '四', '五', '六', '日'];

/** 本地時間的 YYYY-MM-DD */
export function dateKey(date: Date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** YYYY-MM-DD → 那天的本地午夜 */
export function parseKey(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, n: number) {
  const date = parseKey(key);
  date.setDate(date.getDate() + n);
  return dateKey(date);
}

/** b 比 a 晚幾天（用日曆日算，不受夏令時間影響） */
export function daysBetween(a: string, b: string) {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** 0＝週一 … 6＝週日 */
export function weekdayIndex(key: string) {
  return (parseKey(key).getDay() + 6) % 7;
}

/** 「2 月 27 日・週六」 */
export function longDate(key: string) {
  const date = parseKey(key);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日・週${WEEKDAY[weekdayIndex(key)]}`;
}

/** 「2/27」 */
export function shortDate(key: string) {
  const date = parseKey(key);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

const totalDays = runPlan.weeks.length * 7;

/** 那天在第幾週（0 起算）；課表開始前算第 0 週，最後一週之後回傳 null */
export function weekIndexOf(key: string) {
  const n = daysBetween(runPlan.planStart, key);
  if (n < 0) return 0;
  if (n >= totalDays) return null;
  return Math.floor(n / 7);
}

/** 那天該做的課 */
export function sessionOn(key: string): RunSession {
  const n = daysBetween(runPlan.planStart, key);
  if (n >= totalDays) return runPlan.sessions[runPlan.afterRace];
  if (n < 0) return runPlan.sessions.rest;
  const id = runPlan.weeks[Math.floor(n / 7)].days[n % 7];
  return runPlan.sessions[id] ?? runPlan.sessions.rest;
}

export type RaceStage = 'before' | 'race' | 'after';

export function raceStage(key: string): RaceStage {
  const n = daysBetween(runPlan.race.date, key);
  return n < 0 ? 'before' : n === 0 ? 'race' : 'after';
}

/** 半馬分頁還要不要出現在分頁列 */
export function runTabVisible(key: string) {
  return daysBetween(runPlan.hideFrom, key) < 0;
}

/** 可以打勾的課（休息、恢復不用打勾） */
export function checkable(session: RunSession) {
  return session.kind !== 'rest' && session.kind !== 'recover';
}

const DONE_KEY = 'slowpitch.run.done';

function readDone(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(DONE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

/** 做完的日子，只存在這支手機 */
export function useDoneDays() {
  const [done, setDone] = useState<string[]>(readDone);

  const toggle = (key: string, value: boolean) => {
    const next = value ? [...new Set([...done, key])].sort() : done.filter((d) => d !== key);
    setDone(next);
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(next));
    } catch {
      // 存不進去就只在這次有效
    }
  };

  return [new Set(done), toggle] as const;
}
