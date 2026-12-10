// 坐姿水平划船的 2D 示範。時間和 public/motion/seated-row/timeline.json 的階段對齊：
// 0–300 預備、300–1100 往後拉（1 秒）、1100–1900 夾背停（1 秒）、1900–3500 慢慢放回（2 秒）、3500–3800 預備。
// 動作內容照 exercises.json 的 steps：坐穩、胸口貼緊胸墊、雙腳踩穩踏板、雙手伸直對握握把；
// 先夾肩胛骨再彎手肘把握把往肋骨兩側拉回，手肘往後收過身體，全程胸口不離開靠墊。
import { add, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Prop, Rig } from '../types';

const PULLEY_L: Vec = [-0.24, 0.84, 0.86];
const PULLEY_R: Vec = [0.24, 0.84, 0.86];

/** 起點：坐穩、胸口貼靠墊，雙手向前伸直（微彎）握住直立對握握把 */
const start: Pose = {
  pelvis: [0, 0.54, 0],
  twist: 0,
  lean: 0,
  bend: 0.08,
  shrug: 0,
  handL: [-0.22, 0.86, 0.56],
  handR: [0.22, 0.86, 0.56],
  footL: [-0.18, 0.18, 0.52],
  footR: [0.18, 0.18, 0.52],
  elbowPoleL: [-0.35, -0.35, -1],
  elbowPoleR: [0.35, -0.35, -1],
  kneePoleL: [-0.15, 0.4, 1],
  kneePoleR: [0.15, 0.4, 1],
  toeL: [-0.02, -0.02, 0.16],
  toeR: [0.02, -0.02, 0.16],
};

/** 頂端：把握把往肋骨兩側拉回，手肘往後收過身體，軀幹全程貼住胸墊不動 */
const pulled = withPose(start, {
  handL: [-0.26, 0.82, 0.12],
  handR: [0.26, 0.82, 0.12],
});

const correct: Keyframe[] = [
  { t: 0, pose: start },
  { t: 300, pose: start },
  { t: 1100, pose: pulled },
  { t: 1900, pose: pulled },
  { t: 3500, pose: start },
  { t: 3800, pose: start },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

function gripRod(hand: Vec): Prop {
  return {
    kind: 'rod',
    a: add(hand, [0, -0.075, 0]),
    b: add(hand, [0, 0.075, 0]),
    r: 0.018,
    depth: 0.01,
  };
}

const seatedRow: Rig = {
  durationMs: 3800,
  views: [
    { id: 'angle', yaw: 40, pitch: 14 },
    { id: 'side', yaw: 90, pitch: 6 },
  ],
  correct,
  handSpace: 'world',
  boxes: [
    // 地面導軌、坐墊支柱、坐墊（上緣 y = 0.45）
    { center: [0, 0.02, 0.42], size: [0.12, 0.04, 1.24] },
    { center: [0, 0.21, 0.04], size: [0.1, 0.34, 0.12] },
    { center: [0, 0.41, 0.06], size: [0.38, 0.08, 0.46], material: 'pad' },
    // 胸墊支柱（在雙腿中間）與胸墊（z = 0.28, y = 0.86，不穿過軀幹和頭）
    { center: [0, 0.39, 0.32], size: [0.07, 0.7, 0.07] },
    { center: [0, 0.86, 0.28], size: [0.22, 0.28, 0.2], material: 'pad' },
    // 踏板（z ≈ 0.55, 上緣 y = 0.14）
    { center: [0, 0.11, 0.58], size: [0.48, 0.06, 0.22] },
    // 前方滑輪塔架、橫桿與雙側滑輪座
    { center: [0, 0.75, 0.95], size: [0.28, 1.5, 0.16] },
    { center: [0, 0.84, 0.86], size: [0.56, 0.06, 0.06] },
    { center: PULLEY_L, size: [0.07, 0.08, 0.08], material: 'accent' },
    { center: PULLEY_R, size: [0.07, 0.08, 0.08], material: 'accent' },
  ],
  props: ({ joints }) => [
    { kind: 'cable', from: PULLEY_L, to: joints.handL, wheel: true },
    { kind: 'cable', from: PULLEY_R, to: joints.handR, wheel: true },
    gripRod(joints.handL),
    gripRod(joints.handR),
  ],
  marks: ({ t }) => {
    const marks: Mark[] = [];
    marks.push({
      kind: 'label',
      at: [0, 1.14, 0.36],
      text: '胸口貼墊',
      tone: 'good',
      dy: -16,
    });
    const front: Vec = [0.34, 0.96, 0.52];
    const back: Vec = [0.34, 0.94, 0.14];
    if (between(t, 300, 1100)) {
      marks.push({ kind: 'arrow', from: front, to: back, tone: 'accent', text: '往肋骨拉' });
    }
    if (between(t, 1100, 1900)) {
      marks.push({
        kind: 'label',
        at: [0.22, 0.98, -0.18],
        text: '夾背停一下',
        tone: 'good',
        dy: 12,
      });
    }
    if (between(t, 1900, 3500)) {
      marks.push({ kind: 'arrow', from: back, to: front, tone: 'accent', text: '2 秒放回' });
    }
    return marks;
  },
};

export default seatedRow;
