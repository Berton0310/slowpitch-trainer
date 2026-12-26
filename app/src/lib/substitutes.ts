import type { Exercise } from '../data/types';
import { exercises } from './content';
import { getLastPerformance, type WorkoutStoreState } from './workoutStore';

export interface SubstituteCandidate {
  exercise: Exercise;
  lastWeight: number | null;
  reason: 'alt' | 'similar';
}

/** 找出 2–3 個可用於「⇄ 換動作」的替代動作（優先解析 alt 欄位，不足補同分類/相似標籤） */
export function findSubstitutes(
  current: Exercise,
  storeState: WorkoutStoreState,
  limit = 3,
  excludeIds?: Iterable<string>
): SubstituteCandidate[] {
  const picked = new Map<string, SubstituteCandidate>();
  const excluded = new Set<string>(excludeIds ?? []);
  excluded.add(current.id);

  const altText = (current.alt ?? '').toLowerCase();

  const getLastWeight = (exId: string): number | null => {
    const last = getLastPerformance(exId, storeState);
    if (!last) return null;
    const weights = last.sets
      .map((s) => s.weight)
      .filter((w): w is number => typeof w === 'number' && Number.isFinite(w));
    return weights.length > 0 ? Math.max(...weights) : null;
  };

  // 1. 直接從 alt 文字比對動作庫中文名或英文名關鍵詞（排除同課表已有動作）
  if (altText) {
    for (const candidate of exercises) {
      if (excluded.has(candidate.id)) continue;
      const zhName = candidate.name.toLowerCase();
      const shortZh = zhName.split(/[（(]/)[0].trim();
      if (
        (shortZh.length >= 2 && altText.includes(shortZh)) ||
        altText.includes(candidate.en.toLowerCase())
      ) {
        picked.set(candidate.id, {
          exercise: candidate,
          lastWeight: getLastWeight(candidate.id),
          reason: 'alt',
        });
      }
      if (picked.size >= limit) break;
    }
  }

  // 2. 若不足 2 個，用同分類 + 相似 trackingType 補足（排除同課表已有動作）
  if (picked.size < Math.min(2, limit)) {
    const currentWarn = current.tags.includes('前腳掌注意');
    const fallbacks = exercises
      .filter((e) => !excluded.has(e.id) && !picked.has(e.id) && e.category === current.category)
      .sort((a, b) => {
        const aTrack = a.trackingType === current.trackingType ? 1 : 0;
        const bTrack = b.trackingType === current.trackingType ? 1 : 0;
        if (bTrack !== aTrack) return bTrack - aTrack;
        const aSafe = !currentWarn && a.tags.includes('前腳掌注意') ? 0 : 1;
        const bSafe = !currentWarn && b.tags.includes('前腳掌注意') ? 0 : 1;
        if (bSafe !== aSafe) return bSafe - aSafe;
        const aOverlap = a.tags.filter((t) => current.tags.includes(t)).length;
        const bOverlap = b.tags.filter((t) => current.tags.includes(t)).length;
        return bOverlap - aOverlap;
      });

    for (const candidate of fallbacks) {
      if (picked.size >= limit) break;
      picked.set(candidate.id, {
        exercise: candidate,
        lastWeight: getLastWeight(candidate.id),
        reason: 'similar',
      });
    }
  }

  return Array.from(picked.values()).slice(0, limit);
}

/** 清理課表備註中的「替代：…」與重複的「休 XX 秒」文字，讓劑量行保持乾淨兩行 */
export function cleanNoteText(note: string): string {
  return note
    .replace(/[（(][^）)]*(?:替代|休\s*\d)[^）)]*[）)]/g, (match) => {
      const inner = match.slice(1, -1);
      const kept = inner
        .split(/[，,、]/)
        .map((s) => s.trim())
        .filter((s) => s && !s.startsWith('替代') && !/^休\s*\d/.test(s));
      return kept.length > 0 ? `（${kept.join('，')}）` : '';
    })
    .trim();
}
