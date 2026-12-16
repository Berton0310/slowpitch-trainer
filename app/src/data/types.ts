// Types for app/src/data/*.json (extracted from the legacy index.html; see README.md).

export type CategoryId = 'hitting' | 'throwing' | 'care' | 'chest' | 'shoulder' | 'back' | 'arms';

/** categories.json */
export interface Category {
  id: CategoryId;
  /** e.g. 「打擊力量」「長傳力量」「核心・護肩」 */
  label: string;
}

export type WeightLevel = 'beginner' | 'intermediate';

/** exercises.json — one entry per exercise (24). */
export interface Exercise {
  /** Also the folder name under public/motion/<id>/ */
  id: string;
  name: string;
  en: string;
  category: CategoryId;
  /** Same text as the matching Category.label. */
  categoryLabel: string;
  equipment: string;
  /** 對慢壘有什麼幫助 */
  effect: string;
  /** 器材怎麼調 */
  setup: string;
  /** 3 步驟正確做法 */
  steps: string[];
  /** 常見錯誤 title (bold in the old UI) */
  errorTitle: string;
  /** 常見錯誤 detail, shown right after errorTitle */
  errorDetail: string;
  rx: {
    /** 重量怎麼選 */
    rm: string;
    /** 組數 × 次數 */
    setsReps: string;
    /** 組間休息 */
    rest: string;
    /** 動作節奏 */
    tempo: string;
  };
  weights: Record<WeightLevel, string>;
  /** 器材被佔用或沒有時，改做這個 */
  alt: string;
  /** YouTube search keywords (old UI linked to youtube.com/results?search_query=<video>). */
  video: string;
  /** Label of the dashed motion path in the old animation. Absent for some exercises. */
  pathLabel?: string;
  /** Equipment-setup hints, text only (old tags' anchor/offset coordinates dropped). Empty array if none. */
  setupTags: string[];
}

/** schedule.json — Day A / Day B. */
export interface ScheduleItem {
  /** References Exercise.id */
  exId: string;
  /** e.g. 「1. 旋轉爆發（繩索機）」 */
  order: string;
  /** Sets × reps note, e.g. 「3 組 × 每邊 5 下（每下全速，休 90 秒）」 */
  note: string;
}

/** 課表分組：慢壘專項／部位分化 */
export type ScheduleGroup = 'sport' | 'split';

export interface ScheduleDay {
  /** 'dayA' .. 'dayF' */
  id: string;
  group: ScheduleGroup;
  /** 1 字徽章（顯示在課表主卡左側方塊）：打／傳／胸／背／肩／腿 */
  glyph: string;
  /** 選擇器卡片短名：打擊／長傳／胸＋三頭／背＋二頭／肩＋核心／腿＋核心 */
  shortName: string;
  badge: string;
  title: string;
  subtitle: string;
  duration: string;
  /** 選用：不再綁定固定星期 */
  weekday?: number;
  items: ScheduleItem[];
}

/** warmup.json */
export interface WarmupItem {
  name: string;
  note: string;
}

/** glossary.json */
export interface GlossaryEntry {
  term: string;
  definition: string;
}

/** A run of text; `bold` marks what was <strong> in the old HTML. */
export interface TextSegment {
  text: string;
  bold?: true;
}

export interface ScheduleNote {
  label: string;
  body: TextSegment[];
}

/** site.json — page-level texts that sit outside the data arrays. */
export interface Site {
  /** Old page <h1> */
  title: string;
  /** Old header pill: venue equipment summary */
  equipPill: string;
  /** Old nav tab labels; keys are 'all' | 'schedule' | CategoryId */
  tabLabels: Record<'all' | 'schedule' | CategoryId, string>;
  /** Headings of the coaching-card sections */
  sectionLabels: {
    effect: string;
    setup: string;
    steps: string;
    /** NOTE: contains a hint about the old 2D UI button (「按動畫下方…」); needs rewording for the new app. */
    error: string;
    alt: string;
    weights: string;
  };
  /** Labels for Exercise.rx fields */
  rxLabels: Record<keyof Exercise['rx'], string>;
  levelLabels: Record<WeightLevel, string>;
  videoLinkLabel: string;
  /** NOTE: says 「動畫」 (old 2D animation); needs rewording for the new video-based app. */
  videoNote: string;
  warmupBadge: string;
  glossaryBadge: string;
  scheduleNotes: ScheduleNote[];
  /** 通常打球的日子（1＝週一 … 7＝週日），週曆上標「賽」 */
  gameDays: number[];
}

/* ---------- run-plan.json：大湖半馬準備課表（半馬分頁） ---------- */

/** 輕鬆跑／坡道跑／長跑／重訓／測試／休息／比賽／賽後恢復 */
export type RunKind = 'easy' | 'tempo' | 'hill' | 'long' | 'gym' | 'test' | 'rest' | 'race' | 'recover';

export interface RunStat {
  label: string;
  value: string;
  unit?: string;
}

/** 一天的課：週次裡用 sessions 的鍵來指它 */
export interface RunSession {
  kind: RunKind;
  /** 今天卡的大標，例如「輕鬆跑 30 分鐘」 */
  title: string;
  /** 這週 7 天格子裡的兩個字 */
  short: string;
  lead?: string;
  stats?: RunStat[];
  steps?: string[];
  /** 測試日「看測試怎麼做」點開的內容 */
  howTo?: string[];
  /** 重訓日「去看課表」要選的 schedule.json 課表 id */
  programId?: string;
}

export interface RunWeek {
  /** 那週週一，YYYY-MM-DD */
  start: string;
  /** 階段名稱：基礎／進展／釜山／減量 */
  phase: string;
  /** 週次清單上的小字，例如「高雄」「期末考」 */
  tag?: string;
  /** 這週長跑公里數；沒有長跑的週用 longNote */
  longKm?: number;
  longNote?: string;
  /** 週一到週日，各放一個 sessions 的鍵 */
  days: string[];
}

export type RunTipIcon = 'pace' | 'hill' | 'warn';

export interface RunPlan {
  race: { name: string; date: string; start: string; limitHours: number; km: number };
  /** 第 1 週週一 */
  planStart: string;
  /** 這天起半馬分頁收起來 */
  hideFrom: string;
  /** 最後一週之後到 hideFrom 前，每天用這個 session */
  afterRace: string;
  /** 階段條：依序幾週一段 */
  phases: { label: string; weeks: number }[];
  sessions: Record<string, RunSession>;
  weeks: RunWeek[];
  tips: { icon: RunTipIcon; title: string; lines: string[] }[];
}
