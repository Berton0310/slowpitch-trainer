// 俯身啞鈴反向飛鳥的 2D 示範。時間和 public/motion/db-rear-fly/timeline.json 的階段對齊：
// 0–300 預備（啞鈴垂在胸口下方）、300–1300 往兩側打開（1 秒）、1300–2300 夾緊停住（1 秒）、2300–4300 慢慢放回（2 秒）、4300–4600 預備。
// 下半身和硬舉的最低點一樣：膝蓋微彎、屁股往後推、上半身前傾到接近水平，整組不動，只有手臂動。
// 手臂方向用世界座標描述（垂直往下、往兩側打開），再換回上半身座標。
import { add, dot, normalize, scale, sub, BODY, type Keyframe, type Pose, type Vec } from '../skeleton';
import { dumbbell } from '../gear';
import type { Mark, Rig } from '../types';

const BEND = 1.25;

/** 腳與髖同寬、膝蓋微彎，髖往後推（和硬舉同一套算法） */
const FOOT_X = 0.13;
const HIP_TO_ANKLE = 0.867;
function pelvisAt(z: number): Vec {
  const dx = FOOT_X - 0.1;
  return [0, 0.08 + Math.sqrt(HIP_TO_ANKLE ** 2 - dx ** 2 - z ** 2), z];
}

/** 世界方向 → 上半身座標（上半身往前彎 BEND） */
function toTorso([x, y, z]: Vec): Vec {
  const a = -BEND;
  return [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
}

type ArmDirs = { u: Vec; f: Vec };

/** 垂在胸口下方，手肘微彎 */
const HANG: ArmDirs = { u: [0.1, -1, 0.04], f: [0.02, -1, 0.06] };
/** 往兩側打開到和背差不多高，手肘微彎 */
const OPEN: ArmDirs = { u: [1, 0.05, -0.05], f: [1, -0.22, 0.05] };

const lerp3 = (a: Vec, b: Vec, k: number): Vec => normalize([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);

function arm(side: 1 | -1, u: Vec, f: Vec): { hand: Vec; pole: Vec } {
  const mirror = (v: Vec): Vec => [v[0] * side, v[1], v[2]];
  const shoulder: Vec = [side * BODY.shoulderHalf, BODY.shoulderY, 0];
  const elbowOffset = toTorso(scale(mirror(normalize(u)), BODY.upperArm));
  const hand = add(add(shoulder, elbowOffset), toTorso(scale(mirror(normalize(f)), BODY.forearm)));
  const n = normalize(sub(hand, shoulder));
  // 手肘微微往外、往上（離開地面）
  const off = sub(elbowOffset, scale(n, dot(elbowOffset, n)));
  const pole = add(off, toTorso([side * 0.03, 0.03, 0]));
  return { hand, pole };
}

/** k = 0 垂下、1 打開 */
function poseFor(k: number): Pose {
  const u = lerp3(HANG.u, OPEN.u, k);
  const f = lerp3(HANG.f, OPEN.f, k);
  const l = arm(-1, u, f);
  const r = arm(1, u, f);
  return {
    pelvis: pelvisAt(-0.2),
    twist: 0,
    lean: 0,
    bend: BEND,
    shrug: 0,
    handL: l.hand,
    handR: r.hand,
    elbowPoleL: l.pole,
    elbowPoleR: r.pole,
    footL: [-FOOT_X, 0.08, 0],
    footR: [FOOT_X, 0.08, 0],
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

const dbRearFly: Rig = {
  durationMs: 4600,
  views: [
    { id: 'angle', yaw: 38, pitch: 18 },
    { id: 'front', yaw: 0, pitch: 10 },
  ],
  correct,
  boxes: [],
  // 中立握：握把前後方向
  props: ({ joints }) => [...dumbbell(joints.handL, [0, 0, 1]), ...dumbbell(joints.handR, [0, 0, 1])],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const s = joints.shoulderR;
    const low = add(s, [0.32, -0.42, 0]);
    const high = add(s, [0.62, 0.02, 0]);
    if (between(t, 300, 1300)) {
      marks.push({ kind: 'arrow', from: low, to: high, tone: 'accent', text: '往兩側打開' });
    }
    if (between(t, 1300, 2300)) {
      marks.push({ kind: 'label', at: add(joints.chest, [0, 0.2, 0]), text: '肩胛夾緊', tone: 'good', dy: -30 });
    }
    if (between(t, 2300, 4300)) {
      marks.push({ kind: 'arrow', from: high, to: low, tone: 'accent', text: '2 秒放回' });
    }
    // 背打直：骨盆沿著上半身到頭頂外一點，整組不動
    const dir = sub(joints.head, joints.pelvis);
    marks.push({ kind: 'line', from: add(joints.pelvis, [0, 0.14, 0]), to: add(add(joints.head, scale(dir, 0.2)), [0, 0.14, 0]), tone: 'good', dashed: true });
    return marks;
  },
};

export default dbRearFly;
