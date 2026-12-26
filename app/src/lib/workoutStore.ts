// Platework v2 WorkoutStore：單一 localStorage key，封裝訓練草稿、完訓紀錄、加重建議與 JSON 備份。
import { useSyncExternalStore } from 'react';
import type { Exercise, ScheduleDay, TrackingType } from '../data/types';
import { parseDose, parseRest, restInNote } from './format';

export const STORAGE_KEY = 'platework.v2';
export const SCHEMA_VERSION = 1;
export const DEFAULT_INCREMENT_KG = 2.5;
export const DEFAULT_SETS = 3;
export const DEFAULT_REST_SEC = 90;
export const DEFAULT_TIME_SEC = 45;

export interface WorkoutSet {
  id: string;
  exerciseId: string;
  updatedAt: string;
  source: 'platework';
  weight?: number;
  reps?: number;
  seconds?: number;
  leftReps?: number;
  rightReps?: number;
  completed: boolean;
  completedAt?: string;
}

export interface SessionExercise {
  id: string;
  exerciseId: string;
  /** 完訓當時的動作中文名稱快照（選填，向下相容舊資料） */
  name?: string;
  /** 若由「⇄ 換動作」替換而來，記錄原動作與原備註供復原 */
  replacedFromId?: string;
  replacedFromName?: string;
  replacedFromNote?: string;
  trackingType: TrackingType;
  order: string;
  note: string;
  targetSets: number;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  restSec: number;
  skipped: boolean;
  sets: WorkoutSet[];
}

export interface WorkoutSession {
  id: string;
  source: 'platework';
  dayId: string;
  dayName: string;
  startedAt: string;
  completedAt: string;
  updatedAt: string;
  exercises: SessionExercise[];
}

export interface WorkoutDraft {
  id: string;
  source: 'platework';
  dayId: string;
  dayName: string;
  startedAt: string;
  updatedAt: string;
  restEndsAt: number | null;
  restLabel?: string;
  activeIndex: number;
  exercises: SessionExercise[];
}

export interface WeightOverride {
  weight: number;
  updatedAt: string;
  note?: string;
}

export interface StoreSettings {
  iosInstallDismissed?: boolean;
}

export interface WorkoutStoreState {
  schemaVersion: number;
  sessions: WorkoutSession[];
  draft: WorkoutDraft | null;
  overrides: Record<string, WeightOverride>;
  settings: StoreSettings;
}

export interface LastPerformance {
  sessionId: string;
  dayId: string;
  dayName: string;
  completedAt: string;
  trackingType: TrackingType;
  sets: WorkoutSet[];
}

export interface ProgressionSuggestion {
  exerciseId: string;
  trackingType: TrackingType;
  action: 'increase' | 'hold' | 'override';
  suggestedWeight: number;
  lastWeight: number | null;
  increment: number;
  targetRepsMax: number | null;
  usedFallbackBaseline: boolean;
  isOverride: boolean;
  reason: string;
}

export interface ParsedPrescription {
  sets: number;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  restSec: number;
}

