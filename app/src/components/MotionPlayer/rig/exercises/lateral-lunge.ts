// 啞鈴側弓步的 2D 示範。時間和 public/motion/lateral-lunge/timeline.json 的階段對齊：
// 0–300 捧鈴併步預備、300–1700 跨右往後坐下、1700–2400 左腿伸直停住、2400–3900 右腳推地回位、3900–4200 預備。
// 雙手高腳杯握法將單顆啞鈴捧在胸前（handSpace: 'torso'）。
// 人偶面向 +z 時，-x（footL）是人偶真正的右腳（往人偶右側跨出）、+x（footR）是人偶真正的左腳（保持打直）。
import { add, mid, normalize, scale, sub, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import { dumbbell } from '../gear';
import type { Mark, Rig } from '../types';

const DURATION = 4200;

/** 雙腳對稱併步起始位置與右側（-x）跨出落地位置（全程兩腳掌朝前、平貼地面） */
const FOOT_R: Vec = [0.14, 0.08, 0];
const FOOT_L_STAND: Vec = [-0.14, 0.08, 0];
const FOOT_L_WIDE: Vec = [-0.8, 0.08, 0.02];

const stand: Pose = {
  pelvis: [0, 0.94, 0],
  twist: 0,
  lean: 0,
  bend: 0.05,
  shrug: 0,
  handL: [-0.07, 0.34, 0.22],
  handR: [0.07, 0.34, 0.22],
  footL: FOOT_L_STAND,
  footR: FOOT_R,
  kneePoleL: [-0.08, 0, 1],
  kneePoleR: [0.05, 0, 1],
};

/** 跨步抬腳過渡：人偶右腳（footL）往人偶右側（-x）抬起跨出，重心開始移動 */
const midStep = withPose(stand, {
  pelvis: [-0.22, 0.89, -0.04],
  bend: 0.16,
  footL: [-0.48, 0.17, 0.01],
});

/** 右腳先踩平落地（左腿已接近伸直，距離約 0.884），接著屁股沿左腳踝圓弧往右後方深坐 */
const landed = withPose(stand, {
  pelvis: [-0.438, 0.82, -0.07],
  bend: 0.24,
  footL: FOOT_L_WIDE,
});

/** 底部深蹲：重心坐在右腳上方、右大腿接近平行；左髖到左腳踝距離 ≈ 0.8885（膝屈約 6.6°，打直且不滑腳） */
const bottom = withPose(stand, {
  pelvis: [-0.681, 0.58, -0.14],
  bend: 0.42,
  footL: FOOT_L_WIDE,
});

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpV = (a: Vec, b: Vec, k: number): Vec => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const smooth = (k: number) => k * k * (3 - 2 * k);

/** 下蹲與推回過程讓人偶左髖（hipR）繞著左腳踝（FOOT_R）走半徑 0.884–0.8885 的圓弧，確保左腿全程打直且雙腳不滑動 */
function sitPose(k: number): Pose {
  const hipR0 = add(landed.pelvis, [0.1, 0, 0]);
  const hipR1 = add(bottom.pelvis, [0.1, 0, 0]);
  const dir = normalize(lerpV(sub(hipR0, FOOT_R), sub(hipR1, FOOT_R), k));
  const r = lerp(0.8837, 0.8885, k);
  const hipR = add(FOOT_R, scale(dir, r));
  return withPose(landed, {
    pelvis: add(hipR, [-0.1, 0, 0]),
    bend: lerp(landed.bend, bottom.bend, k),
  });
}

function sweepSit(t0: number, t1: number, from: number, to: number, steps: number): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    out.push({
      t: Math.round(t0 + (t1 - t0) * k),
      pose: sitPose(lerp(from, to, smooth(k))),
      ease: 'linear',
    });
  }
  return out;
}

const correct: Keyframe[] = [
  { t: 0, pose: stand },
  { t: 300, pose: stand },
  { t: 550, pose: midStep },
  { t: 850, pose: landed },
  ...sweepSit(850, 1700, 0, 1, 5),
  { t: 2400, pose: bottom, ease: 'linear' },
  ...sweepSit(2400, 3150, 1, 0, 5),
  { t: 3450, pose: midStep },
  { t: 3900, pose: stand },
  { t: DURATION, pose: stand },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const lateralLunge: Rig = {
  durationMs: DURATION,
  views: [
    { id: 'front', yaw: 0, pitch: 12 },
    { id: 'angle', yaw: -32, pitch: 16 },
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
        from: [-0.28, 1.66, 0],
        to: [-0.66, 1.46, 0],
        tone: 'accent',
        text: '往右跨坐下',
        dx: 45,
        dy: -24,
      });
    }

    if (between(t, 1200, 2400)) {
      marks.push({
        kind: 'line',
        from: joints.hipR,
        to: joints.ankleR,
        tone: 'good',
        dashed: true,
      });
      marks.push({
        kind: 'label',
        at: add(mid(joints.hipR, joints.ankleR), [0.16, 0.1, 0]),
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
        from: [-0.66, 1.46, 0],
        to: [-0.3, 1.66, 0],
        tone: 'accent',
        text: '用力推回',
        dx: -45,
        dy: -24,
      });
    }

    return marks;
  },
};

export default lateralLunge;
