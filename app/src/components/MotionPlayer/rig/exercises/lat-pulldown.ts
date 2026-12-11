// 高位下拉的 2D 示範。時間和 public/motion/lat-pulldown/timeline.json 的階段對齊：
// 0–300 預備、300–1300 拉下（先壓肩 300–560，再手肘往下拉）、1300–1650 橫桿到下巴頂住、1650–3650 慢慢放回。
// 動作內容照 exercises.json 的 steps：手臂伸直舉高 → 先壓肩 → 手肘往下往兩側拉 → 慢慢放回。
// 手用世界座標，橫桿的 x／z 全程不變，所以橫桿「直直往下」；身體（骨盆、前彎）全程不動，不往後倒。
import { add, mid, sub, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Prop, Rig } from '../types';

/** 橫桿的位置：正前方約 16 公分，雙手各在中心外 30 公分（比肩膀稍寬） */
const BAR_Z = 0.16;
const GRIP = 0.3;
/** 滑輪在橫桿正上方，繩子垂直 */
const PULLEY: Vec = [0, 2.08, BAR_Z];

/** 坐墊上面的高度 */
const SEAT_TOP = 0.45;

/** 起點：坐穩、胸口微挺，手臂伸直舉高；肩膀還是聳著（被橫桿的重量往上拉） */
const start: Pose = {
  pelvis: [0, SEAT_TOP + 0.09, 0],
  twist: 0,
  lean: 0,
  bend: -0.05,
  shrug: 0.03,
  handL: [-GRIP, 1.555, BAR_Z],
  handR: [GRIP, 1.555, BAR_Z],
  footL: [-0.2, 0.08, 0.4],
  footR: [0.2, 0.08, 0.4],
  elbowPoleL: [-0.8, -0.3, -0.4],
  elbowPoleR: [0.8, -0.3, -0.4],
};

/** 先把肩膀往下壓，手臂還是伸直，橫桿跟著降一點點 */
const shoulderDown = withPose(start, {
  shrug: -0.01,
  handL: [-GRIP, 1.516, BAR_Z],
  handR: [GRIP, 1.516, BAR_Z],
});

/** 手肘往下、往身體兩側拉，橫桿到下巴和上胸之間 */
const pulled = withPose(start, {
  shrug: -0.01,
  handL: [-GRIP, 1.05, BAR_Z],
  handR: [GRIP, 1.05, BAR_Z],
  elbowPoleL: [-0.5, -1, -0.1],
  elbowPoleR: [0.5, -1, -0.1],
});

const correct: Keyframe[] = [
  { t: 0, pose: start },
  { t: 300, pose: start },
  { t: 560, pose: shoulderDown },
  { t: 1300, pose: pulled },
  { t: 1650, pose: pulled },
  { t: 3650, pose: start },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

const latPulldown: Rig = {
  durationMs: 3650,
  views: [
    { id: 'angle', yaw: 35, pitch: 10 },
    { id: 'side', yaw: 90, pitch: 6 },
  ],
  correct,
  handSpace: 'world',
  boxes: [
    // 機器：地面導軌、坐墊支柱、坐墊
    { center: [0, 0.02, -0.05], size: [0.1, 0.04, 1.0] },
    { center: [0, 0.2, 0.05], size: [0.1, 0.34, 0.12] },
    { center: [0, SEAT_TOP - 0.05, 0.08], size: [0.36, 0.1, 0.5], material: 'pad' },
    // 擋墊：剛好壓在大腿上方（大腿頂 ≈ 0.60），用外側的立柱撐住
    { center: [-0.13, 0.665, 0.3], size: [0.14, 0.09, 0.22], material: 'pad' },
    { center: [0.13, 0.665, 0.3], size: [0.14, 0.09, 0.22], material: 'pad' },
    { center: [-0.25, 0.665, 0.3], size: [0.1, 0.05, 0.05] },
    { center: [0.25, 0.665, 0.3], size: [0.1, 0.05, 0.05] },
    { center: [-0.3, 0.33, 0.3], size: [0.05, 0.66, 0.05] },
    { center: [0.3, 0.33, 0.3], size: [0.05, 0.66, 0.05] },
    // 背後的立柱、頂上橫臂和滑輪座
    { center: [0, 1.1, -0.45], size: [0.12, 2.2, 0.12] },
    { center: [0, 2.16, -0.13], size: [0.08, 0.06, 0.66] },
    { center: [0, 2.13, BAR_Z], size: [0.08, 0.08, 0.08], material: 'accent' },
  ],
  props: ({ joints }) => {
    const grip = mid(joints.handL, joints.handR);
    // 橫桿比兩手各再長一點，兩端微微彎的樣子省略
    const ext: Vec = [0.17, 0, 0];
    // 兩手都是正手握（掌心朝前）：前臂在橫桿後面、手指從上面包過來。
    // 整條手臂是一個圖層，斜前方看時近側手臂會排到橫桿前、遠側排到後面，看起來像一正一反；
    // 所以橫桿往前多推一點蓋過兩條前臂，再在兩手各補一段包住橫桿的手指，兩手畫法一致。
    const fist: Vec = [0.045, 0, 0];
    const fingers = (hand: Vec): Prop => ({
      kind: 'rod',
      a: sub(hand, fist),
      b: add(hand, fist),
      r: 0.03,
      material: 'skin',
      depth: 0.5,
    });
    return [
      { kind: 'cable', from: PULLEY, to: grip, wheel: true },
      { kind: 'rod', a: sub(joints.handL, ext), b: add(joints.handR, ext), r: 0.02, depth: 0.15 },
      fingers(joints.handL),
      fingers(joints.handR),
    ];
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    if (between(t, 300, 620)) {
      marks.push({ kind: 'label', at: add(joints.shoulderR, [0.2, 0.25, 0.1]), text: '肩膀先下壓', tone: 'accent' });
    }
    if (between(t, 620, 3300)) {
      marks.push({ kind: 'arrow', from: [-0.1, 1.5, 0.62], to: [-0.1, 1.08, 0.62], tone: 'accent', text: '橫桿直直往下' });
      // 背打直的參考線：骨盆往上穿過頭頂，身體不往後倒
      marks.push({
        kind: 'line',
        from: add(joints.pelvis, [0, 0.05, 0]),
        to: add(joints.head, [0, 0.2, 0]),
        tone: 'good',
        dashed: true,
      });
    }
    if (between(t, 1000, 3000)) {
      marks.push({ kind: 'label', at: add(joints.head, [0, 0.33, 0]), text: '身體不後倒', tone: 'good' });
    }
    return marks;
  },
};

export default latPulldown;