export function generateId(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  // fallback UUID v4
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

export function emptyState(): WorkoutStoreState {
  return {
    schemaVersion: SCHEMA_VERSION,
    sessions: [],
    draft: null,
    overrides: {},
    settings: {},
  };
}

/** 解析組數、次數範圍與休息秒數（使用 format.ts，解析不到給合理預設） */
export function parsePrescription(note: string, exercise?: Exercise): ParsedPrescription {
  const dose = parseDose(note) ?? (exercise ? parseDose(exercise.rx.setsReps) : null);

  let sets = DEFAULT_SETS;
  let targetRepsMin: number | null = null;
  let targetRepsMax: number | null = null;

  if (dose) {
    const setNums = dose.sets.split('–').map((n) => parseInt(n, 10)).filter(Number.isFinite);
    if (setNums.length > 0 && setNums[0] > 0) sets = setNums[0];

    if (dose.amountUnit === '下') {
      const repNums = dose.amount.split('–').map((n) => parseInt(n, 10)).filter(Number.isFinite);
      if (repNums.length === 1) {
        targetRepsMin = repNums[0];
        targetRepsMax = repNums[0];
      } else if (repNums.length >= 2) {
        targetRepsMin = repNums[0];
        targetRepsMax = repNums[repNums.length - 1];
      }
    }
  }

  let restSec = DEFAULT_REST_SEC;
  const noteRestText = restInNote(note);
  const rawRest = noteRestText ?? (exercise ? (() => {
    const p = parseRest(exercise.rx.rest);
    return p?.unit ? `${p.value} ${p.unit}` : null;
  })() : null);

  if (rawRest) {
    const m = rawRest.match(/(\d+)(?:–(\d+))?\s*(秒|分鐘)/);
    if (m) {
      const num = parseInt(m[2] ?? m[1], 10);
      if (Number.isFinite(num) && num > 0) {
        restSec = m[3] === '分鐘' ? num * 60 : num;
      }
    }
  }

  return { sets, targetRepsMin, targetRepsMax, restSec };
}

export function getIncrementForExercise(_exercise?: Exercise): number {
  // 啞鈴/槓鈴/繩索/機械統一預設最小單位 2.5kg，使用者可在 UI 手動覆寫
  return DEFAULT_INCREMENT_KG;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return (globalThis as { localStorage: Storage }).localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const VALID_TRACKING: Set<string> = new Set(['weight_reps', 'reps', 'time', 'per_side']);

function validateSet(s: unknown, idx: number, context: string): void {
  if (!isPlainObject(s)) throw new Error(`${context} 第 ${idx + 1} 組資料格式錯誤（非物件）`);
  if (typeof s.id !== 'string' || !s.id) throw new Error(`${context} 第 ${idx + 1} 組缺少 id`);
  if (typeof s.exerciseId !== 'string' || !s.exerciseId) throw new Error(`${context} 第 ${idx + 1} 組缺少 exerciseId`);
  if (typeof s.updatedAt !== 'string' || !s.updatedAt) throw new Error(`${context} 第 ${idx + 1} 組缺少 updatedAt`);
  if (s.source !== 'platework') throw new Error(`${context} 第 ${idx + 1} 組 source 必須為 platework`);
  if (typeof s.completed !== 'boolean') throw new Error(`${context} 第 ${idx + 1} 組 completed 必須為布林值`);
  for (const field of ['weight', 'reps', 'seconds', 'leftReps', 'rightReps'] as const) {
    if (s[field] !== undefined && (typeof s[field] !== 'number' || !Number.isFinite(s[field]))) {
      throw new Error(`${context} 第 ${idx + 1} 組 ${field} 必須為數字`);
    }
  }
}

function validateSessionExercise(ex: unknown, idx: number, context: string): void {
  if (!isPlainObject(ex)) throw new Error(`${context} 第 ${idx + 1} 個動作格式錯誤`);
  if (typeof ex.exerciseId !== 'string' || !ex.exerciseId) throw new Error(`${context} 第 ${idx + 1} 個動作缺少 exerciseId`);
  if (typeof ex.trackingType !== 'string' || !VALID_TRACKING.has(ex.trackingType)) {
    throw new Error(`${context} 第 ${idx + 1} 個動作 trackingType 無效`);
  }
  if (!Array.isArray(ex.sets)) throw new Error(`${context} 第 ${idx + 1} 個動作缺少 sets 陣列`);
  ex.sets.forEach((s, si) => validateSet(s, si, `${context} ${ex.exerciseId}`));
}

function validateSession(sess: unknown, idx: number): void {
  if (!isPlainObject(sess)) throw new Error(`第 ${idx + 1} 筆訓練紀錄格式錯誤`);
  if (typeof sess.id !== 'string' || !sess.id) throw new Error(`第 ${idx + 1} 筆訓練紀錄缺少 id`);
  if (sess.source !== 'platework') throw new Error(`第 ${idx + 1} 筆訓練紀錄 source 必須為 platework`);
  if (typeof sess.dayId !== 'string' || !sess.dayId) throw new Error(`第 ${idx + 1} 筆訓練紀錄缺少 dayId`);
  if (typeof sess.updatedAt !== 'string' || !sess.updatedAt) throw new Error(`第 ${idx + 1} 筆訓練紀錄缺少 updatedAt`);
  if (typeof sess.completedAt !== 'string' || !sess.completedAt) throw new Error(`第 ${idx + 1} 筆訓練紀錄缺少 completedAt`);
  if (!Array.isArray(sess.exercises)) throw new Error(`第 ${idx + 1} 筆訓練紀錄缺少 exercises 陣列`);
  sess.exercises.forEach((ex, ei) => validateSessionExercise(ex, ei, `紀錄 ${idx + 1}`));
}

export function validateStoreState(raw: unknown): WorkoutStoreState {
  if (!isPlainObject(raw)) {
    throw new Error('匯入失敗：根物件格式不正確');
  }
  if (raw.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`匯入失敗：不支援的 schemaVersion（預期 ${SCHEMA_VERSION}，收到 ${String(raw.schemaVersion)}）`);
  }
  if (!Array.isArray(raw.sessions)) {
    throw new Error('匯入失敗：缺少 sessions 陣列');
  }
  raw.sessions.forEach((s, i) => validateSession(s, i));

  if (raw.draft !== null && raw.draft !== undefined) {
    if (!isPlainObject(raw.draft)) throw new Error('匯入失敗：draft 格式錯誤');
    if (typeof raw.draft.id !== 'string' || typeof raw.draft.dayId !== 'string') {
      throw new Error('匯入失敗：draft 缺少必要欄位');
    }
    if (!Array.isArray(raw.draft.exercises)) {
      throw new Error('匯入失敗：draft.exercises 必須為陣列');
    }
    raw.draft.exercises.forEach((ex, ei) => validateSessionExercise(ex, ei, '草稿'));
  }

  const overrides: Record<string, WeightOverride> = {};
  if (raw.overrides !== undefined) {
    if (!isPlainObject(raw.overrides)) throw new Error('匯入失敗：overrides 必須為物件');
    for (const [key, val] of Object.entries(raw.overrides)) {
      if (!isPlainObject(val) || typeof val.weight !== 'number' || !Number.isFinite(val.weight)) {
        throw new Error(`匯入失敗：overrides.${key} 格式錯誤`);
      }
      overrides[key] = {
        weight: val.weight,
        updatedAt: typeof val.updatedAt === 'string' ? val.updatedAt : nowIso(),
        note: typeof val.note === 'string' ? val.note : undefined,
      };
    }
  }

  const settings: StoreSettings = {};
  if (isPlainObject(raw.settings)) {
    if (typeof raw.settings.iosInstallDismissed === 'boolean') {
      settings.iosInstallDismissed = raw.settings.iosInstallDismissed;
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    sessions: raw.sessions as WorkoutSession[],
    draft: (raw.draft as WorkoutDraft | null | undefined) ?? null,
    overrides,
    settings,
  };
}

let memoryState: WorkoutStoreState | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const fn of listeners) fn();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function load(): WorkoutStoreState {
  if (memoryState) return memoryState;
  const storage = getStorage();
  if (!storage) {
    memoryState = emptyState();
    return memoryState;
  }
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) {
    memoryState = emptyState();
    return memoryState;
  }
  try {
    const parsed = JSON.parse(raw);
    memoryState = validateStoreState(parsed);
    return memoryState;
  } catch {
    // 資料損壞時不要讓整站掛掉，改回空狀態（原資料不覆寫，除非使用者儲存）
    memoryState = emptyState();
    return memoryState;
  }
}

