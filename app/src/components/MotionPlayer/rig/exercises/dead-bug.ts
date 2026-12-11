// 死蟲式的 2D 示範。時間和 public/motion/dead-bug/timeline.json 的階段對齊：
// 0–300 曲膝抬腿預備、300–1500 右手左腳伸直、1500–2000 停頓確認腰貼地、2000–2800 收回、
// 2800–4000 左手右腳伸直、4000–4500 停頓確認腰貼地、4500–5300 收回、5300–5600 預備。
// 仰躺在地墊上：bend = -PI/2（頭在 -z、雙腳在 +z），手部用世界座標確保伸直與弧線清楚。
// 注意：人偶仰躺且頭在 -z、面向天花板（+y）時，-x（skeleton.ts 裡的 *L）是人偶真正的右側、+x（*R）是人偶真正的左側。
import { add, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

const DURATION = 5600;
const LIE = -Math.PI / 2;

const PELVIS: Vec = [0, 0.11, 0];
const SHOULDER_Z = -0.48;
const SHOULDER_Y = 0.11;

/** 90 度屈膝預備姿勢：大腿垂直地面、小腿平行地面、雙手垂直指向天花板 */
const tabletop: Pose = {
  pelvis: PELVIS,
  twist: 0,
  lean: 0,
  bend: LIE,
  shrug: 0,
  handL: [-0.19, 0.65, SHOULDER_Z],
  handR: [0.19, 0.65, SHOULDER_Z],
  // 上半身轉 -90° 後，torso (x, y, z) -> world (x, z, -y)，此極點讓手肘在延伸時微彎朝外上方、不碰地墊
  elbowPoleL: [-0.4, -0.4, 0.3],
  elbowPoleR: [0.4, -0.4, 0.3],
  footL: [-0.12, 0.56, 0.44],
  footR: [0.12, 0.56, 0.44],
  kneePoleL: [0, 1, -0.5],
  kneePoleR: [0, 1, -0.5],
  toeL: [0, 0.16, 0.04],
  toeR: [0, 0.16, 0.04],
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => k * k * (3 - 2 * k);

/**
 * 計算對側手腳延伸姿勢（k = 0 為預備姿勢、k = 1 為完全伸展）。
 * side = 'R'：人偶右手（handL，-x）後伸 + 人偶左腳（footR，+x）前伸；
 * side = 'L'：人偶左手（handR，+x）後伸 + 人偶右腳（footL，-x）前伸。
 */
function extendPose(side: 'R' | 'L', k: number): Pose {
  const s = side === 'R' ? -1 : 1;
  // 手臂沿著肩膀畫圓弧往頭頂上方伸直（0° -> 約 82°），r 由 0.54 伸展至 0.552（手肘約 160.6°）且離地不碰墊
  const theta = k * 1.4317;
  const r = lerp(0.54, 0.552, k);
  const handPos: Vec = [s * 0.19, SHOULDER_Y + r * Math.cos(theta), SHOULDER_Z - r * Math.sin(theta)];

  // 對側腳往前伸直放低（頂點髖到腳踝距離約 0.878，膝蓋約 161.2°，腳踝離地約 18 cm）
  const footPos: Vec = [-s * 0.12, lerp(0.56, 0.18, k), lerp(0.44, 0.875, k)];
  const toePos: Vec = [0, lerp(0.16, 0.14, k), lerp(0.04, 0.06, k)];

  if (side === 'R') {
    return withPose(tabletop, { handL: handPos, footR: footPos, toeR: toePos });
  }
  return withPose(tabletop, { handR: handPos, footL: footPos, toeL: toePos });
}

function sweep(side: 'R' | 'L', t0: number, t1: number, from: number, to: number, steps: number): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    out.push({
      t: Math.round(t0 + (t1 - t0) * k),
      pose: extendPose(side, lerp(from, to, smooth(k))),
      ease: 'linear',
    });
  }
  return out;
}

const rightPeak = extendPose('R', 1);
const leftPeak = extendPose('L', 1);

const correct: Keyframe[] = [
  { t: 0, pose: tabletop },
  { t: 300, pose: tabletop },
  ...sweep('R', 300, 1500, 0, 1, 8),
  { t: 2000, pose: rightPeak, ease: 'linear' },
  ...sweep('R', 2000, 2800, 1, 0, 6),
  ...sweep('L', 2800, 4000, 0, 1, 8),
  { t: 4500, pose: leftPeak, ease: 'linear' },
  ...sweep('L', 4500, 5300, 1, 0, 6),
  { t: DURATION, pose: tabletop, ease: 'linear' },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const deadBug: Rig = {
  durationMs: DURATION,
  views: [
    { id: 'side', yaw: 90, pitch: 10 },
    { id: 'angle', yaw: 48, pitch: 24 },
  ],
  frame: { focus: [0, 0.35, -0.05], zoom: 1.15 },
  correct,
  handSpace: 'world',
  boxes: [{ center: [0, 0.005, -0.05], size: [0.7, 0.01, 1.8], material: 'pad' }],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];

    // 下背貼地參考線與標籤：顯示在腰部與地墊接觸處下方
    marks.push({
      kind: 'line',
      from: [0, 0.02, -0.32],
      to: [0, 0.02, -0.04],
      tone: 'good',
      dashed: true,
    });
    marks.push({
      kind: 'label',
      at: add(joints.pelvis, [0, -0.08, -0.18]),
      text: '下背貼地',
      tone: 'good',
      dy: 28,
    });

    // 右手（-x）+ 左腳（+x）延伸
    if (between(t, 300, 2000)) {
      marks.push({
        kind: 'arrow',
        from: [-0.24, 0.62, -0.58],
        to: [-0.24, 0.42, -0.94],
        tone: 'accent',
        text: '對側延伸',
        dy: -38,
      });
      marks.push({
        kind: 'arrow',
        from: [0.16, 0.58, 0.54],
        to: [0.16, 0.36, 0.84],
        tone: 'accent',
      });
    }

    // 左手（+x）+ 右腳（-x）延伸
    if (between(t, 2800, 4500)) {
      marks.push({
        kind: 'arrow',
        from: [0.24, 0.62, -0.58],
        to: [0.24, 0.42, -0.94],
        tone: 'accent',
        text: '對側延伸',
        dy: -38,
      });
      marks.push({
        kind: 'arrow',
        from: [-0.16, 0.58, 0.54],
        to: [-0.16, 0.36, 0.84],
        tone: 'accent',
      });
    }

    return marks;
  },
};

export default deadBug;
