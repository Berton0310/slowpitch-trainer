// 啞鈴深蹲的 2D 示範。時間和 public/motion/db-squat/timeline.json 的階段對齊：
// 0–300 預備、300–2300 蹲下（2 秒）、2300–2700 蹲到底、2700–3600 用力站起、3600–4000 預備。
// 動作內容照 exercises.json 的 steps：雙腳與肩同寬、啞鈴垂在兩側、屁股往後坐到大腿平行、腳跟全程踩地。
import { add, solvePose, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

/** 腳的位置整組不動：與肩同寬（肩膀在 x = ±0.19），腳尖微微朝外 */
const FOOT_L: Vec = [-0.2, 0.08, 0];
const FOOT_R: Vec = [0.2, 0.08, 0];

/** 啞鈴垂在身體兩側：手在肩膀正下方、稍微往外，手臂幾乎伸直（0.52 < 臂長 0.56） */
const HAND_X = 0.3;
const HAND_DROP = 0.52;

/** 給骨盆和彎腰角度，算出兩隻手垂吊啞鈴的世界座標 */
function holdAtSides(base: Pose): Pose {
  const j = solvePose(base);
  return withPose(base, {
    handL: [-HAND_X, j.shoulderL[1] - HAND_DROP, j.shoulderL[2]],
    handR: [HAND_X, j.shoulderR[1] - HAND_DROP, j.shoulderR[2]],
  });
}

const baseStand: Pose = {
  pelvis: [0, 0.95, 0],
  twist: 0,
  lean: 0,
  bend: 0.05,
  shrug: 0,
  handL: [0, 0, 0],
  handR: [0, 0, 0],
  footL: FOOT_L,
  footR: FOOT_R,
};

/** 起點：站直（膝蓋不鎖死），啞鈴垂在兩側 */
const stand = holdAtSides(baseStand);

/** 最低點：屁股往後往下坐，大腿約和地面平行、小腿前傾約 25 度、胸口挺直（上半身前傾約 30 度） */
const bottom = holdAtSides(withPose(baseStand, { pelvis: [0, 0.47, -0.26], bend: 0.55 }));

const correct: Keyframe[] = [
  { t: 0, pose: stand },
  { t: 300, pose: stand },
  { t: 2300, pose: bottom },
  { t: 2700, pose: bottom },
  { t: 3600, pose: stand },
  { t: 4000, pose: stand },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

/** 啞鈴：握把順著前後方向（手心相對），兩端各一片圓槓片 */
function dumbbell(hand: Vec) {
  const grip = 0.07;
  const plate = 0.04;
  return [
    { kind: 'rod' as const, a: add(hand, [0, 0, -grip]), b: add(hand, [0, 0, grip]), r: 0.016, depth: 0.01 },
    { kind: 'rod' as const, a: add(hand, [0, 0, grip]), b: add(hand, [0, 0, grip + plate]), r: 0.06, depth: 0.01 },
    { kind: 'rod' as const, a: add(hand, [0, 0, -grip - plate]), b: add(hand, [0, 0, -grip]), r: 0.06, depth: 0.01 },
  ];
}

const dbSquat: Rig = {
  durationMs: 4000,
  views: [
    { id: 'side', yaw: 75, pitch: 12 },
    { id: 'front', yaw: 0, pitch: 6 },
  ],
  correct,
  handSpace: 'world',
  boxes: [],
  props: ({ joints }) => [...dumbbell(joints.handL), ...dumbbell(joints.handR)],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const hips = joints.pelvis;

    if (between(t, 300, 2300)) {
      // 畫在屁股後面，跟著屁股往下往後
      marks.push({
        kind: 'arrow',
        from: add(hips, [0.08, 0.1, -0.2]),
        to: add(hips, [0.08, -0.14, -0.5]),
        tone: 'accent',
        text: '屁股往後坐',
      });
    }
    if (between(t, 2700, 3600)) {
      marks.push({
        kind: 'arrow',
        from: add(hips, [0.08, -0.02, -0.32]),
        to: add(hips, [0.08, 0.38, -0.32]),
        tone: 'accent',
        text: '用力站起',
      });
    }
    if (between(t, 300, 3600)) {
      // 背和胸口挺直：從屁股沿著上半身往上延伸
      const back = add(joints.head, [0, 0, 0]);
      marks.push({ kind: 'line', from: hips, to: add(back, [0, 0.0, 0]), tone: 'good', dashed: true });
    }
    if (between(t, 1500, 3200)) {
      marks.push({ kind: 'label', at: add(joints.ankleR, [0.06, -0.08, -0.12]), text: '腳跟踩地', tone: 'good' });
    }
    return marks;
  },
};

export default dbSquat;
