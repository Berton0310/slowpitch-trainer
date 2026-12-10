// 啞鈴側弓步的 2D 示範。時間和 public/motion/lateral-lunge/timeline.json 的階段對齊：
// 0–300 捧鈴併步預備、300–1700 跨右往後坐下、1700–2400 左腿伸直停住、2400–3900 右腳推地回位、3900–4200 預備。
// 雙手高腳杯握法將單顆啞鈴捧在胸前（handSpace: 'torso'）。
import { add, mid, withPose, type Keyframe, type Pose } from '../skeleton';
import { dumbbell } from '../gear';
import type { Mark, Rig } from '../types';

const DURATION = 4200;

/** 雙腳起始與支撐位置（全程兩腳掌朝前、平貼地面） */
const FOOT_L: [number, number, number] = [-0.26, 0.08, 0];

const stand: Pose = {
  pelvis: [0, 0.93, 0],
  twist: 0,
  lean: 0,
  bend: 0.05,
  shrug: 0,
  handL: [-0.07, 0.34, 0.22],
  handR: [0.07, 0.34, 0.22],
  footL: FOOT_L,
  footR: [0.16, 0.08, 0],
  kneePoleL: [-0.2, 0, 1],
  kneePoleR: [0.3, 0, 1],
};

/** 跨步抬腳過渡：右腳往右抬起跨出，重心開始右移 */
const midStep = withPose(stand, {
  pelvis: [0.2, 0.88, -0.05],
  bend: 0.18,
  footR: [0.48, 0.16, 0.01],
});

/** 右腳先踩平落地，接著屁股往右後方深坐 */
const landed = withPose(stand, {
  pelvis: [0.3, 0.82, -0.08],
  bend: 0.25,
  footR: [0.78, 0.08, 0.02],
});

/** 底部深蹲：右腳踩穩承受重心、左腿伸直拉開內側，兩腳掌平貼地面 */
const bottom = withPose(stand, {
  pelvis: [0.52, 0.6, -0.14],
  bend: 0.42,
  footR: [0.78, 0.08, 0.02],
});

const correct: Keyframe[] = [
  { t: 0, pose: stand },
  { t: 300, pose: stand },
  { t: 550, pose: midStep },
  { t: 850, pose: landed },
  { t: 1700, pose: bottom },
  { t: 2400, pose: bottom },
  { t: 3150, pose: landed },
  { t: 3450, pose: midStep },
  { t: 3900, pose: stand },
  { t: DURATION, pose: stand },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const lateralLunge: Rig = {
  durationMs: DURATION,
  views: [
    { id: 'front', yaw: 0, pitch: 12 },
    { id: 'angle', yaw: 32, pitch: 16 },
  ],
  correct,
  handSpace: 'torso',
  boxes: [],
  props: ({ joints }) => dumbbell(mid(joints.handL, joints.handR), [1, 0, 0]),
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];

    if (between(t, 300, 1700)) {
      marks.push({
        kind: 'arrow',
        from: [0.28, 1.66, 0],
        to: [0.62, 1.48, 0],
        tone: 'accent',
        text: '往右跨坐下',
        dx: -45,
        dy: -24,
      });
    }

    if (between(t, 1200, 2400)) {
      marks.push({
        kind: 'line',
        from: joints.hipL,
        to: joints.ankleL,
        tone: 'good',
        dashed: true,
      });
      marks.push({
        kind: 'label',
        at: add(mid(joints.hipL, joints.ankleL), [-0.14, 0.08, 0]),
        text: '左腿打直',
        tone: 'good',
      });
      marks.push({
        kind: 'label',
        at: add(mid(joints.ankleL, joints.ankleR), [0, -0.06, 0.15]),
        text: '雙腳踩平',
        tone: 'good',
        dy: 26,
      });
    }

    if (between(t, 2400, 3900)) {
      marks.push({
        kind: 'arrow',
        from: [0.62, 1.48, 0],
        to: [0.32, 1.68, 0],
        tone: 'accent',
        text: '用力推回',
        dx: 45,
        dy: -24,
      });
    }

    return marks;
  },
};

export default lateralLunge;