export function reloadFromStorage(): WorkoutStoreState {
  memoryState = null;
  const next = load();
  notify();
  return next;
}

export function save(next: WorkoutStoreState): WorkoutStoreState {
  memoryState = next;
  const storage = getStorage();
  if (storage) {
    storage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  notify();
  return next;
}

export function getSnapshot(): WorkoutStoreState {
  return load();
}

export function useWorkoutStore(): WorkoutStoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function createEmptySet(
  exerciseId: string,
  trackingType: TrackingType,
  prefill?: Partial<Pick<WorkoutSet, 'weight' | 'reps' | 'seconds' | 'leftReps' | 'rightReps'>>
): WorkoutSet {
  const base: WorkoutSet = {
    id: generateId(),
    exerciseId,
    updatedAt: nowIso(),
    source: 'platework',
    completed: false,
  };
  if (trackingType === 'weight_reps') {
    base.weight = prefill?.weight;
    base.reps = prefill?.reps;
  } else if (trackingType === 'reps') {
    base.reps = prefill?.reps;
  } else if (trackingType === 'time') {
    base.seconds = prefill?.seconds ?? DEFAULT_TIME_SEC;
  } else if (trackingType === 'per_side') {
    base.weight = prefill?.weight;
    base.leftReps = prefill?.leftReps;
    base.rightReps = prefill?.rightReps;
  }
  return base;
}

export function getHistory(exerciseId: string, state: WorkoutStoreState = load()): LastPerformance[] {
  const results: LastPerformance[] = [];
  const sorted = [...state.sessions].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
  for (const session of sorted) {
    const ex = session.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex || ex.skipped) continue;
    const completedSets = ex.sets.filter((s) => s.completed);
    if (completedSets.length === 0) continue;
    results.push({
      sessionId: session.id,
      dayId: session.dayId,
      dayName: session.dayName,
      completedAt: session.completedAt,
      trackingType: ex.trackingType,
      sets: completedSets,
    });
  }
  return results;
}

