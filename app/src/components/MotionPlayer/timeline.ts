// timeline.json 的型別與讀取，格式見 docs/motion-contract.md 第 4 節。
import { useEffect, useState } from 'react';
import { motionUrl } from '../../lib/content';

/** top＝俯視，只有 2D 示範有 */
export type View = 'angle' | 'front' | 'side' | 'top';
export type Variant = 'correct' | 'error';

export interface Phase {
  t0: number;
  t1: number;
  label: string;
  type: string;
  errorLabel?: string;
}

export interface Cue {
  t0: number;
  t1: number;
  text: string;
}

export interface Timeline {
  durationMs: number;
  views: View[];
  hasError: boolean;
  phases: Phase[];
  cues: Record<Variant, Cue[]>;
  muscles: { primary: string[]; assist: string[]; fault: string[] };
}

const VIEWS: View[] = ['angle', 'front', 'side'];

function list<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** 把讀到的 JSON 整理成安全的形狀；缺必要欄位回傳 null。 */
function parseTimeline(raw: any): Timeline | null {
  if (!raw || !(raw.durationMs > 0) || !Array.isArray(raw.phases)) return null;
  const views = list<View>(raw.views).filter((v) => VIEWS.includes(v));
  return {
    durationMs: raw.durationMs,
    // correct-angle.mp4 是必要檔案，永遠放第一個
    views: ['angle', ...views.filter((v) => v !== 'angle')],
    hasError: Boolean(raw.hasError),
    phases: raw.phases,
    cues: { correct: list<Cue>(raw.cues?.correct), error: list<Cue>(raw.cues?.error) },
    muscles: {
      primary: list<string>(raw.muscles?.primary),
      assist: list<string>(raw.muscles?.assist),
      fault: list<string>(raw.muscles?.fault),
    },
  };
}

type State = { status: 'loading' } | { status: 'missing' } | { status: 'ready'; timeline: Timeline };

export function useTimeline(id: string): State {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    fetch(motionUrl(id, 'timeline.json'), { signal: controller.signal })
      // 檔案不存在時，有些伺服器回 404、有些回 index.html；兩種都會落到 missing
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((raw) => {
        if (controller.signal.aborted) return;
        const timeline = parseTimeline(raw);
        setState(timeline ? { status: 'ready', timeline } : { status: 'missing' });
      });
    return () => controller.abort();
  }, [id]);

  return state;
}

export function phaseAt(phases: Phase[], t: number): Phase | undefined {
  const last = phases[phases.length - 1];
  // 影片比 timeline 略長時，停在最後一個階段
  return phases.find((p) => t >= p.t0 && t < p.t1) ?? (last && t >= last.t1 ? last : undefined);
}

/** 一次只顯示一個提示：同一時段有多個時，把時段平均分給它們輪流出現。 */
export function cueAt(cues: Cue[], t: number): Cue | undefined {
  const active = cues.filter((c) => t >= c.t0 && t < c.t1);
  if (active.length <= 1) return active[0];
  const start = Math.min(...active.map((c) => c.t0));
  const end = Math.max(...active.map((c) => c.t1));
  const index = Math.floor(((t - start) / (end - start)) * active.length);
  return active[Math.min(index, active.length - 1)];
}
