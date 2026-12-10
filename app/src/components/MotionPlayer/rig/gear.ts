// 幾個動作共用的器材畫法。
import { add, normalize, scale, type Vec } from './skeleton';
import type { Box, Prop } from './types';

/**
 * 啞鈴：握把穿過手（axis 是握把方向，世界座標），兩端各一片槓片。
 * 掌心朝前／朝下時 axis 是左右 [1,0,0]；掌心相對（中立握）時是前後 [0,0,1]。
 */
export function dumbbell(hand: Vec, axis: Vec = [1, 0, 0]): Prop[] {
  const d = normalize(axis);
  const at = (k: number) => add(hand, scale(d, k));
  const grip = 0.07;
  const plate = 0.04;
  return [
    { kind: 'rod', a: at(-grip), b: at(grip), r: 0.016, depth: 0.01 },
    { kind: 'rod', a: at(grip), b: at(grip + plate), r: 0.06, depth: 0.01 },
    { kind: 'rod', a: at(-grip - plate), b: at(-grip), r: 0.06, depth: 0.01 },
  ];
}

/** 平椅：坐墊（pad）＋兩支椅腳，沿 z 方向擺。top＝坐墊上緣高度，從 z0 到 z1 */
export function flatBench(top: number, z0: number, z1: number, x = 0): Box[] {
  const pad = 0.07;
  const len = z1 - z0;
  const legY = (top - pad) / 2;
  return [
    { center: [x, top - pad / 2, (z0 + z1) / 2], size: [0.3, pad, len], material: 'pad' },
    { center: [x, legY, z0 + 0.12], size: [0.36, top - pad, 0.06] },
    { center: [x, legY, z1 - 0.12], size: [0.36, top - pad, 0.06] },
    { center: [x, top - pad - 0.03, (z0 + z1) / 2], size: [0.1, 0.06, len - 0.1] },
  ];
}
