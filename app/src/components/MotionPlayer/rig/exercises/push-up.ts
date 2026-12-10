// 伏地挺身的 2D 示範。時間和 public/motion/push-up/timeline.json 的階段對齊：
// 0–300 預備（手臂撐直）、300–2300 往下（2 秒）、2300–2500 胸口快碰地、2500–3300 推起、3300–3600 預備。
// 身體從腳尖到頭是一直線，以腳踝為支點整根轉：bend 接近 90 度＝趴平，頭朝 +z。
// 雙手固定撐在地上（世界座標），手肘往斜後方收，和身體約 45 度。
import { add, scale, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

const ANKLE_Z = -0.7;
const ANKLE_Y = 0.1;
/** 腿伸直的髖到腳踝距離（含 x 差 0.02 後實距 ≈ 0.8887 < 0.8896，膝屈約 6.1°，打直且不抖動） */
const LEG = 0.8885;
/** 雙手：比肩膀稍寬、在最低點前臂接近垂直且手肘往斜後方約 43–45° 的支撐點 */
const HAND_X = 0.36;
const HAND_Z = 0.49;
const HAND_Y = 0.03;

/** 身體和地面的夾角：最上面約 19°（手臂撐直），最下面約 3°（胸口快碰地） */
const ANGLE_TOP = 0.335;
const ANGLE_BOTTOM = 0.05;

/** k = 0 最上面、1 最下面 */
function poseFor(k: number): Pose {
  const angle = ANGLE_TOP + (ANGLE_BOTTOM - ANGLE_TOP) * k;
  const along: Vec = [0, Math.sin(angle), Math.cos(angle)];
  const pelvis = add([0, ANKLE_Y, ANKLE_Z], scale(along, LEG));
  return {
    pelvis,
    twist: 0,
    lean: 0,
    bend: Math.PI / 2 - angle,
    shrug: 0,
    handL: [-HAND_X, HAND_Y, HAND_Z],
    handR: [HAND_X, HAND_Y, HAND_Z],
    // 上半身座標：往外、往腳的方向（-y）、往背的方向（-z，世界 +y），讓最低點手肘立在手腕正上方
    elbowPoleL: [-0.45, -0.45, -0.8],
    elbowPoleR: [0.45, -0.45, -0.8],
    footL: [-0.12, ANKLE_Y, ANKLE_Z],
    footR: [0.12, ANKLE_Y, ANKLE_Z],
    // 用腳尖撐地
    toeL: [-0.01, -0.08, 0.1],
    toeR: [0.01, -0.08, 0.1],
    kneePoleL: [0, -1, 0],
    kneePoleR: [0, -1, 0],
  };
}

const smooth = (k: number) => k * k * (3 - 2 * k);

function sweep(t0: number, t1: number, from: number, to: number, steps: number): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    out.push({ t: Math.round(t0 + (t1 - t0) * k), pose: poseFor(from + (to - from) * smooth(k)), ease: 'linear' });
  }
  return out;
}

const correct: Keyframe[] = [
  { t: 0, pose: poseFor(0) },
  { t: 300, pose: poseFor(0) },
  ...sweep(300, 2300, 0, 1, 12),
  { t: 2500, pose: poseFor(1), ease: 'linear' },
  ...sweep(2500, 3300, 1, 0, 8),
  { t: 3600, pose: poseFor(0), ease: 'linear' },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const pushUp: Rig = {
  durationMs: 3600,
  views: [
    { id: 'side', yaw: 90, pitch: 10 },
    { id: 'angle', yaw: 40, pitch: 22 },
  ],
  // 趴著的人很寬，放大一點、對準身體中段
  frame: { focus: [0, 0.32, 0.1], zoom: 1.15 },
  correct,
  handSpace: 'world',
  boxes: [
    // 地墊（加長加寬以完整涵蓋最低點頭頂 z ≈ 1.00、腳跟 z ≈ -0.76 與雙手 x = ±0.36）
    { center: [0, 0.005, 0.12], size: [0.88, 0.01, 2.0], material: 'pad' },
  ],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    // 身體一直線：腳尖到頭頂（標籤往骨盆後方偏移，避免與前方推起箭頭重疊）
    const dir: Vec = [joints.head[0] - joints.ankleR[0], joints.head[1] - joints.ankleR[1], joints.head[2] - joints.ankleR[2]];
    marks.push({ kind: 'line', from: add(joints.ankleR, [0.16, 0.05, 0]), to: add(joints.head, add(scale(dir, 0.08), [0.16, 0.05, 0])), tone: 'good', dashed: true });
    marks.push({ kind: 'label', at: add(joints.pelvis, [-0.12, 0.34, -0.25]), text: '身體一直線', tone: 'good' });

    const at = add(joints.chest, [-0.28, 0.18, 0.16]);
    if (between(t, 300, 2300)) {
      marks.push({ kind: 'arrow', from: add(at, [0, 0.22, 0]), to: add(at, [0, -0.02, 0]), tone: 'accent', text: '2 秒往下', dy: -175 });
    }
    if (between(t, 2500, 3300)) {
      marks.push({ kind: 'arrow', from: add(at, [0, -0.02, 0]), to: add(at, [0, 0.22, 0]), tone: 'accent', text: '推開地板' });
    }
    return marks;
  },
};

export default pushUp;
