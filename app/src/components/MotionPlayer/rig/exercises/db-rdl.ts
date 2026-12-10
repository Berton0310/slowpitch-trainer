// 啞鈴羅馬尼亞硬舉的 2D 示範。時間和 public/motion/db-rdl/timeline.json 的階段對齊：
// 0–300 預備、300–3300 屁股往後推（3 秒）、3300–3700 停在最低點、3700–4900 用力站起、4900–5200 預備。
// 動作內容照 exercises.json 的 steps：膝蓋微彎且整組同一角度、屁股往後推、背平直、啞鈴貼著大腿滑到膝蓋下方、站直不後仰。
import { add, poseAt, solvePose, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

/** 腳的位置整組不動：與髖同寬（髖在 x = ±0.10） */
const FOOT_X = 0.13;
const FOOT_L: Vec = [-FOOT_X, 0.08, 0];
const FOOT_R: Vec = [FOOT_X, 0.08, 0];

/**
 * 膝蓋微彎的「髖到腳踝距離」：大腿 0.45、小腿 0.44，距離 0.867 時膝蓋彎約 26 度。
 * 髖往後推時照這個距離算骨盆高度，整個動作膝蓋角度就維持不變，
 * 而且小腿從頭到尾大致垂直（髖後推 22 公分時，小腿剛好從微微前傾轉到垂直）。
 */
const HIP_TO_ANKLE = 0.867;
function pelvisAt(z: number): Vec {
  const dx = FOOT_X - 0.1;
  return [0, 0.08 + Math.sqrt(HIP_TO_ANKLE ** 2 - dx ** 2 - z ** 2), z];
}

/**
 * 啞鈴一直走在大腿和小腿前面一個啞鈴的距離（z = 0.13，貼著腿但不穿過），
 * 手臂幾乎伸直（長度 0.53 < 臂長 0.56），高度由肩膀位置算出來。
 */
const HAND_X = 0.17;
const HAND_Z = 0.13;
const ARM = 0.53;
function holdInFront(base: Pose): Pose {
  const j = solvePose(base);
  const y = (shoulder: Vec) => shoulder[1] - Math.sqrt(ARM ** 2 - (shoulder[2] - HAND_Z) ** 2);
  return withPose(base, {
    handL: [-HAND_X, y(j.shoulderL), HAND_Z],
    handR: [HAND_X, y(j.shoulderR), HAND_Z],
  });
}

const baseStand: Pose = {
  pelvis: pelvisAt(0),
  twist: 0,
  lean: 0,
  bend: 0.04,
  shrug: 0,
  handL: [0, 0, 0],
  handR: [0, 0, 0],
  footL: FOOT_L,
  footR: FOOT_R,
};

/** 起點：站直、膝蓋微彎，啞鈴放在大腿前面 */
const stand = holdInFront(baseStand);

/** 最低點：屁股往後推約 22 公分、上半身前倒到接近水平，啞鈴滑到膝蓋下方 */
const bottom = holdInFront(withPose(baseStand, { pelvis: pelvisAt(-0.22), bend: 1.45 }));

/**
 * 從 from 慢慢變到 to（緩入緩出），每 100 毫秒取一格、啞鈴的高度跟著肩膀重算，
 * 這樣中間手臂不會被拉長，啞鈴一路貼在腿前面。
 */
function segment(from: Pose, to: Pose, t0: number, t1: number): Keyframe[] {
  const frames: Keyframe[] = [];
  const n = Math.round((t1 - t0) / 100);
  for (let i = 1; i <= n; i++) {
    const pose = poseAt([{ t: 0, pose: from }, { t: 1, pose: to }], i / n);
    frames.push({ t: t0 + ((t1 - t0) * i) / n, pose: holdInFront(pose), ease: 'linear' });
  }
  return frames;
}

const correct: Keyframe[] = [
  { t: 0, pose: stand },
  { t: 300, pose: stand },
  ...segment(stand, bottom, 300, 3300),
  { t: 3700, pose: bottom },
  ...segment(bottom, stand, 3700, 4900),
  { t: 5200, pose: stand },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

/** 啞鈴：握把橫在手上（左右方向），兩端各一片槓片 */
function dumbbell(hand: Vec) {
  const grip = 0.07;
  const plate = 0.04;
  return [
    { kind: 'rod' as const, a: add(hand, [-grip, 0, 0]), b: add(hand, [grip, 0, 0]), r: 0.016, depth: 0.01 },
    { kind: 'rod' as const, a: add(hand, [grip, 0, 0]), b: add(hand, [grip + plate, 0, 0]), r: 0.06, depth: 0.01 },
    { kind: 'rod' as const, a: add(hand, [-grip - plate, 0, 0]), b: add(hand, [-grip, 0, 0]), r: 0.06, depth: 0.01 },
  ];
}

const dbRdl: Rig = {
  durationMs: 5200,
  views: [
    { id: 'side', yaw: 80, pitch: 12 },
    { id: 'front', yaw: 0, pitch: 6 },
  ],
  correct,
  handSpace: 'world',
  boxes: [],
  props: ({ joints }) => [...dumbbell(joints.handL), ...dumbbell(joints.handR)],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const hips = joints.pelvis;

    if (between(t, 300, 3300)) {
      // 屁股後面畫一支往後的箭頭
      marks.push({
        kind: 'arrow',
        from: add(hips, [0.1, 0.02, -0.1]),
        to: add(hips, [0.1, 0.02, -0.32]),
        tone: 'accent',
        text: '屁股往後推',
      });
    }
    if (between(t, 3700, 4900)) {
      marks.push({
        kind: 'arrow',
        from: add(hips, [0.1, 0.02, -0.32]),
        to: add(hips, [0.1, 0.02, -0.1]),
        tone: 'accent',
        text: '屁股往前夾',
      });
    }
    if (between(t, 300, 4900)) {
      // 背打直：從屁股沿著上半身延伸到頭頂上面一點
      const dir: Vec = [joints.head[0] - hips[0], joints.head[1] - hips[1], joints.head[2] - hips[2]];
      marks.push({ kind: 'line', from: hips, to: add(joints.head, [dir[0] * 0.25, dir[1] * 0.25, dir[2] * 0.25]), tone: 'good', dashed: true });
      marks.push({ kind: 'label', at: add(joints.head, [0, 0.2, 0.08]), text: '背打直', tone: 'good' });
    }
    return marks;
  },
};

export default dbRdl;
