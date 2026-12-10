// 啞鈴側平舉的 2D 示範。時間和 public/motion/db-lateral-raise/timeline.json 的階段對齊：
// 0–300 預備（啞鈴垂在身體兩側）、300–1300 舉到肩膀高度（1 秒）、1300–2300 停住（1 秒）、2300–4300 慢慢放下（2 秒）、4300–4600 預備。
// 手肘微彎固定，手往兩側「推開」；最高點手肘比手腕高一點點，肩膀不聳。
import { add, dot, normalize, scale, sub, BODY, type Keyframe, type Pose, type Vec } from '../skeleton';
import { dumbbell } from '../gear';
import type { Mark, Rig } from '../types';

type ArmDirs = { u: Vec; f: Vec };

const DOWN: ArmDirs = { u: [0.2, -1, 0.06], f: [0.12, -1, 0.2] };
const UP: ArmDirs = { u: [1, 0, 0.12], f: [1, -0.14, 0.3] };

const lerp3 = (a: Vec, b: Vec, k: number): Vec => normalize([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);

function arm(side: 1 | -1, u: Vec, f: Vec): { hand: Vec; pole: Vec } {
  const mirror = (v: Vec): Vec => [v[0] * side, v[1], v[2]];
  const shoulder: Vec = [side * BODY.shoulderHalf, BODY.shoulderY, 0];
  const elbowOffset = scale(mirror(normalize(u)), BODY.upperArm);
  const hand = add(add(shoulder, elbowOffset), scale(mirror(normalize(f)), BODY.forearm));
  const n = normalize(sub(hand, shoulder));
  // 手肘往後、往上一點：極點用手肘偏離「肩→手」直線的方向，再往後補一點，免得伸直時方向不定
  const off = sub(elbowOffset, scale(n, dot(elbowOffset, n)));
  const pole = add(off, [0, 0.02, -0.04]);
  return { hand, pole };
}

/** k = 0 放下、1 舉到肩高 */
function poseFor(k: number): Pose {
  const u = lerp3(DOWN.u, UP.u, k);
  const f = lerp3(DOWN.f, UP.f, k);
  const l = arm(-1, u, f);
  const r = arm(1, u, f);
  return {
    pelvis: [0, 0.93, 0],
    twist: 0,
    lean: 0,
    bend: 0.04,
    shrug: 0,
    handL: l.hand,
    handR: r.hand,
    elbowPoleL: l.pole,
    elbowPoleR: r.pole,
    footL: [-0.17, 0.08, -0.03],
    footR: [0.17, 0.08, -0.03],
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
  { t: 2300, pose: poseFor(1), ease: 'linear' },
  ...sweep(2300, 4300, 1, 0, 14),
  { t: 4600, pose: poseFor(0), ease: 'linear' },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const dbLateralRaise: Rig = {
  durationMs: 4600,
  views: [
    { id: 'front', yaw: 0, pitch: 8 },
    { id: 'angle', yaw: 32, pitch: 14 },
  ],
  correct,
  boxes: [],
  // 中立握：握把前後方向
  props: ({ joints }) => [...dumbbell(joints.handL, [0, 0, 1]), ...dumbbell(joints.handR, [0, 0, 1])],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const s = joints.shoulderR;
    const low = add(s, [0.36, -0.5, 0.05]);
    const high = add(s, [0.66, -0.06, 0.05]);
    if (between(t, 300, 1300)) {
      marks.push({ kind: 'arrow', from: low, to: high, tone: 'accent', text: '往兩邊推開' });
    }
    if (between(t, 1300, 2300)) {
      marks.push({ kind: 'line', from: add(joints.handL, [-0.1, 0, 0]), to: add(joints.handR, [0.1, 0, 0]), tone: 'good', dashed: true });
      marks.push({ kind: 'label', at: add(joints.head, [0, 0.22, 0]), text: '和肩同高', tone: 'good' });
      marks.push({ kind: 'label', at: joints.neck, text: '肩膀不聳', tone: 'good', dy: 90 });
    }
    if (between(t, 2300, 4300)) {
      marks.push({ kind: 'arrow', from: high, to: low, tone: 'accent', text: '2 秒放下' });
    }
    return marks;
  },
};

export default dbLateralRaise;
