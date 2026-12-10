// 保加利亞分腿蹲的 2D 示範。時間和 public/motion/split-squat/timeline.json 的階段對齊：
// 0–300 預備、300–2300 後膝蓋直直往下沉（2 秒）、2300–2700 沉到底、2700–3600 用前腳推起、3600–4000 預備。
// 動作內容照 exercises.json 的 steps：後腳腳背放在椅面、前腳跨一大步、身體微前傾背打直、前腳小腿盡量垂直。
// 左腳在前、右腳在後（腳背放在椅子上）。
import { add, solvePose, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

/** 平椅：椅面高 0.45、在人後方；長邊左右向，椅腳在兩端 */
const BENCH_TOP = 0.45;
const BENCH_Z = -0.68;

/** 前腳（左）踩地、後腳（右）腳背放在椅面上，兩隻腳整組不動 */
const FOOT_L: Vec = [-0.1, 0.08, 0.38];
const FOOT_R: Vec = [0.1, BENCH_TOP + 0.05, -0.58];
/** 後腳：腳尖朝後、微微朝下（腳背貼著椅面） */
const TOE_R: Vec = [0, -0.03, -0.15];

/** 啞鈴垂在身體兩側：手在肩膀正下方、稍微往外，手臂幾乎伸直 */
const HAND_X = 0.3;
const HAND_DROP = 0.52;
function holdAtSides(base: Pose): Pose {
  const j = solvePose(base);
  return withPose(base, {
    handL: [-HAND_X, j.shoulderL[1] - HAND_DROP, j.shoulderL[2]],
    handR: [HAND_X, j.shoulderR[1] - HAND_DROP, j.shoulderR[2]],
  });
}

const baseStand: Pose = {
  pelvis: [0, 0.9, 0.1],
  twist: 0,
  lean: 0,
  bend: 0.12,
  shrug: 0,
  handL: [0, 0, 0],
  handR: [0, 0, 0],
  footL: FOOT_L,
  footR: FOOT_R,
  toeR: TOE_R,
  // 前膝蓋朝前；後膝蓋往下（跪向地面）
  kneePoleL: [-0.05, 0, 1],
  kneePoleR: [0.05, -1, 0],
};

/** 起點：前腳站穩、後腳放椅面，身體直立 */
const top = holdAtSides(baseStand);

/** 最低點：後膝蓋直直往下沉，前腳大腿約平行、小腿接近垂直，身體微前傾 */
const bottom = holdAtSides(withPose(baseStand, { pelvis: [0, 0.57, -0.04], bend: 0.3 }));

const correct: Keyframe[] = [
  { t: 0, pose: top },
  { t: 300, pose: top },
  { t: 2300, pose: bottom },
  { t: 2700, pose: bottom },
  { t: 3600, pose: top },
  { t: 4000, pose: top },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

/** 啞鈴：握把順著前後方向，兩端各一片圓槓片 */
function dumbbell(hand: Vec) {
  const grip = 0.07;
  const plate = 0.04;
  return [
    { kind: 'rod' as const, a: add(hand, [0, 0, -grip]), b: add(hand, [0, 0, grip]), r: 0.016, depth: 0.01 },
    { kind: 'rod' as const, a: add(hand, [0, 0, grip]), b: add(hand, [0, 0, grip + plate]), r: 0.06, depth: 0.01 },
    { kind: 'rod' as const, a: add(hand, [0, 0, -grip - plate]), b: add(hand, [0, 0, -grip]), r: 0.06, depth: 0.01 },
  ];
}

const splitSquat: Rig = {
  durationMs: 4000,
  views: [
    { id: 'side', yaw: 75, pitch: 12 },
    { id: 'front', yaw: 0, pitch: 6 },
  ],
  correct,
  handSpace: 'world',
  boxes: [
    // 平椅：椅面（皮革）＋兩端椅腳
    { center: [0, BENCH_TOP - 0.03, BENCH_Z], size: [1.0, 0.06, 0.3], material: 'pad' },
    { center: [-0.42, (BENCH_TOP - 0.06) / 2, BENCH_Z], size: [0.06, BENCH_TOP - 0.06, 0.26] },
    { center: [0.42, (BENCH_TOP - 0.06) / 2, BENCH_Z], size: [0.06, BENCH_TOP - 0.06, 0.26] },
  ],
  props: ({ joints }) => [...dumbbell(joints.handL), ...dumbbell(joints.handR)],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const hips = joints.pelvis;

    if (between(t, 300, 2300)) {
      marks.push({
        kind: 'arrow',
        from: add(hips, [0.12, 0.62, -0.42]),
        to: add(hips, [0.12, 0.34, -0.42]),
        tone: 'accent',
        text: '直直往下沉',
      });
    }
    if (between(t, 2700, 3600)) {
      marks.push({
        kind: 'arrow',
        from: add(hips, [0.12, 0.3, -0.42]),
        to: add(hips, [0.12, 0.62, -0.42]),
        tone: 'accent',
        text: '前腳推起',
      });
    }
    if (between(t, 1200, 3200)) {
      // 前腳小腿垂直參考線：從腳踝往上畫
      marks.push({ kind: 'line', from: add(joints.ankleL, [0, -0.05, 0]), to: add(joints.ankleL, [0, 0.6, 0]), tone: 'good', dashed: true });
      marks.push({ kind: 'label', at: add(joints.ankleL, [0, 0.66, 0.0]), text: '小腿垂直', tone: 'good' });
    }
    return marks;
  },
};

export default splitSquat;
