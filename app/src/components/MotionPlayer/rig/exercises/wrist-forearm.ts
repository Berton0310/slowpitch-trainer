// 啞鈴手腕屈伸（掌心朝上的腕捲）的 2D 示範。時間和 public/motion/wrist-forearm/timeline.json 的階段對齊：
// 0–300 預備（手腕垂在最低）、300–1300 捲起、1300–1700 頂端停一下、1700–3700 慢慢放下。
// 動作內容照 exercises.json 的 steps：前臂平貼大腿不動，只有手腕和手掌伸出膝蓋外面轉動。
// 骨架的「手」只是前臂末端的圓（＝手腕），所以手掌和啞鈴用 props 畫，角度隨時間算出來。
// 全程姿勢不變（所有關鍵影格一樣），動的只有 props。
import { add, normalize, scale, sub, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

const DURATION = 3700;

/** 椅面高度 */
const SEAT_TOP = 0.45;
/** 手腕：前臂平貼在大腿上，手腕剛好伸出膝蓋外面一點 */
const WRIST_X = 0.14;
const WRIST: Vec = [WRIST_X, 0.635, 0.56];

/** 坐在平椅上、上半身前傾，前臂平放在大腿上（上半身 bend 由肩膀到手肘 0.29 反推） */
const base: Pose = {
  pelvis: [0, SEAT_TOP + 0.09, 0],
  twist: 0,
  lean: 0,
  bend: 0.65,
  shrug: 0,
  handL: [-WRIST_X, WRIST[1], WRIST[2]],
  handR: [WRIST_X, WRIST[1], WRIST[2]],
  footL: [-0.17, 0.08, 0.4],
  footR: [0.17, 0.08, 0.4],
  elbowPoleL: [0, -1, -0.2],
  elbowPoleR: [0, -1, -0.2],
};

const correct: Keyframe[] = [
  { t: 0, pose: base },
  { t: DURATION, pose: base },
];

const smooth = (k: number) => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};

/** 手掌相對前臂的角度（度）：負＝手垂下去、正＝手往上捲 */
const DOWN = -60;
const UP = 60;
function wristAngle(t: number): number {
  if (t < 300) return DOWN;
  if (t < 1300) return DOWN + (UP - DOWN) * smooth((t - 300) / 1000);
  if (t < 1700) return UP;
  return UP + (DOWN - UP) * smooth((t - 1700) / 2000);
}

/** 把前臂方向在側面（y–z 平面）轉 deg 度，正＝往上 */
function rotateUp(dir: Vec, deg: number): Vec {
  const a = (deg * Math.PI) / 180;
  return [dir[0], dir[1] * Math.cos(a) + dir[2] * Math.sin(a), -dir[1] * Math.sin(a) + dir[2] * Math.cos(a)];
}

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const wristForearm: Rig = {
  durationMs: DURATION,
  views: [
    { id: 'side', yaw: 90, pitch: 6 },
    { id: 'angle', yaw: 40, pitch: 18 },
  ],
  // 動作只在手腕，放大看手腕到膝蓋這一段（頭、腳可以超出畫面）
  frame: { focus: [0, 0.6, 0.56], zoom: 1.6 },
  correct,
  handSpace: 'world',
  boxes: [
    // 平椅：椅面＋前後兩組椅腳
    { center: [0, SEAT_TOP - 0.04, 0.1], size: [0.4, 0.08, 0.62], material: 'pad' },
    { center: [0, 0.205, -0.14], size: [0.3, 0.37, 0.05] },
    { center: [0, 0.205, 0.32], size: [0.3, 0.37, 0.05] },
  ],
  props: ({ t, joints }) => {
    const angle = wristAngle(t);
    const out: ReturnType<NonNullable<Rig['props']>> = [];
    for (const side of ['L', 'R'] as const) {
      const wrist = joints[`hand${side}`];
      const elbow = joints[`elbow${side}`];
      // 手掌接著前臂的方向，再依時間往上／往下轉
      const dir = normalize(rotateUp(normalize(sub(wrist, elbow)), angle));
      const knuckle = add(wrist, scale(dir, 0.17));
      const grip = add(wrist, scale(dir, 0.15));
      const sx = side === 'L' ? -1 : 1;
      const inner = grip[0] - sx * 0.06;
      const outer = grip[0] + sx * 0.06;
      out.push(
        // 手掌：從手腕往前的一小段
        { kind: 'rod', a: wrist, b: knuckle, r: 0.04, rb: 0.032, material: 'skin', depth: 0.01 },
        // 啞鈴握把和兩端的槓片，握在手掌末端、跟著手轉
        { kind: 'rod', a: [inner, grip[1], grip[2]], b: [outer, grip[1], grip[2]], r: 0.016, depth: 0.02 },
        { kind: 'rod', a: [outer, grip[1], grip[2]], b: [outer + sx * 0.04, grip[1], grip[2]], r: 0.055, depth: 0.02 },
        { kind: 'rod', a: [inner - sx * 0.04, grip[1], grip[2]], b: [inner, grip[1], grip[2]], r: 0.055, depth: 0.02 },
      );
    }
    return out;
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    // 前臂貼著大腿不動：沿著前臂畫一條參考線
    marks.push({
      kind: 'line',
      from: add(joints.elbowR, [0.04, 0.06, -0.05]),
      to: add(joints.handR, [0.04, 0.06, 0.02]),
      tone: 'good',
      dashed: true,
    });
    marks.push({ kind: 'label', at: [-0.24, 0.93, 0.55], text: '前臂貼著不動', tone: 'good' });
    if (between(t, 300, 1700)) {
      marks.push({ kind: 'arrow', from: [-0.3, 0.42, 0.84], to: [-0.3, 0.76, 0.84], tone: 'accent', text: '手腕往上捲', dy: -30 });
    } else if (between(t, 1700, 3700)) {
      marks.push({ kind: 'arrow', from: [-0.3, 0.76, 0.84], to: [-0.3, 0.42, 0.84], tone: 'accent', text: '慢慢放下' });
    }
    return marks;
  },
};

export default wristForearm;
