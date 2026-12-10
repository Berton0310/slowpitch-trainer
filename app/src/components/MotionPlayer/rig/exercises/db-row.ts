// 單臂啞鈴划船的 2D 示範。時間和 public/motion/db-row/timeline.json 的階段對齊：
// 0–300 預備、300–1100 拉起（1 秒）、1100–1800 頂端夾背停（1 秒）、1800–3300 慢慢放下（2 秒）、3300–3600 預備。
// 動作內容照 exercises.json 的 steps：左手與左膝／小腿撐在平椅上、右腳踩穩地板，背壓平幾乎與地面平行；
// 右手肘往斜後方「屁股口袋」方向拉起來，讓啞鈴貼近下肋骨旁，全程身體不扭轉。
import { add, scale, sub, withPose, type Keyframe, type Pose } from '../skeleton';
import { dumbbell, flatBench } from '../gear';
import type { Mark, Rig } from '../types';

/** 起點：左手與左膝小腿撐平椅、右腳往旁踩穩地板，上半身壓平、右手垂直垂放拿啞鈴 */
const start: Pose = {
  pelvis: [0, 0.93, -0.06],
  twist: 0,
  lean: 0,
  bend: 1.45,
  shrug: 0,
  handL: [-0.18, 0.465, 0.45],
  handR: [0.22, 0.44, 0.42],
  footL: [-0.12, 0.5, -0.5],
  footR: [0.32, 0.08, -0.1],
  elbowPoleL: [-0.2, -1, -0.2],
  elbowPoleR: [0.25, -0.25, -1],
  kneePoleL: [0, -0.7, 0.7],
  kneePoleR: [0.25, 0, 1],
  toeL: [0, -0.02, -0.15],
};

/** 頂端：手肘往斜後方拉向屁股口袋，啞鈴貼近下肋骨旁，軀幹完全不動 */
const pulled = withPose(start, {
  handR: [0.25, 0.82, 0.06],
});

const correct: Keyframe[] = [
  { t: 0, pose: start },
  { t: 300, pose: start },
  { t: 1100, pose: pulled },
  { t: 1800, pose: pulled },
  { t: 3300, pose: start },
  { t: 3600, pose: start },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const dbRow: Rig = {
  durationMs: 3600,
  views: [
    { id: 'angle', yaw: 42, pitch: 16 },
    { id: 'side', yaw: 90, pitch: 8 },
  ],
  correct,
  handSpace: 'world',
  // 平椅擺在左側（x ∈ [-0.29, +0.01]，z ∈ [-0.68, +0.68]，上緣 y = 0.45），承接左手與左膝小腿
  boxes: flatBench(0.45, -0.68, 0.68, -0.14),
  // 中立握：握把前後方向
  props: ({ joints }) => dumbbell(joints.handR, [0, 0, 1]),
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    // 背打直參考線：骨盆沿著上半身穿過頭頂外一點，整組不動
    const spine = sub(joints.head, joints.pelvis);
    marks.push({
      kind: 'line',
      from: add(joints.pelvis, [0, 0.14, 0]),
      to: add(add(joints.head, scale(spine, 0.15)), [0, 0.14, 0]),
      tone: 'good',
      dashed: true,
    });
    marks.push({
      kind: 'label',
      at: add(joints.pelvis, [0, 0.3, 0.16]),
      text: '背打直',
      tone: 'good',
      dy: -16,
    });

    const low: [number, number, number] = [0.36, 0.44, 0.44];
    const high: [number, number, number] = [0.36, 0.76, 0.12];
    if (between(t, 300, 1100)) {
      marks.push({ kind: 'arrow', from: low, to: high, tone: 'accent', text: '拉到屁股旁', dx: 24, dy: 24 });
    }
    if (between(t, 1100, 1800)) {
      marks.push({
        kind: 'label',
        at: add(joints.elbowR, [0.08, 0.08, -0.16]),
        text: '夾背停一下',
        tone: 'good',
        dy: -22,
      });
    }
    if (between(t, 1800, 3300)) {
      marks.push({ kind: 'arrow', from: high, to: low, tone: 'accent', text: '2 秒放下', dx: 24, dy: 24 });
    }
    return marks;
  },
};

export default dbRow;
