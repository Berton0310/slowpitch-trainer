// 2D 示範人偶的骨架：用幾個姿勢數字算出全身關節的 3D 位置。
// 座標（公尺）：x＝人的右手邊、y＝往上、z＝人面對的方向；地面 y = 0。
// 手和腳用「兩段式反向運動」解：給肩膀和手的位置，自動算出手肘在哪（腳同理）。

export type Vec = [number, number, number];

export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length = (a: Vec): number => Math.hypot(a[0], a[1], a[2]);
export const normalize = (a: Vec): Vec => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mid = (a: Vec, b: Vec): Vec => scale(add(a, b), 0.5);

/** 往前彎腰：+ 時胸口往 z 方向倒 */
function rotX([x, y, z]: Vec, a: number): Vec {
  return [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
}
/** 側彎：+ 時頭往 x（右手邊）倒 */
function rotZ([x, y, z]: Vec, a: number): Vec {
  return [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a), z];
}
/** 轉身：+ 時胸口轉向 x（右手邊） */
function rotY([x, y, z]: Vec, a: number): Vec {
  return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
}

/**
 * 一個姿勢。所有欄位都是數字，兩個姿勢之間可以直接內插。
 * 選用欄位：前後兩個關鍵影格只有一個有寫時，沒寫的那個用預設值內插。
 */
export interface Pose {
  /** 骨盆中心（世界座標） */
  pelvis: Vec;
  /** 上半身轉向右手邊（弧度） */
  twist: number;
  /** 上半身往右手邊側彎（弧度） */
  lean: number;
  /** 上半身往前彎（弧度） */
  bend: number;
  /** 聳肩，肩膀往上抬幾公尺 */
  shrug: number;
  /**
   * 手的位置。預設以骨盆為原點、跟著上半身轉動（手跟著身體走，例如推、拉）；
   * Rig 設 handSpace: 'world' 時改用世界座標（手垂直吊著啞鈴，例如硬舉、深蹲）。
   */
  handL: Vec;
  handR: Vec;
  /** 腳踝位置（世界座標） */
  footL: Vec;
  footR: Vec;
  /** 骨盆轉向右手邊（弧度）。不寫＝上半身 twist 的 0.3 倍 */
  hipTwist?: number;
  /** 手肘往哪個方向彎（跟著上半身轉動的方向向量）。不寫＝往下、往外、稍微往後 */
  elbowPoleL?: Vec;
  elbowPoleR?: Vec;
  /** 膝蓋往哪個方向彎（世界座標方向向量）。不寫＝往前、稍微往外 */
  kneePoleL?: Vec;
  kneePoleR?: Vec;
  /** 腳尖相對腳踝的位置（世界座標）。不寫＝[∓0.02, -0.06, 0.17]，腳平踩、朝前 */
  toeL?: Vec;
  toeR?: Vec;
}

/** 選用欄位的預設值，內插時補上 */
export const POSE_DEFAULTS = {
  elbowPoleL: [-0.45, -1, -0.25] as Vec,
  elbowPoleR: [0.45, -1, -0.25] as Vec,
  kneePoleL: [-0.15, 0, 1] as Vec,
  kneePoleR: [0.15, 0, 1] as Vec,
  toeL: [-0.02, -0.06, 0.17] as Vec,
  toeR: [0.02, -0.06, 0.17] as Vec,
};

export type HandSpace = 'torso' | 'world';

export interface Joints {
  pelvis: Vec;
  chest: Vec;
  neck: Vec;
  head: Vec;
  shoulderL: Vec;
  shoulderR: Vec;
  elbowL: Vec;
  elbowR: Vec;
  handL: Vec;
  handR: Vec;
  hipL: Vec;
  hipR: Vec;
  kneeL: Vec;
  kneeR: Vec;
  ankleL: Vec;
  ankleR: Vec;
  toeL: Vec;
  toeR: Vec;
  /** 畫身體輪廓用：腰、短褲上緣、屁股外側 */
  waistL: Vec;
  waistR: Vec;
  beltL: Vec;
  beltR: Vec;
  hipOuterL: Vec;
  hipOuterR: Vec;
}

/** 身體尺寸（公尺），約 178 公分的成年男性 */
export const BODY = {
  upperArm: 0.29,
  forearm: 0.27,
  thigh: 0.45,
  shin: 0.44,
  shoulderHalf: 0.19,
  hipHalf: 0.1,
  shoulderY: 0.48,
  headY: 0.69,
  headR: 0.105,
};

/**
 * 兩段式反向運動：從 root 伸到 target，第一段長 l1、第二段長 l2，
 * 中間關節往 pole 方向彎。target 太遠時手腳伸直、停在最遠處。
 */
function solveLimb(root: Vec, target: Vec, l1: number, l2: number, pole: Vec): { joint: Vec; end: Vec } {
  const toTarget = sub(target, root);
  const d = Math.min(Math.max(length(toTarget), Math.abs(l1 - l2) + 1e-4), (l1 + l2) * 0.9995);
  const n = normalize(toTarget);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const side = normalize(sub(pole, scale(n, dot(pole, n))));
  return { joint: add(add(root, scale(n, a)), scale(side, h)), end: add(root, scale(n, d)) };
}

