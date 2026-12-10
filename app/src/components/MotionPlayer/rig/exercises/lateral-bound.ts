// 側向單腳跳的 2D 示範（正面最看得出膝蓋有沒有內倒）。
// 左腳站穩 2 秒 → 蹬地跳到右邊、右腳落地緩衝 → 停穩 2 秒 → 跳回左邊，頭尾無縫。
// 時間（和 public/motion/lateral-bound/timeline.json 對齊）：
// 0–2000 左腳停穩、2000–2250 壓低、2250–2450 蹬地、2450–2750 騰空、2750–3000 落地緩衝、
// 3000–5000 右腳停穩，5000–6000 往回跳（右半邊是左半邊的鏡像）。
import { add, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

const DURATION = 6000;
/** 兩側落地腳的 x */
const FOOT_X = 0.55;

const flip = (v: Vec): Vec => [-v[0], v[1], v[2]];
const lerpV = (a: Vec, b: Vec, k: number): Vec => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** 左右鏡像：左右互換、x 反向 */
function mirror(p: Pose): Pose {
  return {
    pelvis: flip(p.pelvis),
    twist: -p.twist,
    lean: -p.lean,
    bend: p.bend,
    shrug: p.shrug,
    handL: flip(p.handR),
    handR: flip(p.handL),
    footL: flip(p.footR),
    footR: flip(p.footL),
    hipTwist: p.hipTwist === undefined ? undefined : -p.hipTwist,
    elbowPoleL: p.elbowPoleR && flip(p.elbowPoleR),
    elbowPoleR: p.elbowPoleL && flip(p.elbowPoleL),
    kneePoleL: p.kneePoleR && flip(p.kneePoleR),
    kneePoleR: p.kneePoleL && flip(p.kneePoleL),
    toeL: p.toeR && flip(p.toeR),
    toeR: p.toeL && flip(p.toeL),
  };
}

/** 左腳著地的各個姿勢；膝蓋都朝前、略朝外，不往內倒 */
const POLE_STAND: Vec = [-0.35, 0, 1];
/** 離地的右腳：腳尖朝下 */
const TOE_HANG: Vec = [0.02, -0.15, 0.08];
const TOE_FLAT: Vec = [-0.05, -0.06, 0.17];
/** 蹬地時腳跟抬起、前腳掌還在地上 */
const TOE_PUSH: Vec = [-0.05, -0.14, 0.11];

const base: Pose = {
  pelvis: [-0.45, 0.87, 0],
  twist: 0,
  lean: 0,
  bend: 0.3,
  shrug: 0,
  handL: [-0.22, 0.12, 0.26],
  handR: [0.22, 0.12, 0.26],
  elbowPoleL: [-0.2, -0.6, -1],
  elbowPoleR: [0.2, -0.6, -1],
  footL: [-FOOT_X, 0.08, 0],
  footR: [-0.31, 0.38, -0.32],
  kneePoleL: POLE_STAND,
  kneePoleR: [0.1, -0.2, 1],
  toeL: TOE_FLAT,
  toeR: TOE_HANG,
};

/** 站穩：左腳踩地、膝蓋髖微彎，右腳抬起在左腳後面 */
const settledL = base;
/** 壓低：重心再往下往外一點，手臂往後擺蓄力（極點朝後避免手肘外張成雞翅） */
const loaded = withPose(base, {
  pelvis: [-0.52, 0.83, 0],
  bend: 0.45,
  lean: -0.05,
  handL: [-0.24, 0.02, -0.18],
  handR: [0.18, 0.04, -0.14],
  elbowPoleL: [-0.12, -0.3, -1],
  elbowPoleR: [0.12, -0.3, -1],
  footR: [-0.42, 0.3, -0.35],
});
/** 蹬地：左腳充分伸展（髖到腳踝距離 ≈ 0.871、左膝屈曲約 23.7°）、腳跟抬起，手臂帶動身體往右送出 */
const pushOff = withPose(base, {
  pelvis: [-0.22, 1.0, 0.05],
  bend: 0.2,
  lean: 0.12,
  handL: [-0.02, 0.34, 0.28],
  handR: [0.28, 0.38, 0.26],
  elbowPoleL: [-0.25, -0.7, -0.8],
  elbowPoleR: [0.25, -0.7, -0.8],
  footL: [-FOOT_X, 0.16, 0.06],
  toeL: TOE_PUSH,
  footR: [-0.06, 0.46, -0.12],
});

/** 騰空：骨盆水平等速、垂直走拋物線；蹬地腳往後收起，另一隻腳往落地點伸 */
const FLIGHT = [
  { k: 0, footL: [-FOOT_X, 0.16, 0.06], footR: [-0.06, 0.46, -0.12] },
  { k: 0.25, footL: [-0.36, 0.46, -0.22], footR: [0.1, 0.46, -0.1] },
  { k: 0.5, footL: [-0.05, 0.62, -0.35], footR: [0.28, 0.44, -0.05] },
  { k: 0.75, footL: [0.22, 0.58, -0.35], footR: [0.46, 0.25, 0] },
  { k: 1, footL: [0.43, 0.46, -0.34], footR: [FOOT_X, 0.08, 0] },
] as const;
const FLIGHT_FROM = pushOff.pelvis;
const FLIGHT_TO: Vec = [0.34, 0.89, 0];
const ARC = 0.16;

/** 二次貝茲曲線：讓雙手在起跳 → 騰空最高點 → 落地觸地之間走連續弧線，不會在空中定格 */
const bezierV = (a: Vec, b: Vec, c: Vec, k: number): Vec => {
  const u = 1 - k;
  return [
    u * u * a[0] + 2 * u * k * b[0] + k * k * c[0],
    u * u * a[1] + 2 * u * k * b[1] + k * k * c[1],
    u * u * a[2] + 2 * u * k * b[2] + k * k * c[2],
  ];
};
const APEX_HAND_L: Vec = [-0.16, 0.46, 0.32];
const APEX_HAND_R: Vec = [0.32, 0.48, 0.3];
const TD_HAND_L: Vec = [-0.24, 0.16, 0.24];
const TD_HAND_R: Vec = [0.24, 0.18, 0.24];

/** 落地：右腳對準落點，膝蓋彎曲緩衝，左腳抬在右腳後方，雙手由空中往下收準備平衡 */
const landing = (k: number): Pose => {
  const p = FLIGHT.find((f) => f.k === k)!;
  const pelvis = lerpV(FLIGHT_FROM, FLIGHT_TO, k);
  pelvis[1] += 4 * ARC * k * (1 - k);
  const touchdown = k === 1;
  return withPose(pushOff, {
    pelvis,
    bend: touchdown ? 0.35 : 0.2 + 0.06 * k,
    lean: touchdown ? 0.02 : 0.12 * (1 - 0.8 * k),
    handL: bezierV(pushOff.handL, APEX_HAND_L, TD_HAND_L, k),
    handR: bezierV(pushOff.handR, APEX_HAND_R, TD_HAND_R, k),
    elbowPoleL: lerpV(pushOff.elbowPoleL!, [-0.2, -0.6, -1], k),
    elbowPoleR: lerpV(pushOff.elbowPoleR!, [0.2, -0.6, -1], k),
    footL: [...p.footL] as Vec,
    footR: [...p.footR] as Vec,
    toeL: k === 0 ? TOE_PUSH : [0.02, -0.12, 0.1],
    toeR: touchdown ? flip(TOE_FLAT) : [0.05, -0.1, 0.14],
    kneePoleL: [-0.1, -0.2, 1],
    kneePoleR: [0.35, 0, 1],
  });
};
const absorb: Pose = withPose(landing(1), {
  pelvis: [0.47, 0.82, 0],
  bend: 0.45,
  lean: 0,
  footL: [0.4, 0.4, -0.35],
  handL: [-0.25, 0.04, 0.12],
  handR: [0.25, 0.04, 0.12],
  elbowPoleL: [-0.2, -0.5, -1],
  elbowPoleR: [0.2, -0.5, -1],
});

/** 左邊跳到右邊的一半（相對時間 0–3000） */
const half: Keyframe[] = [
  { t: 0, pose: settledL },
  { t: 2000, pose: settledL },
  { t: 2250, pose: loaded },
  { t: 2450, pose: pushOff, ease: 'linear' },
  ...FLIGHT.slice(1).map((f, i) => ({ t: 2450 + (i + 1) * 75, pose: landing(f.k), ease: 'linear' as const })),
  { t: 2870, pose: absorb },
  { t: 3000, pose: mirror(settledL) },
];

const correct: Keyframe[] = [
  ...half,
  ...half.slice(1).map((f) => ({ ...f, t: f.t + 3000, pose: mirror(f.pose) })),
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const lateralBound: Rig = {
  durationMs: DURATION,
  views: [
    { id: 'front', yaw: 0, pitch: 8 },
    { id: 'angle', yaw: 32, pitch: 18 },
  ],
  correct,
  boxes: [],
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];

    // 身體移動的路線：貼在地上、畫在腳前面一點
    if (between(t, 2000, 2800)) {
      marks.push({ kind: 'arrow', from: [-0.5, 0.02, 0.4], to: [0.5, 0.02, 0.4], tone: 'accent', text: '往側邊用力推', dy: 56 });
    }
    if (between(t, 5000, 5800)) {
      marks.push({ kind: 'arrow', from: [0.5, 0.02, 0.4], to: [-0.5, 0.02, 0.4], tone: 'accent', text: '往側邊用力推', dy: 56 });
    }

    // 落地停穩：畫一條從腳尖往上的垂直線，膝蓋要對著它、不往內倒
    const hold = between(t, 2850, 5000) ? 'R' : between(t, 5850, 6000) || between(t, 0, 2000) ? 'L' : null;
    if (hold) {
      const ankle = joints[`ankle${hold}`];
      marks.push({
        kind: 'line',
        from: [ankle[0], 0.02, ankle[2] + 0.1],
        to: [ankle[0], joints[`hip${hold}`][1] + 0.1, ankle[2] + 0.1],
        tone: 'good',
      });
      marks.push({ kind: 'label', at: add(joints.head, [0, 0.3, 0]), text: '膝蓋對準腳尖', tone: 'good' });
    }
    return marks;
  },
};

export default lateralBound;
