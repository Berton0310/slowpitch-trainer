// 滑輪水平轉體的 2D 示範（右打視角）。時間和 public/motion/cable-rotation/timeline.json 的階段對齊：
// 0–400 預備、400–1000 快速拉過身體前方、1000–1600 拉到底停一下、1600–3600 花 2 秒放回、3600–4000 預備。
// 人偶面向鏡頭（+z），所以畫面左側（-x）才是人偶真正的右手邊（skeleton.ts 裡的 *L 欄位），右打時後腳為 footL、前腳為 footR。
// 重點：由屁股帶頭（hipTwist 先轉完）、胸口和雙手再跟上；後腳（靠機器那隻，人偶右腳）腳跟離地、腳尖不動地轉。
import { add, mid, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

/** 滑輪在胸口高度、畫面左側（人偶右手邊）約一步遠，稍微在人的前面 */
const PULLEY: Vec = [-0.85, 1.27, 0.3];

/** 腳掌長度（腳踝到腳尖） */
const FOOT = 0.18;
/** 後腳（人偶右腳，對應 skeleton.ts 的 footL）轉動時腳尖固定的位置：腳尖不動、腳跟抬起、腳掌繞著腳尖轉 */
const PIVOT: Vec = [-0.31, 0.02, 0.04];

/**
 * 後腳（人偶右腳，對應 footL）：phi＝腳尖朝向（弧度，+ 朝畫面右側、- 朝畫面左側），lift＝腳跟抬高幾公尺。
 * 腳尖固定在 PIVOT，腳踝從腳尖往後推出來。
 */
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

/** 雙手握在同一個把手上，放在身體前面 */
const grip = (y: number, z: number): Pick<Pose, 'handL' | 'handR'> => ({
  handL: [-0.04, y, z],
  handR: [0.04, y, z],
});

/** 起點：側身站、膝蓋微彎，身體先轉向機器那邊（畫面左側／人偶右後方），雙手伸向把手（像右打蓄力） */
const start: Pose = {
  pelvis: [-0.04, 0.88, -0.02],
  twist: -0.8,
  hipTwist: -0.35,
  lean: 0,
  bend: 0.12,
  shrug: 0,
  ...grip(0.45, 0.48),
  footR: [0.24, 0.08, 0.1],
  ...backFoot(-0.5, 0),
};

/** 用力到一半：屁股已經幾乎轉完，胸口才剛開始，雙手還留在後面 */
const hipsFirst = withPose(start, {
  pelvis: [0, 0.88, 0],
  twist: -0.35,
  hipTwist: 0.55,
  ...grip(0.45, 0.5),
  ...backFoot(0.3, 0.07),
});

/** 拉到底：屁股和胸口都轉向另一邊（畫面右側／人偶左前方），雙手在身體前方偏右，後腳跟抬起 */
const pulled = withPose(start, {
  pelvis: [0.05, 0.87, 0.02],
  twist: 0.9,
  hipTwist: 0.75,
  ...grip(0.45, 0.5),
  ...backFoot(0.6, 0.1),
});

const correct: Keyframe[] = [
  { t: 0, pose: start },
  { t: 400, pose: start },
  { t: 700, pose: hipsFirst, ease: 'linear' },
  { t: 1000, pose: pulled, ease: 'linear' },
  { t: 1600, pose: pulled },
  { t: 3600, pose: start },
  { t: 4000, pose: start },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const cableRotation: Rig = {
  durationMs: 4000,
  views: [
    { id: 'front', yaw: 0, pitch: 14 },
    { id: 'angle', yaw: 32, pitch: 28 },
  ],
  correct,
  boxes: [
    // 滑輪機：底座、立柱、滑輪座
    { center: [-1.0, 0.03, 0.3], size: [0.5, 0.06, 0.62] },
    { center: [-1.0, 1.08, 0.3], size: [0.18, 2.1, 0.2] },
    { center: [-0.895, 1.27, 0.3], size: [0.06, 0.13, 0.11], material: 'accent' },
  ],
  props: ({ joints }) => {
    const grab = mid(joints.handL, joints.handR);
    // 把手橫在兩手之間，比兩手各再長一點
    const half: Vec = [(joints.handR[0] - joints.handL[0]) * 0.85, (joints.handR[1] - joints.handL[1]) * 0.85, (joints.handR[2] - joints.handL[2]) * 0.85];
    return [
      { kind: 'cable', from: PULLEY, to: grab, wheel: true },
      { kind: 'rod', a: add(grab, [-half[0], -half[1], -half[2]]), b: add(grab, half), r: 0.025, depth: 0.01 },
    ];
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];

    if (between(t, 400, 1600)) {
      // 畫在手的下方，指出把手拉過去的方向
      marks.push({
        kind: 'arrow',
        from: [-0.4, 0.62, 0.6],
        to: [0.5, 0.62, 0.6],
        tone: 'accent',
        text: '雙手拉過前方',
        dx: -120,
        dy: 95,
      });
    }
    if (between(t, 400, 1000)) {
      marks.push({ kind: 'label', at: joints.chest, text: '屁股先轉', tone: 'good', dx: -150, dy: -40 });
    }
    if (between(t, 700, 1600)) {
      marks.push({ kind: 'label', at: add(joints.ankleL, [0, 0.0, 0]), text: '腳跟離地', tone: 'good', dx: -130, dy: -30 });
    }
    if (between(t, 1600, 3600)) {
      marks.push({
        kind: 'arrow',
        from: [0.4, 0.62, 0.6],
        to: [-0.4, 0.62, 0.6],
        tone: 'accent',
        text: '慢慢放回',
        dy: 50,
      });
    }
    return marks;
  },
};

export default cableRotation;
