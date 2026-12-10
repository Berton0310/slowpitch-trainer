// 啞鈴鎚式彎舉的 2D 示範。時間和 public/motion/hammer-curl/timeline.json 的階段對齊：
// 0–300 預備、300–1100 彎肘舉起、1100–1600 頂端停一下、1600–3400 2 秒慢慢放下、3400–3800 預備。
// 上臂固定貼在身體兩側，靠彎曲手肘把啞鈴舉到肩膀前側，掌心全程相對（中立握）。
import { add, dot, normalize, scale, sub, BODY, type Keyframe, type Pose, type Vec } from '../skeleton';
import { dumbbell } from '../gear';
import type { Mark, Rig } from '../types';

const PELVIS: Vec = [0, 0.93, 0];

/** 上臂方向固定微向外、微往前，手肘夾在身體兩側 */
const UPPER: Vec = [0.06, -1, 0.04];
/** 前臂方向：底部微彎 → 頂端舉到肩膀前側 */
const FORE_BOTTOM: Vec = [0, -0.96, 0.28];
const FORE_TOP: Vec = [0, 0.86, 0.51];

const lerp3 = (a: Vec, b: Vec, k: number): Vec =>
  normalize([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);

function arm(side: 1 | -1, u: Vec, f: Vec): { hand: Vec; pole: Vec } {
  const mirror = (v: Vec): Vec => [v[0] * side, v[1], v[2]];
  const shoulder: Vec = [side * BODY.shoulderHalf, BODY.shoulderY, 0];
  const elbowOffset = scale(mirror(normalize(u)), BODY.upperArm);
  const hand = add(add(shoulder, elbowOffset), scale(mirror(normalize(f)), BODY.forearm));
  const n = normalize(sub(hand, shoulder));
  const off = sub(elbowOffset, scale(n, dot(elbowOffset, n)));
  const pole = add(off, mirror([0.002, -0.005, -0.005]));
  return { hand, pole };
}

/** k = 0 底部微彎、1 舉到肩膀前側 */
function poseFor(k: number): Pose {
  const f = lerp3(FORE_BOTTOM, FORE_TOP, k);
  const l = arm(-1, UPPER, f);
  const r = arm(1, UPPER, f);
  return {
    pelvis: PELVIS,
    twist: 0,
    lean: 0,
    bend: 0,
    shrug: 0,
    handL: l.hand,
    handR: r.hand,
    elbowPoleL: l.pole,
    elbowPoleR: r.pole,
    footL: [-0.16, 0.08, 0],
    footR: [0.16, 0.08, 0],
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
  ...sweep(300, 1100, 0, 1, 10),
  { t: 1600, pose: poseFor(1), ease: 'linear' },
  ...sweep(1600, 3400, 1, 0, 14),
  { t: 3800, pose: poseFor(0), ease: 'linear' },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const hammerCurl: Rig = {
  durationMs: 3800,
  views: [
    { id: 'angle', yaw: 40, pitch: 12 },
    { id: 'side', yaw: 90, pitch: 6 },
  ],
  correct,
  boxes: [],
  props: ({ joints }) => {
    const hammerAxis = (elbow: Vec, hand: Vec): Vec => {
      const dir = normalize(sub(hand, elbow));
      return [0, -dir[2], dir[1]];
    };
    return [
      ...dumbbell(joints.handL, hammerAxis(joints.elbowL, joints.handL)),
      ...dumbbell(joints.handR, hammerAxis(joints.elbowR, joints.handR)),
    ];
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const low: Vec = [0.28, 0.90, 0.20];
    const high: Vec = [0.28, 1.34, 0.24];
    if (between(t, 300, 3400)) {
      marks.push({ kind: 'label', at: add(joints.elbowR, [0.06, -0.02, -0.08]), text: '手肘夾兩側', tone: 'good', dy: 30 });
    }
    if (between(t, 300, 1100)) {
      marks.push({ kind: 'arrow', from: low, to: high, tone: 'accent', text: '彎肘舉起' });
    }
    if (between(t, 1100, 1600)) {
      marks.push({ kind: 'label', at: add(joints.handR, [0.06, 0.08, 0.08]), text: '頂端停一下', tone: 'good', dy: -32 });
    }
    if (between(t, 1600, 3400)) {
      marks.push({ kind: 'arrow', from: high, to: low, tone: 'accent', text: '2 秒放下' });
    }
    return marks;
  },
};

export default hammerCurl;
