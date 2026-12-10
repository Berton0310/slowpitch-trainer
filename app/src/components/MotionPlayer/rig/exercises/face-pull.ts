// 滑輪臉拉＋W 字外旋的 2D 示範。時間和 public/motion/face-pull/timeline.json 的階段對齊：
// 0–300 預備、300–1300 拉開（1 秒）、1300–2300 停住夾緊（1 秒）、2300–4300 送回（2 秒）、4300–4600 預備。
// 手臂用「上臂方向＋前臂方向」描述（右手的座標，左手左右鏡射），再換算成手的位置和手肘極點，
// 這樣上臂、前臂長度一直是真的，手肘往外、往上的路線也自然。
import { add, dot, length, mid, normalize, scale, sub, BODY, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Prop, Rig } from '../types';

/** 滑輪在額頭高度、人的正前方約 1.3 公尺（往後退兩步） */
const PULLEY: Vec = [0, 1.66, 1.27];

type ArmDirs = { u: Vec; f: Vec };

/** 預備：雙手握繩、手臂朝滑輪伸出去（手肘微彎，繩子有張力） */
const ARM_START: ArmDirs = { u: [0.22, -0.2, 0.9], f: [-0.3, 0.42, 0.86] };
/** 終點：上臂往外、稍微往後，手肘略低於肩；前臂外旋立起，手腕在手肘略後方（handR.z ≈ -0.148 ≤ elbowR.z ≈ -0.113），像 W */
const ARM_END: ArmDirs = { u: [0.9, -0.12, -0.3], f: [-0.12, 0.99, -0.08] };

const lerp3 = (a: Vec, b: Vec, k: number): Vec => normalize([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);

/** 右手：回傳手的位置和手肘極點（上半身座標）；左手把 x 反過來 */
function arm(side: 1 | -1, u: Vec, f: Vec): { hand: Vec; pole: Vec } {
  const mirror = (v: Vec): Vec => [v[0] * side, v[1], v[2]];
  const shoulder: Vec = [side * BODY.shoulderHalf, BODY.shoulderY, 0];
  const elbowOffset = scale(mirror(normalize(u)), BODY.upperArm);
  const elbow = add(shoulder, elbowOffset);
  const hand = add(elbow, scale(mirror(normalize(f)), BODY.forearm));
  const n = normalize(sub(hand, shoulder));
  const pole = sub(elbowOffset, scale(n, dot(elbowOffset, n)));
  return { hand, pole };
}

function poseFor(k: number): Pose {
  const u = lerp3(ARM_START.u, ARM_END.u, k);
  const f = lerp3(ARM_START.f, ARM_END.f, k);
  const l = arm(-1, u, f);
  const r = arm(1, u, f);
  return {
    pelvis: [0, 0.93, 0],
    twist: 0,
    lean: 0,
    // 拉到終點時上半身稍微往後仰一點點，不聳肩
    bend: -0.05 * k,
    shrug: 0,
    handL: l.hand,
    handR: r.hand,
    footL: [-0.17, 0.08, -0.03],
    footR: [0.17, 0.08, -0.03],
    elbowPoleL: l.pole,
    elbowPoleR: r.pole,
  };
}

const smooth = (k: number) => k * k * (3 - 2 * k);

/** 把一段動作切成小段、每段等速，合起來是緩入緩出；手臂方向用內插，手肘的路線才自然 */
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

const faceGap = 0.5;

const facePull: Rig = {
  durationMs: 4600,
  views: [
    { id: 'angle', yaw: 28, pitch: 14 },
    { id: 'side', yaw: 90, pitch: 10 },
  ],
  correct,
  boxes: [
    // 滑輪機（在人的正前方）：底座、立柱、滑輪座（面向人）
    { center: [0, 0.03, 1.47], size: [0.62, 0.06, 0.5] },
    { center: [0, 1.0, 1.47], size: [0.18, 1.94, 0.2] },
    { center: [0, 1.66, 1.345], size: [0.11, 0.13, 0.06], material: 'accent' },
  ],
  props: ({ joints }) => {
    const { handL, handR } = joints;
    const m = mid(handL, handR);
    const half = length(sub(handR, handL)) / 2;
    // 雙頭繩索：單條繩子從滑輪過來，在兩手前面分叉成兩條，各接一隻手；每條長度固定
    const fork = add(m, scale(normalize(sub(PULLEY, m)), Math.sqrt(Math.max(0.02, faceGap * faceGap - half * half))));
    const props: Prop[] = [
      { kind: 'cable', from: PULLEY, to: fork, wheel: true },
      { kind: 'cable', from: fork, to: handL },
      { kind: 'cable', from: fork, to: handR },
    ];
    for (const hand of [handL, handR]) {
      const dir = normalize(sub(fork, hand));
      // 手握住繩子末端的繩結，後面有個粗一點的擋頭
      props.push({ kind: 'rod', a: add(hand, scale(dir, 0.08)), b: add(hand, scale(dir, -0.05)), r: 0.02, depth: 0.01 });
      props.push({ kind: 'rod', a: add(hand, scale(dir, -0.05)), b: add(hand, scale(dir, -0.085)), r: 0.032, depth: 0.01 });
    }
    return props;
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const head = joints.head;
    if (between(t, 300, 1300)) {
      // 拉向額頭：箭頭在臉前方，指向臉
      marks.push({ kind: 'arrow', from: add(head, [0, 0.24, 0.85]), to: add(head, [0, 0.24, 0.3]), tone: 'accent', text: '拉向額頭' });
    }
    if (between(t, 1300, 2300)) {
      // W 字：兩手—手肘—肩膀連起來
      marks.push({ kind: 'line', from: joints.handL, to: joints.elbowL, tone: 'good', dashed: true });
      marks.push({ kind: 'line', from: joints.elbowL, to: joints.shoulderL, tone: 'good', dashed: true });
      marks.push({ kind: 'line', from: joints.shoulderR, to: joints.elbowR, tone: 'good', dashed: true });
      marks.push({ kind: 'line', from: joints.elbowR, to: joints.handR, tone: 'good', dashed: true });
      marks.push({ kind: 'label', at: add(head, [0, 0.3, 0]), text: '兩手像 W', tone: 'good' });
      marks.push({ kind: 'label', at: [0.7, 1.34, 0.42], text: '肩膀不聳', tone: 'good' });
    }
    if (between(t, 2300, 4300)) {
      marks.push({
        kind: 'arrow',
        from: add(head, [0.16, 0.34, 0.22]),
        to: add(head, [0.16, 0.34, 0.72]),
        tone: 'pull',
        text: '慢慢送回',
        dy: -24,
      });
    }
    return marks;
  },
};

export default facePull;
