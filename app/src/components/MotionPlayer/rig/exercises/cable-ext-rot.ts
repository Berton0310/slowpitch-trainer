// 滑輪肩外旋的 2D 示範（練右肩）。時間和 public/motion/cable-ext-rot/timeline.json 的階段對齊：
// 0–300 預備、300–1800 轉開（1.5 秒）、1800–2800 停住（1 秒）、2800–4800 轉回（2 秒）、4800–5100 預備。
// 人偶面向鏡頭（+z），所以畫面左側（-x，skeleton.ts 裡的 *L）才是人偶真正的右肩；滑輪放在畫面右側（+x，人偶左手邊）。
// 重點：手肘整個動作都貼在腰側不動，只有前臂以手肘為圓心轉；所以每一格的手都落在「以手肘為圓心、半徑 0.27」的圓弧上。
import { add, normalize, scale, sub, dot, BODY, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

/** 右肩（練的那隻手，對應 skeleton.ts 的 -x 側）在上半身座標的位置 */
const SHOULDER_WORK: Vec = [-BODY.shoulderHalf, BODY.shoulderY, 0];
/** 上半身座標裡，手肘固定的位置：上臂垂直往下、貼著腰側（上臂方向 → 位置，長度剛好 0.29） */
const UPPER_DIR = normalize([0.05, -1, 0.1]);
const ELBOW: Vec = add(SHOULDER_WORK, scale(UPPER_DIR, BODY.upperArm));

/** 前臂水平，角度 φ：0＝正前方、負＝往肚子前面（往內）、正＝往外（畫面左側／人偶右手邊）。回傳手的位置 */
function handAt(phiDeg: number): Vec {
  const a = (phiDeg * Math.PI) / 180;
  return add(ELBOW, [-Math.sin(a) * BODY.forearm, 0, Math.cos(a) * BODY.forearm]);
}

/** 讓反向運動把手肘留在 ELBOW：手肘極點 = 手肘偏離「肩→手」連線的方向 */
function elbowPole(hand: Vec): Vec {
  const n = normalize(sub(hand, SHOULDER_WORK));
  const e = sub(ELBOW, SHOULDER_WORK);
  return sub(e, scale(n, dot(e, n)));
}

/** 滑輪和手肘同高，在畫面右側（人偶左手邊，練的手離機器遠） */
const PULLEY: Vec = [0.7, 1.13, 0.2];

/** 人偶左手（handR，+x 側）自然垂在身體旁邊 */
const LEFT_HAND: Vec = [0.23, -0.02, 0.03];

function poseFor(phiDeg: number): Pose {
  const handL = handAt(phiDeg);
  return {
    pelvis: [0, 0.93, 0],
    twist: 0,
    lean: 0,
    bend: 0.02,
    shrug: 0,
    handL,
    handR: LEFT_HAND,
    footL: [-0.17, 0.08, -0.03],
    footR: [0.17, 0.08, -0.03],
    elbowPoleL: elbowPole(handL),
  };
}

/** 前臂在肚子前面（往內 55 度）／轉到最開（往外 35 度） */
const PHI_IN = -55;
const PHI_OUT = 35;

const smooth = (k: number) => k * k * (3 - 2 * k);

/** 轉動的過程切成小段、每段等速，合起來就是緩入緩出，手也一直待在圓弧上（直線內插會讓前臂縮短） */
function sweep(t0: number, t1: number, from: number, to: number, steps = 10): Keyframe[] {
  const out: Keyframe[] = [];
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    out.push({ t: Math.round(t0 + (t1 - t0) * k), pose: poseFor(from + (to - from) * smooth(k)), ease: 'linear' });
  }
  return out;
}

const correct: Keyframe[] = [
  { t: 0, pose: poseFor(PHI_IN) },
  { t: 300, pose: poseFor(PHI_IN) },
  ...sweep(300, 1800, PHI_IN, PHI_OUT),
  { t: 2800, pose: poseFor(PHI_OUT), ease: 'linear' },
  ...sweep(2800, 4800, PHI_OUT, PHI_IN, 14),
  { t: 5100, pose: poseFor(PHI_IN), ease: 'linear' },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

/** 以手肘為圓心、半徑 r、水平面上角度 φ 的點（y 取手肘往下 dy） */
function arcPoint(elbow: Vec, r: number, phiDeg: number, dy: number): Vec {
  const a = (phiDeg * Math.PI) / 180;
  return add(elbow, [-Math.sin(a) * r, dy, Math.cos(a) * r]);
}

const cableExtRot: Rig = {
  durationMs: 5100,
  views: [
    { id: 'front', yaw: 0, pitch: 16 },
    { id: 'angle', yaw: 35, pitch: 24 },
  ],
  correct,
  boxes: [
    // 滑輪機：底座、立柱、滑輪座（面向人）
    { center: [0.75, 0.03, 0.2], size: [0.5, 0.06, 0.62] },
    { center: [0.85, 1.0, 0.2], size: [0.18, 1.94, 0.2] },
    { center: [0.735, 1.13, 0.2], size: [0.06, 0.13, 0.11], material: 'accent' },
  ],
  props: ({ joints }) => {
    const hand = joints.handL;
    // 單手握把：垂直握在手裡，繩子接在握把上
    return [
      { kind: 'cable', from: PULLEY, to: hand, wheel: true },
      { kind: 'rod', a: add(hand, [0, 0.07, 0]), b: add(hand, [0, -0.07, 0]), r: 0.02, depth: 0.01 },
    ];
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const elbow = joints.elbowL;
    if (between(t, 300, 1800)) {
      // 前臂轉開的路線：在手上方畫一段以手肘為圓心的弧線，尖端朝外
      const r = BODY.forearm + 0.1;
      const dy = 0.13;
      const pts = [-50, -35, -20, -5].map((p) => arcPoint(elbow, r, p, dy));
      for (let i = 0; i < pts.length - 1; i++) marks.push({ kind: 'line', from: pts[i], to: pts[i + 1], tone: 'accent' });
      marks.push({
        kind: 'arrow',
        from: pts[pts.length - 1],
        to: arcPoint(elbow, r, 38, dy),
        tone: 'accent',
        text: '前臂往外轉',
        dy: -45,
      });
    }
    if (between(t, 300, 4800)) {
      marks.push({ kind: 'label', at: joints.elbowL, text: '手肘貼住腰側', tone: 'good', dx: -110, dy: 100 });
    }
    if (between(t, 1800, 2800)) {
      const dir = scale(normalize(sub(PULLEY, joints.handL)), 0.1);
      marks.push({ kind: 'arrow', from: add(joints.handL, scale(dir, 2.4)), to: add(joints.handL, scale(dir, 4.6)), tone: 'pull', text: '滑輪拉力', dy: -60 });
    }
    return marks;
  },
};

export default cableExtRot;
