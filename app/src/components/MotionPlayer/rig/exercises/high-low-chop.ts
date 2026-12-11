// 滑輪高到低斜斬的 2D 示範（右投／右打側）。時間和 public/motion/high-low-chop/timeline.json 的階段對齊：
// 0–400 預備、400–1100 由高往低斜斬、1100–1700 拉到另一側大腿外側停一下、1700–3700 花 2 秒送回高處、3700–4000 預備。
// 人偶面向鏡頭（+z），所以畫面左側（-x，skeleton.ts 裡的 *L）才是人偶真正的右手邊；後腳（人偶右腳）為 footL、前腳為 footR。
// 重點：後腳（靠機器那隻）蹬轉、腳跟離地；骨盆先轉、胸口和雙手跟上；身體從站直往前下方壓，前腳吃重。
import { add, mid, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

/** 滑輪調到最高，在畫面左側（人偶右手邊）約一步遠 */
const PULLEY: Vec = [-0.85, 2.05, 0.3];

/** 腳掌長度（腳踝到腳尖） */
const FOOT = 0.18;
/** 後腳（人偶右腳，對應 skeleton.ts 的 footL）腳尖固定的位置：蹬轉時腳尖不動、腳跟抬起、腳掌繞著腳尖轉 */
const PIVOT: Vec = [-0.35, 0.02, -0.07];

/** 後腳（人偶右腳，對應 footL）：phi＝腳尖朝向（弧度，+ 朝畫面右側、- 朝畫面左側）、lift＝腳跟抬高幾公尺。腳尖固定在 PIVOT。 */
function backFoot(phi: number, lift: number): Pick<Pose, 'footL' | 'toeL' | 'kneePoleL'> {
  const ankleY = 0.08 + lift;
  const h = Math.sqrt(Math.max(0, FOOT * FOOT - (ankleY - PIVOT[1]) ** 2));
  const off: Vec = [h * Math.sin(phi), PIVOT[1] - ankleY, h * Math.cos(phi)];
  return {
    footL: [PIVOT[0] - off[0], ankleY, PIVOT[2] - off[2]],
    toeL: off,
    kneePoleL: [Math.sin(phi), 0, Math.cos(phi)],
  };
}

/** 雙手握同一個把手：center 是兩手中心（跟著上半身轉的座標） */
const grip = (x: number, y: number, z: number): Pick<Pose, 'handL' | 'handR'> => ({
  handL: [x - 0.03, y, z],
  handR: [x + 0.03, y, z],
});

/** 起點：側身站，靠機器那隻腳的腳尖轉開，身體轉向機器、雙臂維持長槓桿（手肘 ≥ 139°）往斜上方握住把手 */
const start: Pose = {
  pelvis: [-0.06, 0.88, -0.06],
  twist: -0.6,
  hipTwist: -0.3,
  lean: -0.12,
  bend: 0.05,
  shrug: 0,
  ...grip(-0.04, 0.81, 0.39),
  footR: [0.24, 0.08, 0.15],
  ...backFoot(-0.9, 0),
};

/** 斜斬到一半：骨盆已經先轉過去，胸口剛跟上，雙臂維持長槓桿在身體前方畫弧（手肘約 142°） */
const hipsFirst = withPose(start, {
  pelvis: [0, 0.84, 0],
  twist: -0.15,
  hipTwist: 0.5,
  lean: 0,
  bend: 0.22,
  ...grip(0, 0.54, 0.505),
  ...backFoot(-0.1, 0.07),
});

/** 拉到底：身體適度前傾、轉向另一側，雙手在另一側大腿外側（手肘 ≥ 147°），後腳跟抬起 */
const chopped = withPose(start, {
  pelvis: [0.1, 0.82, 0.1],
  twist: 0.7,
  hipTwist: 0.7,
  lean: 0.1,
  bend: 0.32,
  ...grip(0.02, 0.19, 0.44),
  ...backFoot(0.5, 0.11),
});

/** 回程中段（2700 ms）：雙手維持伸遠走外弧送回，避免直線穿過胸前變成彎舉（全程手肘 ≥ 130°） */
const returnMid = withPose(start, {
  pelvis: [0.02, 0.85, 0.02],
  twist: 0.05,
  hipTwist: 0.2,
  lean: -0.01,
  bend: 0.18,
  ...grip(-0.01, 0.52, 0.515),
  ...backFoot(-0.2, 0.055),
});

const correct: Keyframe[] = [
  { t: 0, pose: start },
  { t: 400, pose: start },
  { t: 750, pose: hipsFirst, ease: 'linear' },
  { t: 1100, pose: chopped, ease: 'linear' },
  { t: 1700, pose: chopped },
  { t: 2700, pose: returnMid, ease: 'linear' },
  { t: 3700, pose: start, ease: 'linear' },
  { t: 4000, pose: start },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const highLowChop: Rig = {
  durationMs: 4000,
  views: [
    { id: 'angle', yaw: 30, pitch: 18 },
    { id: 'front', yaw: 0, pitch: 8 },
  ],
  correct,
  boxes: [
    // 滑輪機：底座、立柱、最高處的滑輪座
    { center: [-1.0, 0.03, 0.3], size: [0.5, 0.06, 0.62] },
    { center: [-1.0, 1.15, 0.3], size: [0.18, 2.3, 0.2] },
    { center: [-0.895, 2.05, 0.3], size: [0.06, 0.13, 0.11], material: 'accent' },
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
        from: [-0.45, 1.5, 0.55],
        to: [0.2, 0.8, 0.6],
        tone: 'accent',
        text: '由高往低斜拉',
      });
    }
    if (between(t, 650, 1700)) {
      marks.push({ kind: 'label', at: joints.ankleL, text: '後腳蹬轉', tone: 'good', dx: -130, dy: -30 });
    }
    if (between(t, 400, 1100)) {
      marks.push({ kind: 'label', at: joints.chest, text: '骨盆胸口轉', tone: 'good', dx: -160, dy: -30 });
    }
    if (between(t, 1700, 3700)) {
      marks.push({
        kind: 'arrow',
        from: [0.12, 1.8, 0.16],
        to: [-0.34, 2.1, 0.16],
        tone: 'accent',
        text: '順繩慢慢送回',
        dx: 95,
        dy: -22,
      });
    }
    return marks;
  },
};

export default highLowChop;
