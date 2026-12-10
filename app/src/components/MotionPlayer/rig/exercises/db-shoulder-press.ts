// 坐姿啞鈴肩推的 2D 示範。時間和 public/motion/db-shoulder-press/timeline.json 的階段對齊：
// 0–300 預備（啞鈴在耳朵高度）、300–1300 推起（1 秒）、1300–1500 頭頂停一下、1500–3500 慢慢放下（2 秒）、3500–3800 預備。
// 坐在平椅尾端、背打直不後仰。手臂用「上臂方向＋前臂方向」描述（右手，左手鏡射）：
// 最下面手肘在手腕正下方、稍微往前；最上面手臂接近伸直，兩顆啞鈴靠近。
import { add, dot, normalize, scale, sub, BODY, type Keyframe, type Pose, type Vec } from '../skeleton';
import { dumbbell, flatBench } from '../gear';
import type { Mark, Rig } from '../types';

type ArmDirs = { u: Vec; f: Vec };

const BOTTOM: ArmDirs = { u: [0.86, -0.3, 0.36], f: [-0.1, 1, 0.02] };
const TOP: ArmDirs = { u: [0.3, 1, 0.06], f: [-0.12, 1, 0.02] };

const lerp3 = (a: Vec, b: Vec, k: number): Vec => normalize([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);

function arm(side: 1 | -1, u: Vec, f: Vec): { hand: Vec; pole: Vec } {
  const mirror = (v: Vec): Vec => [v[0] * side, v[1], v[2]];
  const shoulder: Vec = [side * BODY.shoulderHalf, BODY.shoulderY, 0];
  const elbowOffset = scale(mirror(normalize(u)), BODY.upperArm);
  const hand = add(add(shoulder, elbowOffset), scale(mirror(normalize(f)), BODY.forearm));
  const n = normalize(sub(hand, shoulder));
  const pole = sub(elbowOffset, scale(n, dot(elbowOffset, n)));
  return { hand, pole };
}

/** k = 0 最下面、1 最上面 */
function poseFor(k: number): Pose {
  const u = lerp3(BOTTOM.u, TOP.u, k);
  const f = lerp3(BOTTOM.f, TOP.f, k);
  const l = arm(-1, u, f);
  const r = arm(1, u, f);
  return {
    // 坐在椅面（高 0.45）上
    pelvis: [0, 0.55, -0.05],
    twist: 0,
    lean: 0,
    bend: 0,
    shrug: 0,
    handL: l.hand,
    handR: r.hand,
    elbowPoleL: l.pole,
    elbowPoleR: r.pole,
    footL: [-0.25, 0.08, 0.42],
    footR: [0.25, 0.08, 0.42],
    kneePoleL: [-0.2, 0.6, 1],
    kneePoleR: [0.2, 0.6, 1],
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
  ...sweep(300, 1300, 0, 1, 10),
  { t: 1500, pose: poseFor(1), ease: 'linear' },
  ...sweep(1500, 3500, 1, 0, 14),
  { t: 3800, pose: poseFor(0), ease: 'linear' },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const dbShoulderPress: Rig = {
  durationMs: 3800,
  views: [
    { id: 'angle', yaw: 32, pitch: 12 },
    { id: 'side', yaw: 90, pitch: 6 },
  ],
  correct,
  boxes: flatBench(0.45, -0.85, 0.12),
  props: ({ joints }) => [...dumbbell(joints.handL), ...dumbbell(joints.handR)],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const x = joints.handR[0] + 0.24;
    const z = joints.handR[2] + 0.2;
    const low = joints.head[1] - 0.05;
    const high = joints.head[1] + 0.42;
    if (between(t, 300, 1300)) {
      marks.push({ kind: 'arrow', from: [x, low, z], to: [x, high, z], tone: 'accent', text: '往上推' });
    }
    if (between(t, 1500, 3500)) {
      marks.push({ kind: 'arrow', from: [x, high, z], to: [x, low, z], tone: 'accent', text: '2 秒放下' });
    }
    // 背打直：骨盆到頭頂的垂直線
    marks.push({ kind: 'line', from: add(joints.pelvis, [0, 0, -0.16]), to: add(joints.head, [0, 0.2, -0.16]), tone: 'good', dashed: true });
    marks.push({ kind: 'label', at: add(joints.chest, [0, -0.05, 0]), text: '背不後仰', tone: 'good', dy: 50 });
    return marks;
  },
};

export default dbShoulderPress;
