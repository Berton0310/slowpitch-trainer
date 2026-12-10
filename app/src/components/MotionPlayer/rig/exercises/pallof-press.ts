// 帕洛夫抗旋轉推舉的 2D 示範。時間和 public/motion/pallof-press/timeline.json 的階段對齊：
// 0–260 預備、260–1320 推出、1320–3080 頂住、3080–4140 收回、4140–4400 預備。
// 動作內容照 exercises.json 的 steps。只示範正確動作，常見錯誤用頁面上的文字說明。
import { add, mid, normalize, scale, sub, withPose, type Keyframe, type Pose, type Vec } from '../skeleton';
import type { Mark, Rig } from '../types';

/** 滑輪在胸口高度、人的右手邊約一步遠 */
const PULLEY: Vec = [0.72, 1.33, 0.15];

/** 起點：側身站、膝蓋微彎，雙手握把手貼在胸口正中間 */
const start: Pose = {
  pelvis: [0, 0.93, 0],
  twist: 0,
  lean: 0,
  bend: 0.04,
  shrug: 0,
  handL: [-0.035, 0.4, 0.15],
  handR: [0.035, 0.4, 0.15],
  footL: [-0.17, 0.08, -0.03],
  footR: [0.17, 0.08, -0.03],
};

/** 往正前方推到手臂伸直，身體完全不動 */
const pushed = withPose(start, {
  handL: [-0.035, 0.4, 0.52],
  handR: [0.035, 0.4, 0.52],
});

const correct: Keyframe[] = [
  { t: 0, pose: start },
  { t: 260, pose: start },
  { t: 1320, pose: pushed },
  { t: 3080, pose: pushed },
  { t: 4140, pose: start },
  { t: 4400, pose: start },
];

const between = (t: number, t0: number, t1: number) => t >= t0 && t < t1;

/** 兩肩連線往兩邊各延長一點，看肩膀平不平 */
function shoulderLine(l: Vec, r: Vec): [Vec, Vec] {
  const dir = scale(normalize(sub(r, l)), 0.13);
  return [sub(l, dir), add(r, dir)];
}

const pallofPress: Rig = {
  durationMs: 4400,
  views: [
    { id: 'angle', yaw: 38, pitch: 24 },
    { id: 'front', yaw: 0, pitch: 6 },
  ],
  correct,
  boxes: [
    // 滑輪機：底座、立柱、滑輪座
    { center: [0.86, 0.03, 0.15], size: [0.5, 0.06, 0.62] },
    { center: [0.86, 1.08, 0.15], size: [0.18, 2.1, 0.2] },
    { center: [0.755, 1.33, 0.15], size: [0.06, 0.13, 0.11], material: 'accent' },
  ],
  props: ({ joints }) => {
    const grip = mid(joints.handL, joints.handR);
    // 單手握把橫在兩手之間，比兩手各再長一點
    const half = scale(sub(joints.handR, joints.handL), 0.85);
    return [
      { kind: 'cable', from: PULLEY, to: grip, wheel: true },
      { kind: 'rod', a: sub(grip, half), b: add(grip, half), r: 0.025, depth: 0.01 },
    ];
  },
  marks: ({ t, joints }) => {
    const marks: Mark[] = [];
    const grip = mid(joints.handL, joints.handR);

    if (between(t, 260, 3080)) {
      marks.push({
        kind: 'arrow',
        // 畫在手的下方，不被手臂蓋住
        from: [0, 1.06, 0.2],
        to: [0, 1.06, 0.82],
        tone: 'accent',
        text: '往正前方推',
      });
    }
    if (between(t, 1320, 3080)) {
      const pull = scale(normalize(sub(PULLEY, grip)), 0.1);
      // 畫在繩子中段、指向機器，不跟手和推的箭頭擠在一起
      marks.push({ kind: 'arrow', from: add(grip, scale(pull, 2.6)), to: add(grip, scale(pull, 4.6)), tone: 'pull', text: '滑輪拉力', dx: -10, dy: 50 });
      const [a, b] = shoulderLine(joints.shoulderL, joints.shoulderR);
      marks.push({ kind: 'line', from: a, to: b, tone: 'good', dashed: true });
      marks.push({ kind: 'line', from: mid(joints.hipL, joints.hipR), to: add(joints.head, [0, 0.2, 0]), tone: 'good', dashed: true });
      marks.push({ kind: 'label', at: add(joints.head, [0, 0.3, 0]), text: '身體不轉不歪', tone: 'good' });
    }
    return marks;
  },
};

export default pallofPress;
