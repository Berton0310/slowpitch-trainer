import type { View } from '../timeline';
import type { HandSpace, Joints, Keyframe, Pose, Vec } from './skeleton';

/** 一個觀看角度：yaw＝鏡頭繞著人轉幾度（+ 往人的右手邊），pitch＝從上往下看幾度 */
export interface RigView {
  id: View;
  yaw: number;
  pitch: number;
}

/**
 * 器材的材質：metal＝霧黑金屬（預設）、accent＝壘球黃（滑輪座、插銷等小重點）、pad＝坐墊／擋墊（深色皮革）、
 * skin＝和人偶同色（用 props 補畫手掌等身體部位時用）
 */
export type Material = 'metal' | 'accent' | 'pad' | 'skin';

/** 不會動的器材用方塊拼：中心點和長寬高（公尺），邊都和 x/y/z 軸平行 */
export interface Box {
  center: Vec;
  size: Vec;
  material?: Material;
}

/**
 * 跟著動作走的器材：
 * - rod：圓柱（啞鈴握把、槓片、橫桿、雪橇把手、握把）。a、b 兩端，r／rb 是兩端半徑（公尺）。
 *   槓片也用 rod 畫：很短很粗的圓柱。
 * - cable：繩子，from 到 to 的直線；wheel 為 true 時在 from 畫一個滑輪。
 * - box：會動的方塊（例如被推動的雪橇車身）。
 * depth：畫的前後順序要額外往鏡頭靠多少（公尺）。手上拿的東西通常給 0.01，蓋在手上。
 */
export type Prop =
  | { kind: 'rod'; a: Vec; b: Vec; r: number; rb?: number; material?: Material; depth?: number }
  | { kind: 'cable'; from: Vec; to: Vec; wheel?: boolean; depth?: number }
  | { kind: 'box'; box: Box; depth?: number };

export type Tone = 'accent' | 'good' | 'bad' | 'pull';

/**
 * 疊在人偶上的標示，座標用世界座標，畫的時候跟著角度投影。
 * - arrow：箭頭，text 是尖端外面的標籤；投影後太短（正對鏡頭）會自動不畫。
 * - line：虛線或實線，用來畫參考線（肩膀平不平、背直不直）。
 * - label：單獨的圓角標籤。
 * dx／dy 是標籤額外位移，單位是畫布像素（畫布 900×1600）。
 */
export type Mark =
  | { kind: 'arrow'; from: Vec; to: Vec; tone: Tone; dashed?: boolean; text?: string; dx?: number; dy?: number }
  | { kind: 'line'; from: Vec; to: Vec; tone: Tone; dashed?: boolean }
  | { kind: 'label'; at: Vec; text: string; tone: Tone; dx?: number; dy?: number };

export interface RigContext {
  /** 目前毫秒 */
  t: number;
  /** 目前的姿勢（內插後） */
  pose: Pose;
  /** 目前人偶各關節的世界座標 */
  joints: Joints;
}

/** 一個動作的 2D 示範：關鍵影格、器材、標示。只示範正確動作。 */
export interface Rig {
  /** 要和 timeline.json 的 durationMs 一樣 */
  durationMs: number;
  /** 第一個是預設角度 */
  views: RigView[];
  /**
   * 選用：放大看某個部位（例如手腕）。focus 放在畫面正中、zoom 倍放大，人的其他部分可以超出畫面。
   * 不寫＝整個人和器材都放進畫面。
   */
  frame?: { focus: Vec; zoom: number };
  /** 關鍵影格，第一格 t = 0、最後一格 t = durationMs，頭尾姿勢一樣才會無縫循環 */
  correct: Keyframe[];
  /** 手的座標系，見 Pose.handL。預設 'torso' */
  handSpace?: HandSpace;
  /** 不會動的器材 */
  boxes: Box[];
  /** 跟著動作走的器材：手上的啞鈴、握把、繩子 */
  props?: (ctx: RigContext) => Prop[];
  /** 標示：箭頭、參考線、標籤 */
  marks: (ctx: RigContext) => Mark[];
}
