// 雪橇車推的 2D 示範（側面最清楚）。人和雪橇留在原地，用連續的跑步步伐表現推進：
// 蹬地的腳在地上往後移（＝身體往前），抬起來的腳離地往前收。一個循環＝左右各一步，共播 2 個循環（頭尾無縫）。
// 時間和 public/motion/sled-push/timeline.json 的階段對齊：
// 0–400 前傾撐住、400–1200 前腳掌蹬地、1200–2400 一步一步推、2400–3200 背保持平直。
// 動作內容照 exercises.json 的 steps。只示範正確動作。
import { add, scale, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Box, Mark, Rig } from '../types';

const DURATION = 3200;
/** 一隻腳的步伐週期：地上 960ms（蹬地）＋ 空中 640ms（收腿）；另一隻腳錯開半個週期 */
const CYCLE = 1600;

/** 上半身前傾 0.72 弧度（約 41°），骨盆高度配合後腳完全蹬伸（960ms 髖到腳踝 ≈ 0.875、膝屈約 21°），頭到後腳跟成一直線 */
const BEND = 0.72;
const PELVIS_Y = 0.83;

/** 雪橇把手：兩根直立柱，雙手握在上面 */
const HANDLE_X = 0.22;
const HANDLE_Z = 0.8;
const HANDLE_Y = 1.05;

const FOOT_X = 0.12;
/** 一隻腳的步伐關鍵點：t＝週期內毫秒、a＝腳踝 [z, y]、o＝腳尖相對腳踝 [y, z] */
interface LegKey {
  t: number;
  a: [number, number];
  o: [number, number];
}

/**
 * 前腳掌著地點（腳尖）在地上等速往後移：z 從 0.44 到 -0.48，離地 y = 0.02。
 * 著地後約過重心前（280 ms）就開始抬起腳跟、改用前腳掌推地，最後在 960 ms 前腳掌蹬到底。
 * 用「腳尖位置」反推腳踝，所以腳尖全程等速不滑動、也不會沉進地板。
 */
const legKeys: LegKey[] = [
  { t: 0, a: [0.27, 0.08], o: [-0.06, 0.17] }, // 前腳著地踩穩（toe = [0.02, 0.44]）
  { t: 280, a: [0.0037, 0.086], o: [-0.066, 0.168] }, // 過重心前腳跟開始抬起（toe = [0.02, 0.1717]）
  { t: 620, a: [-0.2952, 0.132], o: [-0.112, 0.141] }, // 腳跟抬高、前腳掌持續推地（toe = [0.02, -0.1542]）
  { t: 960, a: [-0.578, 0.17], o: [-0.15, 0.098] }, // 前腳掌蹬到底（toe = [0.02, -0.48]，髖到腳踝 ≈ 0.875）
  { t: 1120, a: [-0.44, 0.32], o: [-0.11, 0.12] }, // 離地，小腿往後上方收
  { t: 1280, a: [-0.1, 0.42], o: [-0.1, 0.13] }, // 膝蓋帶著往前收
  { t: 1440, a: [0.2, 0.23], o: [-0.06, 0.17] }, // 腳往前伸準備著地
  { t: 1600, a: [0.27, 0.08], o: [-0.06, 0.17] },
];

function legAt(t: number): { a: [number, number]; o: [number, number] } {
  const tt = ((t % CYCLE) + CYCLE) % CYCLE;
  for (let i = 1; i < legKeys.length; i++) {
    const [p, q] = [legKeys[i - 1], legKeys[i]];
    if (tt <= q.t) {
      const k = (tt - p.t) / (q.t - p.t);
      const mix = (x: number, y: number) => x + (y - x) * k;
      return { a: [mix(p.a[0], q.a[0]), mix(p.a[1], q.a[1])], o: [mix(p.o[0], q.o[0]), mix(p.o[1], q.o[1])] };
    }
  }
  return legKeys[0];
}

