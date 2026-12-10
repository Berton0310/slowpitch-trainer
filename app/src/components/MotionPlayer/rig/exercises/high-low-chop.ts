// 滑輪高到低斜斬的 2D 示範。時間和 public/motion/high-low-chop/timeline.json 的階段對齊：
// 0–400 預備、400–1100 由高往低斜斬、1100–1700 拉到另一側大腿外側停一下、1700–3700 花 2 秒送回高處、3700–4000 預備。
// 重點：後腳（靠機器那隻）蹬轉、腳跟離地；骨盆先轉、胸口和雙手跟上；身體從站直往前下方壓，前腳吃重。
import { add, mid, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

/** 滑輪調到最高，在人的右手邊約一步遠 */
const PULLEY: Vec = [0.85, 2.05, 0.3];

/** 腳掌長度（腳踝到腳尖） */
const FOOT = 0.18;
/** 後腳（右腳）腳尖固定的位置：蹬轉時腳尖不動、腳跟抬起、腳掌繞著腳尖轉 */
const PIVOT: Vec = [0.35, 0.02, -0.07];

/** 右腳：phi＝腳尖朝向（+ 朝右手邊）、lift＝腳跟抬高幾公尺。腳尖固定在 PIVOT。 */
function backFoot(phi: number, lift: number): Pick<Pose, 'footR' | 'toeR' | 'kneePoleR'> {
  const ankleY = 0.08 + lift;
  const h = Math.sqrt(Math.max(0, FOOT * FOOT - (ankleY - PIVOT[1]) ** 2));
  const off: Vec = [h * Math.sin(phi), PIVOT[1] - ankleY, h * Math.cos(phi)];
  return {
    footR: [PIVOT[0] - off[0], ankleY, PIVOT[2] - off[2]],
    toeR: off,
    kneePoleR: [Math.sin(phi), 0, Math.cos(phi)],
  };
}

/** 雙手握同一個把手：center 是兩手中心（跟著上半身轉的座標） */
const grip = (x: number, y: number, z: number): Pick<Pose, 'handL' | 'handR'> => ({
  handL: [x - 0.03, y, z],
  handR: [x + 0.03, y, z],
});

/** 起點：側身站，靠機器那隻腳的腳尖轉開，身體轉向機器、微微往上伸，雙手往斜上方握住把手 */
const start: Pose = {
  pelvis: [0.06, 0.88, -0.06],
  twist: 0.6,
  hipTwist: 0.3,
  lean: 0.12,
  bend: 0.05,
  shrug: 0,
  ...grip(0.08, 0.86, 0.3),
  footL: [-0.24, 0.08, 0.15],
  ...backFoot(0.9, 0),
};

/** 斜斬到一半：骨盆已經先轉過去，胸口剛跟上，雙手還在上面 */
const hipsFirst = withPose(start, {
  pelvis: [0, 0.84, 0],
  twist: 0.15,
  hipTwist: -0.5,
  lean: 0,
  bend: 0.3,
  ...grip(0, 0.55, 0.33),
  ...backFoot(0.1, 0.07),
});

/** 拉到底：身體往前下方壓、轉向另一側，雙手在另一側大腿外側，後腳跟抬起 */
const chopped = withPose(start, {
  pelvis: [-0.1, 0.82, 0.1],
  twist: -0.7,
  hipTwist: -0.7,
  lean: -0.2,
  bend: 0.55,
  ...grip(-0.08, 0.25, 0.36),
  ...backFoot(-0.5, 0.11),
});

const correct: Keyframe[] = [
  { t: 0, pose: start },
  { t: 400, pose: start },
  { t: 750, pose: hipsFirst, ease: 'linear' },
  { t: 1100, pose: chopped, ease: 'linear' },
  { t: 1700, pose: chopped },
  { t: 3700, pose: start },
  { t: 4000, pose: start },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const highLowChop: Rig = {
  durationMs: 4000,
  views: [
    { id: 'angle', yaw: -30, pitch: 18 },
    { id: 'front', yaw: 0, pitch: 8 },
  ],
  correct,
  boxes: [
    // 滑輪機：底座、立柱、最高處的滑輪座
    { center: [1.0, 0.03, 0.3], size: [0.5, 0.06, 0.62] },
    { center: [1.0, 1.15, 0.3], size: [0.18, 2.3, 0.2] },
    { center: [0.895, 2.05, 0.3], size: [0.06, 0.13, 0.11], material: 'accent' },
  ],
  props: ({ joints }) => {
    const grab = mid(joints.handL, joints.handR);
    const half: Vec = [(joints.handR[0] - joints.handL[0]) * 0.85, (joints.handR[1] - joints.handL[1]) * 0.85, (joints.handR[2] - joints.handL[2]) * 0.85];
    return [
      { kind: 'cable', from: PULLEY, to: grab, wheel: true },
      { kind: 'rod', a: add(grab, [-half[0], -half[1], -half[2]]), b: add(grab, half), r: 0.025, depth: 0.01 },
    ];
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];

    if (between(t, 400, 1700)) {
      marks.push({
        kind: 'arrow',
        from: [0.45, 1.5, 0.55],
        to: [-0.2, 0.8, 0.6],
        tone: 'accent',
        text: '由高往低斜拉',
      });
    }
    if (between(t, 650, 1700)) {
      marks.push({ kind: 'label', at: joints.ankleR, text: '後腳蹬轉', tone: 'good', dx: 130, dy: -30 });
    }
    if (between(t, 400, 1100)) {
      marks.push({ kind: 'label', at: joints.chest, text: '骨盆胸口轉', tone: 'good', dx: 160, dy: -30 });
    }
    if (between(t, 1700, 3700)) {
      marks.push({
        kind: 'arrow',
        from: [-0.2, 0.8, 0.6],
        to: [0.45, 1.5, 0.55],
        tone: 'accent',
        text: '順繩慢慢送回',
      });
    }
    return marks;
  },
};

export default highLowChop;