export function getLastPerformance(exerciseId: string, state: WorkoutStoreState = load()): LastPerformance | null {
  return getHistory(exerciseId, state)[0] ?? null;
}

export function formatSetSummary(set: WorkoutSet, trackingType: TrackingType): string {
  switch (trackingType) {
    case 'weight_reps': {
      const w = set.weight !== undefined ? `${set.weight} kg` : '— kg';
      const r = set.reps !== undefined ? `${set.reps} 下` : '— 下';
      return `${w} × ${r}`;
    }
    case 'reps':
      return `${set.reps ?? '—'} 下`;
    case 'time':
      return `${set.seconds ?? '—'} 秒`;
    case 'per_side': {
      const w = set.weight !== undefined && set.weight > 0 ? `${set.weight} kg · ` : '';
      return `${w}左 ${set.leftReps ?? '—'} / 右 ${set.rightReps ?? '—'} 下`;
    }
  }
}

export function suggestion(
  exerciseId: string,
  options?: { targetRepsMax?: number | null; exercise?: Exercise; state?: WorkoutStoreState }
): ProgressionSuggestion | null {
  const state = options?.state ?? load();
  const exercise = options?.exercise;
  const last = getLastPerformance(exerciseId, state);
  const trackingType: TrackingType = last?.trackingType ?? exercise?.trackingType ?? 'weight_reps';

  if (trackingType !== 'weight_reps' && trackingType !== 'per_side') {
    return null;
  }

  const increment = getIncrementForExercise(exercise);
  const override = state.overrides[exerciseId];

  const weights = last
    ? last.sets.map((s) => s.weight).filter((w): w is number => typeof w === 'number' && Number.isFinite(w))
    : [];
  const lastWeight = weights.length > 0 ? Math.max(...weights) : null;

  if (override) {
    return {
      exerciseId,
      trackingType,
      action: 'override',
      suggestedWeight: override.weight,
      lastWeight,
      increment,
      targetRepsMax: options?.targetRepsMax ?? null,
      usedFallbackBaseline: false,
      isOverride: true,
      reason:
        lastWeight !== null
          ? `已手動覆寫建議重量為 ${override.weight} kg（上次 ${lastWeight} kg）`
          : `已手動設定建議重量為 ${override.weight} kg`,
    };
  }

  if (!last || lastWeight === null) {
    return null;
  }

  let targetRepsMax = options?.targetRepsMax ?? null;
  let usedFallbackBaseline = false;

  if (targetRepsMax === null && exercise) {
    targetRepsMax = parsePrescription(exercise.rx.setsReps, exercise).targetRepsMax;
  }

  const setReps = last.sets.map((s) => {
    if (trackingType === 'per_side') {
      const l = s.leftReps ?? 0;
      const r = s.rightReps ?? 0;
      return Math.min(l, r);
    }
    return s.reps ?? 0;
  });

  if (targetRepsMax === null) {
    const valid = setReps.filter((r) => r > 0);
    if (valid.length === 0) return null;
    targetRepsMax = Math.min(...valid);
    usedFallbackBaseline = true;
  }

  const allHitMax = last.sets.every((s) => {
    if (trackingType === 'per_side') {
      return (s.leftReps ?? 0) >= targetRepsMax! && (s.rightReps ?? 0) >= targetRepsMax!;
    }
    return (s.reps ?? 0) >= targetRepsMax!;
  });

  const summary = last.sets
    .map((s) =>
      trackingType === 'per_side'
        ? `${s.leftReps ?? 0}/${s.rightReps ?? 0}`
        : `${s.reps ?? 0}`
    )
    .join('・');

  if (allHitMax) {
    const nextWeight = Math.round((lastWeight + increment) * 100) / 100;
    const baseNote = usedFallbackBaseline
      ? `課表未標次數上限，以上次最低 ${targetRepsMax} 下為基準`
      : `皆達課表上限 ${targetRepsMax} 下`;
    return {
      exerciseId,
      trackingType,
      action: 'increase',
      suggestedWeight: nextWeight,
      lastWeight,
      increment,
      targetRepsMax,
      usedFallbackBaseline,
      isOverride: false,
      reason: `上次 ${last.sets.length} 組（${summary}）${baseNote}，建議加 ${increment} kg → ${nextWeight} kg`,
    };
  }

  return {
    exerciseId,
    trackingType,
    action: 'hold',
    suggestedWeight: lastWeight,
    lastWeight,
    increment,
    targetRepsMax,
    usedFallbackBaseline,
    isOverride: false,
    reason: `上次 ${last.sets.length} 組（${summary}）未全數達標 ${targetRepsMax} 下，建議維持 ${lastWeight} kg 繼續拚次數`,
  };
}