export function solvePose(p: Pose, handSpace: HandSpace = 'torso'): Joints {
  const turn = (v: Vec) => rotY(rotZ(rotX(v, p.bend), p.lean), p.twist);
  const torso = (v: Vec) => add(p.pelvis, turn(v));
  // 骨盆預設只跟著轉一點點，看起來比較自然
  const hips = (v: Vec) => add(p.pelvis, rotY(v, p.hipTwist ?? p.twist * 0.3));
  const hand = (v: Vec) => (handSpace === 'world' ? v : torso(v));
  const d = POSE_DEFAULTS;

  const shoulderL = torso([-BODY.shoulderHalf, BODY.shoulderY + p.shrug, 0]);
  const shoulderR = torso([BODY.shoulderHalf, BODY.shoulderY + p.shrug, 0]);
  const armL = solveLimb(shoulderL, hand(p.handL), BODY.upperArm, BODY.forearm, turn(p.elbowPoleL ?? d.elbowPoleL));
  const armR = solveLimb(shoulderR, hand(p.handR), BODY.upperArm, BODY.forearm, turn(p.elbowPoleR ?? d.elbowPoleR));

  const hipL = hips([-BODY.hipHalf, 0, 0]);
  const hipR = hips([BODY.hipHalf, 0, 0]);
  const legL = solveLimb(hipL, p.footL, BODY.thigh, BODY.shin, p.kneePoleL ?? d.kneePoleL);
  const legR = solveLimb(hipR, p.footR, BODY.thigh, BODY.shin, p.kneePoleR ?? d.kneePoleR);

  return {
    pelvis: p.pelvis,
    chest: torso([0, 0.4, 0]),
    neck: torso([0, BODY.shoulderY + 0.02, 0]),
    head: torso([0, BODY.headY, 0]),
    shoulderL,
    shoulderR,
    elbowL: armL.joint,
    elbowR: armR.joint,
    handL: armL.end,
    handR: armR.end,
    hipL,
    hipR,
    kneeL: legL.joint,
    kneeR: legR.joint,
    ankleL: legL.end,
    ankleR: legR.end,
    toeL: add(legL.end, p.toeL ?? d.toeL),
    toeR: add(legR.end, p.toeR ?? d.toeR),
    waistL: torso([-0.13, 0.2, 0]),
    waistR: torso([0.13, 0.2, 0]),
    beltL: torso([-0.14, 0.09, 0]),
    beltR: torso([0.14, 0.09, 0]),
    hipOuterL: hips([-0.15, -0.05, 0]),
    hipOuterR: hips([0.15, -0.05, 0]),
  };
}

// ---------- 關鍵影格 ----------

export interface Keyframe {
  /** 毫秒，要和 timeline.json 的階段對齊 */
  t: number;
  pose: Pose;
  /** 從上一格到這一格怎麼變化：smooth＝緩入緩出（預設）、linear＝等速（連續動作如跑步、雪橇推用） */
  ease?: 'smooth' | 'linear';
}

function lerpValue<T>(a: T, b: T, k: number): T {
  if (typeof a === 'number') return (a + ((b as number) - a) * k) as T;
  if (Array.isArray(a)) return a.map((v, i) => lerpValue(v, (b as unknown[])[i], k)) as T;
  return a;
}

/** 兩個姿勢內插；選用欄位只有一邊有寫時，另一邊用預設值 */
function lerpPose(a: Pose, b: Pose, k: number): Pose {
  const out: Record<string, unknown> = {};
  const ra = a as unknown as Record<string, unknown>;
  const rb = b as unknown as Record<string, unknown>;
  const defaults = POSE_DEFAULTS as Record<string, unknown>;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    let va = ra[key];
    let vb = rb[key];
    if (key === 'hipTwist') {
      // 沒寫 hipTwist 的那邊，用它自己 twist 的 0.3 倍
      va ??= a.twist * 0.3;
      vb ??= b.twist * 0.3;
    }
    va ??= defaults[key];
    vb ??= defaults[key];
    out[key] = va === undefined ? vb : vb === undefined ? va : lerpValue(va, vb, k);
  }
  return out as unknown as Pose;
}

/** 緩入緩出，動作開始和結束比較柔和 */
const ease = (k: number) => k * k * (3 - 2 * k);

/** 取 t 毫秒時的姿勢；關鍵影格要照時間排好 */
export function poseAt(frames: Keyframe[], t: number): Pose {
  if (t <= frames[0].t) return frames[0].pose;
  for (let i = 1; i < frames.length; i++) {
    const b = frames[i];
    if (t <= b.t) {
      const a = frames[i - 1];
      const k = (t - a.t) / (b.t - a.t || 1);
      return lerpPose(a.pose, b.pose, b.ease === 'linear' ? k : ease(k));
    }
  }
  return frames[frames.length - 1].pose;
}

/** 從基本姿勢改幾個欄位，寫關鍵影格時少打字 */
export function withPose(base: Pose, change: Partial<Pose>): Pose {
  return { ...base, ...change };
}
