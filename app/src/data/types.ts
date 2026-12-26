// Types for app/src/data/*.json (Platework v2 Phase 2).

export type CategoryId = 'upper-push' | 'upper-pull' | 'lower' | 'core-rotation' | 'run-ankle';

export type ExerciseTag = '增肌' | '半馬' | '慢壘' | '腳踝友善' | '前腳掌注意';

/** categories.json */
export interface Category {
  id: CategoryId;
  /** e.g. 「上肢推」「上肢拉」「下肢肌力」 */
  label: string;
}

export type WeightLevel = 'beginner' | 'intermediate';

/** 記錄欄位型別：重量×次數 / 徒手次數 / 計時 / 單邊 */
export type TrackingType = 'weight_reps' | 'reps' | 'time' | 'per_side';

/** exercises.json — one entry per exercise (46). */
export interface Exercise {
  /** Also the folder name under public/motion/<id>/ (for legacy rigged exercises) */
  id: string;
  name: string;
  en: string;
  category: CategoryId;
  /** Same text as the matching Category.label. */
  categoryLabel: string;
  /** Tracking input shape for workout logging. */
  trackingType: TrackingType;
  /** Target and safety tags (增肌/半馬/慢壘/腳踝友善/前腳掌注意). */
  tags: ExerciseTag[];
  /** TalktoFit 3D Exercises catalog slug for Phase 3. */
  model3d: string;
  equipment: string;
  /** 這個動作練什麼、有什麼幫助 */
  effect: string;
  /** 器材怎麼調 */
  setup: string;
  /** 3 步驟正確做法 */
  steps: string[];
  /** 常見錯誤 title */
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
  /** YouTube search keywords. */
  video: string;
  /** Label of the dashed motion path in the old animation. Absent for some exercises. */
  pathLabel?: string;
  /** Equipment-setup hints, text only. Empty array if none. */
  setupTags: string[];
}

/** schedule.json */
export interface ScheduleItem {
  /** References Exercise.id */
  exId: string;
  /** e.g. 「1. 下肢主力（史密斯機）」 */
  order: string;
  /** Sets × reps note, e.g. 「3 組 × 8–10 下（休 90 秒）」 */
  note: string;
}

/** 課表分組：基礎增肌／半馬與保護／專項訓練 */
export type ScheduleGroup = 'base' | 'run-protect' | 'sport';

export interface ScheduleDay {
  id: string;
  group: ScheduleGroup;
  /** 1 字徽章：推／拉／腿／壘／跑／踝 */
  glyph: string;
  /** 選擇器卡片短名 */
  shortName: string;
  badge: string;
  title: string;
  subtitle: string;
  duration: string;
  /** 每週建議頻率 */
  frequency: string;
  /** 防衝突與安全提示 */
  caution: string;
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
  title: string;
  equipPill: string;
  tabLabels: Record<'all' | 'schedule' | CategoryId, string>;
  sectionLabels: {
    effect: string;
    setup: string;
    steps: string;
    error: string;
    alt: string;
    weights: string;
  };
  rxLabels: Record<keyof Exercise['rx'], string>;
  levelLabels: Record<WeightLevel, string>;
  videoLinkLabel: string;
  videoNote: string;
  warmupBadge: string;
  glossaryBadge: string;
  scheduleNotes: ScheduleNote[];
  gameDays: number[];
}