export function startDraft(day: ScheduleDay, exercisesById: Map<string, Exercise>): WorkoutDraft {
  const state = load();
  const startedAt = nowIso();
  const dayName = day.badge.split('｜')[1] ?? day.shortName;

  const draftExercises: SessionExercise[] = day.items
    .map((item) => {
      const ex = exercisesById.get(item.exId);
      if (!ex) return null;
      const rx = parsePrescription(item.note, ex);
      const last = getLastPerformance(ex.id, state);
      const sug = suggestion(ex.id, { targetRepsMax: rx.targetRepsMax, exercise: ex, state });

      const sets: WorkoutSet[] = [];
      for (let i = 0; i < rx.sets; i++) {
        const lastSet = last?.sets[i] ?? last?.sets[last.sets.length - 1];
        const prefillWeight = sug?.suggestedWeight ?? lastSet?.weight;
        const prefill: Partial<Pick<WorkoutSet, 'weight' | 'reps' | 'seconds' | 'leftReps' | 'rightReps'>> = {};

        if (ex.trackingType === 'weight_reps') {
          prefill.weight = prefillWeight;
          prefill.reps = lastSet?.reps ?? rx.targetRepsMin ?? undefined;
        } else if (ex.trackingType === 'reps') {
          prefill.reps = lastSet?.reps ?? rx.targetRepsMin ?? undefined;
        } else if (ex.trackingType === 'time') {
          prefill.seconds = lastSet?.seconds ?? DEFAULT_TIME_SEC;
        } else if (ex.trackingType === 'per_side') {
          prefill.weight = prefillWeight;
          prefill.leftReps = lastSet?.leftReps ?? rx.targetRepsMin ?? undefined;
          prefill.rightReps = lastSet?.rightReps ?? rx.targetRepsMin ?? undefined;
        }

        sets.push(createEmptySet(ex.id, ex.trackingType, prefill));
      }

      return {
        id: generateId(),
        exerciseId: ex.id,
        name: ex.name,
        trackingType: ex.trackingType,
        order: item.order,
        note: item.note,
        targetSets: rx.sets,
        targetRepsMin: rx.targetRepsMin,
        targetRepsMax: rx.targetRepsMax,
        restSec: rx.restSec,
        skipped: false,
        sets,
      } as SessionExercise;
    })
    .filter((x): x is SessionExercise => x !== null);

  const draft: WorkoutDraft = {
    id: generateId(),
    source: 'platework',
    dayId: day.id,
    dayName,
    startedAt,
    updatedAt: startedAt,
    restEndsAt: null,
    activeIndex: 0,
    exercises: draftExercises,
  };

  save({ ...state, draft });
  return draft;
}

export function updateDraft(updater: (draft: WorkoutDraft) => WorkoutDraft): WorkoutDraft | null {
  const state = load();
  if (!state.draft) return null;
  const nextDraft: WorkoutDraft = {
    ...updater(state.draft),
    updatedAt: nowIso(),
  };
  save({ ...state, draft: nextDraft });
  return nextDraft;
}

export function setDraftRest(endsAt: number | null, label?: string): WorkoutDraft | null {
  return updateDraft((d) => ({
    ...d,
    restEndsAt: endsAt,
    restLabel: endsAt ? label : undefined,
  }));
}

export function discardDraft(): void {
  const state = load();
  save({ ...state, draft: null });
}

