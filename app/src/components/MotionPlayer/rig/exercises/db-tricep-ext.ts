// 過頭啞鈴三頭伸展的 2D 示範。時間和 public/motion/db-tricep-ext/timeline.json 的階段對齊：
// 0–300 預備（雙手舉啞鈴過頭）、300–2100 2 秒慢慢往後放、2100–2600 底部停一下、2600–3600 伸直推起、3600–4000 預備。
// 上臂夾在耳朵兩側朝上固定，前臂繞過頭後方下放再伸直推回。
import { add, dot, mid, normalize, scale, sub, BODY, type Keyframe, type Pose, type Vec } from '../skeleton';
import { dumbbell } from '../gear';
import type { Mark, Rig } from '../types';

const PELVIS: Vec = [0, 0.93, 0];

/** 上臂朝上並微微朝後，手肘夾靠近耳朵 */
const UPPER: Vec = [-0.14, 0.975, -0.17];
/** 前臂由頭頂正上方下放到後腦勺後方（確保包含槓片膠囊端點也完全不碰頭部） */
const FORE_TOP: Vec = [-0.26, 0.96, -0.12];
const FORE_BOTTOM: Vec = [-0.25, -0.52, -0.82];

const lerp3 = (a: Vec, b: Vec, k: number): Vec =>
  normalize([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);

function arm(side: 1 | -1, u: Vec, f: Vec): { hand: Vec; pole: Vec } {
  const mirror = (v: Vec): Vec => [v[0] * side, v[1], v[2]];
  const shoulder: Vec = [side * BODY.shoulderHalf, BODY.shoulderY, 0];
  const elbowOffset = scale(mirror(normalize(u)), BODY.upperArm);
  const hand = add(add(shoulder, elbowOffset), scale(mirror(normalize(f)), BODY.forearm));
  const n = normalize(sub(hand, shoulder));
  const off = sub(elbowOffset, scale(n, dot(elbowOffset, n)));
  const pole = add(off, mirror([0, 0.004, 0.006]));
  return { hand, pole };
}

/** k = 0 舉在頭頂、1 下放到後腦勺後方 */
function poseFor(k: number): Pose {
  const f = lerp3(FORE_TOP, FORE_BOTTOM, k);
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
    footL: [-0.17, 0.08, 0.04],
    footR: [0.17, 0.08, -0.04],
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
  ...sweep(300, 2100, 0, 1, 14),
  { t: 2600, pose: poseFor(1), ease: 'linear' },
  ...sweep(2600, 3600, 1, 0, 10),
  { t: 4000, pose: poseFor(0), ease: 'linear' },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const dbTricepExt: Rig = {
  durationMs: 4000,
  views: [
    { id: 'side', yaw: 90, pitch: 8 },
    { id: 'angle', yaw: 40, pitch: 14 },
  ],
  correct,
  boxes: [],
  props: ({ joints }) => {
    const handMid = mid(joints.handL, joints.handR);
    const elbowMid = mid(joints.elbowL, joints.elbowR);
    const axis = normalize(sub(handMid, elbowMid));
    return dumbbell(handMid, axis);
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const upPt: Vec = [0.06, 1.93, -0.14];
    const backPt: Vec = [0.06, 1.56, -0.34];
    if (between(t, 300, 3600)) {
      marks.push({ kind: 'label', at: add(joints.elbowR, [0.04, 0.02, 0.08]), text: '上臂夾耳朵', tone: 'good', dy: -28 });
    }
    if (between(t, 300, 2100)) {
      marks.push({ kind: 'arrow', from: upPt, to: backPt, tone: 'accent', text: '2 秒後放' });
    }
    if (between(t, 2100, 2600)) {
      marks.push({ kind: 'label', at: add(mid(joints.handL, joints.handR), [0, -0.08, -0.12]), text: '底部停一下', tone: 'good', dy: 30 });
    }
    if (between(t, 2600, 3600)) {
      marks.push({ kind: 'arrow', from: backPt, to: upPt, tone: 'accent', text: '伸直推起' });
    }
    return marks;
  },
};

export default dbTricepExt;
