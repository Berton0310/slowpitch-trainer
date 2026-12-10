// 啞鈴臥推的 2D 示範。時間和 public/motion/db-bench-press/timeline.json 的階段對齊：
// 0–300 預備（啞鈴在胸口正上方）、300–2300 往下（2 秒）、2300–2700 胸口兩側停一下、2700–3500 用力推起、3500–3800 預備。
// 人躺在平椅上：bend = -90 度，上半身往後倒平，頭朝 -z。上半身座標換成世界座標是 (x, y, z) → (x, z, -y)。
// 手臂用「上臂方向＋前臂方向」（世界座標）描述，再換回上半身座標，手肘才會照「斜下 45 度」的路線走。
import { add, dot, normalize, scale, sub, BODY, type Keyframe, type Pose, type Vec } from '../skeleton';
import { dumbbell, flatBench } from '../gear';
import type { Mark, Rig } from '../types';

const LIE = -Math.PI / 2;
/** 骨盆中心：坐墊上緣 0.45，身體厚度讓骨盆中心再高一點 */
const PELVIS: Vec = [0, 0.56, 0];
const BENCH_TOP = 0.45;

type ArmDirs = { u: Vec; f: Vec };

/** 最上面：手臂接近伸直、啞鈴在胸口正上方 */
const TOP: ArmDirs = { u: [0.1, 1, 0.1], f: [-0.08, 1, 0.02] };
/** 最下面：上臂往外、往下、往屁股方向各一點（和身體約 45 度），前臂垂直，啞鈴在胸口兩側 */
const BOTTOM: ArmDirs = { u: [0.6, -0.45, 0.45], f: [-0.1, 1, 0] };

/** 世界方向 → 上半身座標（bend = -90 度時） */
const toTorso = ([x, y, z]: Vec): Vec => [x, -z, y];

const lerp3 = (a: Vec, b: Vec, k: number): Vec => normalize([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);

/** 右手（side = 1）的手和手肘極點，回傳上半身座標；左手把 x 反過來 */
function arm(side: 1 | -1, u: Vec, f: Vec): { hand: Vec; pole: Vec } {
  const mirror = (v: Vec): Vec => [v[0] * side, v[1], v[2]];
  const shoulderT: Vec = [side * BODY.shoulderHalf, BODY.shoulderY, 0];
  const elbowOffset = toTorso(scale(mirror(normalize(u)), BODY.upperArm));
  const elbow = add(shoulderT, elbowOffset);
  const hand = add(elbow, toTorso(scale(mirror(normalize(f)), BODY.forearm)));
  const n = normalize(sub(hand, shoulderT));
  const pole = sub(elbowOffset, scale(n, dot(elbowOffset, n)));
  return { hand, pole };
}

/** k = 0 在最上面、1 在最下面 */
function poseFor(k: number): Pose {
  const u = lerp3(TOP.u, BOTTOM.u, k);
  const f = lerp3(TOP.f, BOTTOM.f, k);
  const l = arm(-1, u, f);
  const r = arm(1, u, f);
  return {
    pelvis: PELVIS,
    twist: 0,
    lean: 0,
    bend: LIE,
    shrug: 0,
    handL: l.hand,
    handR: r.hand,
    elbowPoleL: l.pole,
    elbowPoleR: r.pole,
    // 雙腳踩在地上，膝蓋往上彎
    footL: [-0.27, 0.08, 0.5],
    footR: [0.27, 0.08, 0.5],
    kneePoleL: [-0.25, 1, 0.3],
    kneePoleR: [0.25, 1, 0.3],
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
  ...sweep(300, 2300, 0, 1, 14),
  { t: 2700, pose: poseFor(1), ease: 'linear' },
  ...sweep(2700, 3500, 1, 0, 8),
  { t: 3800, pose: poseFor(0), ease: 'linear' },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const dbBenchPress: Rig = {
  durationMs: 3800,
  views: [
    { id: 'angle', yaw: 55, pitch: 22 },
    { id: 'side', yaw: 90, pitch: 8 },
  ],
  // 躺著的人比站著寬，放大一點、對準上半身
  frame: { focus: [0, 0.72, -0.22], zoom: 1.2 },
  correct,
  boxes: flatBench(BENCH_TOP, -0.95, 0.32),
  props: ({ joints }) => [...dumbbell(joints.handL), ...dumbbell(joints.handR)],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const side = add(joints.handR, [0.2, 0, 0]);
    if (between(t, 300, 2300)) {
      marks.push({ kind: 'arrow', from: [side[0], 1.12, side[2]], to: [side[0], 0.78, side[2]], tone: 'accent', text: '2 秒往下' });
    }
    if (between(t, 2300, 2700)) {
      marks.push({ kind: 'label', at: add(joints.elbowR, [0.1, -0.05, 0]), text: '手肘斜 45°', tone: 'good', dy: 40 });
    }
    if (between(t, 2700, 3500)) {
      marks.push({ kind: 'arrow', from: [side[0], 0.78, side[2]], to: [side[0], 1.12, side[2]], tone: 'accent', text: '用力推起' });
    }
    if (between(t, 300, 3500)) {
      marks.push({ kind: 'label', at: add(joints.pelvis, [0, -0.02, 0]), text: '屁股貼椅', tone: 'good', dy: 95 });
    }
    return marks;
  },
};

export default dbBenchPress;