export function completeSession(): WorkoutSession {
  const state = load();
  if (!state.draft) {
    throw new Error('目前沒有進行中的訓練草稿');
  }
  const now = nowIso();
  const session: WorkoutSession = {
    id: state.draft.id,
    source: 'platework',
    dayId: state.draft.dayId,
    dayName: state.draft.dayName,
    startedAt: state.draft.startedAt,
    completedAt: now,
    updatedAt: now,
    exercises: state.draft.exercises.map((ex) => ({
      ...ex,
      sets: ex.sets.map((s) => ({ ...s, updatedAt: now })),
    })),
  };

  save({
    ...state,
    sessions: [session, ...state.sessions],
    draft: null,
  });
  return session;
}

export function deleteSession(sessionId: string): void {
  const state = load();
  save({
    ...state,
    sessions: state.sessions.filter((s) => s.id !== sessionId),
  });
}

export function setOverride(exerciseId: string, weight: number, note?: string): void {
  if (!Number.isFinite(weight) || weight < 0) {
    throw new Error('重量必須為大於或等於 0 的數字');
  }
  const state = load();
  save({
    ...state,
    overrides: {
      ...state.overrides,
      [exerciseId]: {
        weight: Math.round(weight * 100) / 100,
        updatedAt: nowIso(),
        note,
      },
    },
  });
}

export function clearOverride(exerciseId: string): void {
  const state = load();
  const next = { ...state.overrides };
  delete next[exerciseId];
  save({ ...state, overrides: next });
}

export function setIosInstallDismissed(dismissed: boolean): void {
  const state = load();
  save({
    ...state,
    settings: { ...state.settings, iosInstallDismissed: dismissed },
  });
}

export function exportJSON(state: WorkoutStoreState = load()): string {
  return JSON.stringify(state, null, 2);
}

export function importJSON(raw: string, mode: 'replace' | 'merge' = 'replace'): WorkoutStoreState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`匯入失敗：不是有效的 JSON（${err instanceof Error ? err.message : '語法錯誤'}）`);
  }
  const incoming = validateStoreState(parsed);
  if (mode === 'replace') {
    return save(incoming);
  }

  const current = load();
  const byId = new Map<string, WorkoutSession>();
  for (const s of current.sessions) byId.set(s.id, s);
  for (const s of incoming.sessions) {
    const existing = byId.get(s.id);
    if (!existing || new Date(s.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
      byId.set(s.id, s);
    }
  }
  const mergedSessions = Array.from(byId.values()).sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );

  return save({
    schemaVersion: SCHEMA_VERSION,
    sessions: mergedSessions,
    draft: incoming.draft ?? current.draft,
    overrides: { ...current.overrides, ...incoming.overrides },
    settings: { ...current.settings, ...incoming.settings },
  });
}

/** 用於測試或重置記憶體快取（主要給 node 測試腳本用） */
export function _resetMemoryCacheForTest(): void {
  memoryState = null;
}

/** 取得 ISO 週一 00:00 的本地 Date */
export function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay() || 7; // 1=Mon ... 7=Sun
  d.setDate(d.getDate() - (day - 1));
  return d;
}

export interface WeeklyProgress {
  count: number;
  targetMin: number;
  targetMax: number;
  /** Mon(0) .. Sun(6) */
  days: { label: string; dateKey: string; trained: boolean; isToday: boolean; isFuture: boolean }[];
}

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 本週完成度（不做 streak；腳踝微課表也算 1 次，休息日中性呈現） */
export function getWeeklyProgress(
  state: WorkoutStoreState = load(),
  now: Date = new Date(),
): WeeklyProgress {
  const weekStart = getWeekStart(now);
  const todayKey = toDateKey(now);
  const trainedDates = new Set<string>();
  let weekCount = 0;

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  for (const s of state.sessions) {
    const dt = new Date(s.completedAt);
    if (Number.isNaN(dt.getTime())) continue;
    trainedDates.add(toDateKey(dt));
    if (dt >= weekStart && dt < weekEnd) {
      weekCount += 1;
    }
  }

  const days = WEEK_LABELS.map((label, idx) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + idx);
    const key = toDateKey(d);
    return {
      label,
      dateKey: key,
      trained: trainedDates.has(key),
      isToday: key === todayKey,
      isFuture: key > todayKey,
    };
  });

  return { count: weekCount, targetMin: 3, targetMax: 4, days };
}