function poseAtTime(t: number): Pose {
  const l = legAt(t);
  const r = legAt(t + CYCLE / 2);
  // 每一步骨盆輕輕上下一點點
  const bob = -0.012 * Math.cos((2 * Math.PI * t) / (CYCLE / 2));
  return {
    pelvis: [0, PELVIS_Y + bob, 0],
    twist: 0,
    lean: 0,
    bend: BEND,
    shrug: 0,
    // 手用世界座標，固定握在把手上
    handL: [-HANDLE_X, HANDLE_Y, HANDLE_Z],
    handR: [HANDLE_X, HANDLE_Y, HANDLE_Z],
    footL: [-FOOT_X, l.a[1], l.a[0]],
    footR: [FOOT_X, r.a[1], r.a[0]],
    toeL: [-0.02, l.o[0], l.o[1]],
    toeR: [0.02, r.o[0], r.o[1]],
  };
}

/** 兩隻腳的關鍵點各自是分段直線，取聯集當關鍵影格，連續播放就是等速 */
const times = (() => {
  const set = new Set<number>([0, DURATION]);
  for (let t = 0; t <= DURATION; t += 200) set.add(t);
  for (let c = 0; c < DURATION / CYCLE; c++) {
    for (const k of legKeys) {
      set.add(c * CYCLE + k.t);
      set.add((c * CYCLE + k.t + CYCLE / 2) % DURATION);
    }
  }
  return [...set].filter((t) => t >= 0 && t <= DURATION).sort((a, b) => a - b);
})();

const correct: Keyframe[] = times.map((t) => ({ t, pose: poseAtTime(t), ease: 'linear' }));

/** 雪橇：低矮的底座、兩根直立把手、上面放幾片槓片。不會動，全部用方塊拼 */
const boxes: Box[] = [
  // 兩條滑軌
  { center: [-0.3, 0.035, 0.86], size: [0.06, 0.07, 0.68] },
  { center: [0.3, 0.035, 0.86], size: [0.06, 0.07, 0.68] },
  // 底板
  { center: [0, 0.1, 0.86], size: [0.62, 0.05, 0.6], material: 'pad' },
  // 槓片
  { center: [0, 0.2, 1.0], size: [0.4, 0.16, 0.3], material: 'pad' },
  // 兩根直立把手
  { center: [-HANDLE_X, 0.72, HANDLE_Z], size: [0.05, 1.2, 0.05] },
  { center: [HANDLE_X, 0.72, HANDLE_Z], size: [0.05, 1.2, 0.05] },
  // 把手頂端的橘色握套
  { center: [-HANDLE_X, 1.1, HANDLE_Z], size: [0.07, 0.2, 0.07], material: 'accent' },
  { center: [HANDLE_X, 1.1, HANDLE_Z], size: [0.07, 0.2, 0.07], material: 'accent' },
];

const sledPush: Rig = {
  durationMs: DURATION,
  views: [
    { id: 'side', yaw: -90, pitch: 6 },
    { id: 'angle', yaw: -50, pitch: 16 },
  ],
  handSpace: 'world',
  correct,
  boxes,
  marks: ({ joints }) => {
    const marks: Mark[] = [];
    // 往前推：畫在人和把手上方
    marks.push({ kind: 'arrow', from: [0, 1.62, 0.1], to: [0, 1.62, 0.9], tone: 'accent', text: '往前推' });

    // 背打直：從頭沿著上半身一路延伸到後腳跟，畫成一條斜線
    const dir: Vec = [0, Math.cos(BEND), Math.sin(BEND)];
    const top = add(joints.head, scale(dir, 0.16));
    const bottom = add(joints.pelvis, scale(dir, -0.9));
    marks.push({ kind: 'line', from: top, to: bottom, tone: 'good', dashed: true });
    // 標籤放在背線左上方空白處，避開後腳小腿與上方推的箭頭
    marks.push({ kind: 'label', at: [-0.08, 1.34, -0.3], text: '背打直不低頭', tone: 'good' });
    return marks;
  },
};

export default sledPush;
