// 單手滑輪夾胸的 2D 示範（練人偶右手）。時間和 public/motion/cable-fly/timeline.json 的階段對齊：
// 0–300 預備（手臂往右邊打開）、300–1300 抱到胸口正前方（1 秒）、1300–2300 停住夾緊（1 秒）、2300–4300 慢慢放回（2 秒）、4300–4600 預備。
// 人偶面向鏡頭（+z），所以畫面左側（-x，skeleton.ts 裡的 *L）才是人偶真正的右手邊。
// 手臂像抱大樹：上臂、前臂一起繞著肩膀水平轉，手肘角度固定（前臂比上臂往內多轉 20 度），身體不轉。
import { add, dot, normalize, scale, sub, BODY, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

/** 滑輪在畫面左側（人偶右手邊）、肩膀高度，往外站一步讓繩子有張力 */
const PULLEY: Vec = [-1.25, 1.4, 0.05];

/** 手臂水平轉到哪裡（度）：90＝正右邊（-x），0＝正前方。預備 75 度、夾到 -10 度（手剛好在身體中線前面） */
const OPEN = 75;
const CLOSED = -10;
/** 手肘固定彎的角度 */
const ELBOW = 20;

const rad = (d: number) => (d * Math.PI) / 180;

/** 人偶右手（-x 側，對應 handL / elbowPoleL）在 yaw 度的位置和手肘極點（上半身座標） */
function rightArm(yaw: number): { hand: Vec; pole: Vec } {
  const shoulder: Vec = [-BODY.shoulderHalf, BODY.shoulderY, 0];
  const u = normalize([-Math.sin(rad(yaw)), -0.1, Math.cos(rad(yaw))]);
  const f = normalize([-Math.sin(rad(yaw - ELBOW)), -0.04, Math.cos(rad(yaw - ELBOW))]);
  const elbowOffset = scale(u, BODY.upperArm);
  const hand = add(add(shoulder, elbowOffset), scale(f, BODY.forearm));
  const n = normalize(sub(hand, shoulder));
  const pole = sub(elbowOffset, scale(n, dot(elbowOffset, n)));
  return { hand, pole };
}

/** k = 0 打開、1 夾到中間 */
function poseFor(k: number): Pose {
  const r = rightArm(OPEN + (CLOSED - OPEN) * k);
  return {
    pelvis: [0, 0.93, 0],
    twist: 0,
    lean: 0,
    bend: 0.06,
    shrug: 0,
    handL: r.hand,
    elbowPoleL: r.pole,
    // 人偶左手（handR，+x 側）扠腰
    handR: [0.23, 0.13, 0.03],
    elbowPoleR: [1, -0.2, -0.4],
    footL: [-0.18, 0.08, -0.03],
    footR: [0.18, 0.08, -0.03],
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

const cableFly: Rig = {
  durationMs: 4600,
  views: [
    { id: 'angle', yaw: -24, pitch: 22 },
    { id: 'front', yaw: 0, pitch: 20 },
  ],
  correct,
  boxes: [
    // 滑輪機在畫面左側（人偶右手邊）：底座、立柱、滑輪座（面向人）
    { center: [-1.42, 0.03, 0.05], size: [0.5, 0.06, 0.62] },
    { center: [-1.42, 1.08, 0.05], size: [0.18, 2.1, 0.2] },
    { center: [-1.305, 1.4, 0.05], size: [0.06, 0.13, 0.11], material: 'accent' },
  ],
  props: ({ joints }) => {
    const hand = joints.handL;
    const dir = normalize(sub(PULLEY, hand));
    return [
      { kind: 'cable', from: PULLEY, to: add(hand, scale(dir, 0.06)), wheel: true },
      // 單手握把：垂直握在手裡
      { kind: 'rod', a: add(hand, [0, 0.07, 0]), b: add(hand, [0, -0.07, 0]), r: 0.018, depth: 0.01 },
    ];
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const front: Vec = [-0.52, 0.95, 0.42];
    const side: Vec = [-0.98, 0.95, 0.18];
    if (between(t, 300, 1300)) {
      marks.push({ kind: 'arrow', from: side, to: front, tone: 'accent', text: '抱向中間', dx: -155, dy: -48 });
    }
    if (between(t, 1300, 2300)) {
      marks.push({ kind: 'label', at: joints.head, text: '胸夾緊', tone: 'good', dy: -80 });
    }
    if (between(t, 2300, 4300)) {
      marks.push({ kind: 'arrow', from: front, to: side, tone: 'pull', text: '慢慢放回', dx: 155, dy: -48 });
    }
    if (between(t, 300, 4300)) {
      marks.push({ kind: 'label', at: [-0.64, 0.52, 0.12], text: '身體不轉', tone: 'good' });
    }
    return marks;
  },
};

export default cableFly;