export interface ExercisePR {
  maxWeight: number;
  bestVolume: number;
  maxReps: number;
  maxSeconds: number;
}

/** 計算歷史最佳成績（PR），可排除指定 sessionId（完訓頁比對時使用） */
export function getExercisePR(
  exerciseId: string,
  state: WorkoutStoreState = load(),
  excludeSessionId?: string,
): ExercisePR | null {
  let found = false;
  let maxWeight = 0;
  let bestVolume = 0;
  let maxReps = 0;
  let maxSeconds = 0;

  for (const s of state.sessions) {
    if (excludeSessionId && s.id === excludeSessionId) continue;
    const ex = s.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex || ex.skipped) continue;
    for (const st of ex.sets) {
      if (!st.completed) continue;
      if (st.weight !== undefined && st.weight > 0) {
        found = true;
        if (st.weight > maxWeight) maxWeight = st.weight;
        const r =
          ex.trackingType === 'per_side'
            ? (st.leftReps ?? 0) + (st.rightReps ?? 0)
            : (st.reps ?? 0);
        const vol = st.weight * r;
        if (vol > bestVolume) bestVolume = vol;
      } else if (ex.trackingType === 'reps' && st.reps !== undefined && st.reps > 0) {
        found = true;
        if (st.reps > maxReps) maxReps = st.reps;
      } else if (ex.trackingType === 'time' && st.seconds !== undefined && st.seconds > 0) {
        found = true;
        if (st.seconds > maxSeconds) maxSeconds = st.seconds;
      }
    }
  }

  return found ? { maxWeight, bestVolume, maxReps, maxSeconds } : null;
}

/** 判斷單組是否打破歷史 PR（需已有至少一筆有效歷史基準才標 PR，避免第一場全標假 PR） */
export function isSetPR(
  set: WorkoutSet,
  trackingType: TrackingType,
  prev: ExercisePR | null,
): boolean {
  if (!set.completed || !prev) return false;
  if (trackingType === 'weight_reps' || trackingType === 'per_side') {
    const w = set.weight ?? 0;
    const r =
      trackingType === 'per_side'
        ? (set.leftReps ?? 0) + (set.rightReps ?? 0)
        : (set.reps ?? 0);
    const vol = w * r;
    return (prev.maxWeight > 0 && w > prev.maxWeight) || (prev.bestVolume > 0 && vol > prev.bestVolume);
  }
  if (trackingType === 'reps') {
    return prev.maxReps > 0 && (set.reps ?? 0) > prev.maxReps;
  }
  if (trackingType === 'time') {
    return prev.maxSeconds > 0 && (set.seconds ?? 0) > prev.maxSeconds;
  }
  return false;
}

export interface ExerciseTrendPoint {
  date: string;
  label: string;
  value: number;
  unit: string;
}

/** 取得某動作的歷史趨勢點（最重重量或最大次數/秒數，由舊到新） */
export function getExerciseTrend(
  exerciseId: string,
  state: WorkoutStoreState = load(),
): ExerciseTrendPoint[] {
  const history = getHistory(exerciseId, state).reverse();
  const points: ExerciseTrendPoint[] = [];
  for (const h of history) {
    const d = new Date(h.completedAt);
    const label = `${d.getMonth() + 1}/${d.getDate()}`;
    let value = 0;
    let unit = 'kg';
    if (h.trackingType === 'weight_reps' || h.trackingType === 'per_side') {
      const ws = h.sets.map((s) => s.weight ?? 0).filter((v) => v > 0);
      if (ws.length) {
        value = Math.max(...ws);
        unit = 'kg';
      } else {
        const rs = h.sets.map((s) => s.reps ?? s.leftReps ?? 0).filter((v) => v > 0);
        if (rs.length) {
          value = Math.max(...rs);
          unit = '下';
        }
      }
    } else if (h.trackingType === 'reps') {
      const rs = h.sets.map((s) => s.reps ?? 0).filter((v) => v > 0);
      if (rs.length) value = Math.max(...rs);
      unit = '下';
    } else if (h.trackingType === 'time') {
      const ts = h.sets.map((s) => s.seconds ?? 0).filter((v) => v > 0);
      if (ts.length) value = Math.max(...ts);
      unit = '秒';
    }
    if (value > 0) {
      points.push({ date: h.completedAt, label, value, unit });
    }
  }
  return points;
}

