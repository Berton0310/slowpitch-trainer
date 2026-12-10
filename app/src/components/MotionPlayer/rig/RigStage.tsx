// 把骨架投影成 2D 人偶畫在 SVG 上。
// 手腳是「頭粗尾細」的圓柱外形，先畫離鏡頭遠的、再畫近的；遠的顏色深一點，看得出前後。
// 光從畫面左上方來：器材的每個面依角度分明暗，人偶加一道淡淡的反光。
import { useId, useMemo, type ReactNode } from 'react';
import type { View } from '../timeline';
import { add, mid, normalize, poseAt, scale, solvePose, sub, type Vec } from './skeleton';
import type { Box, Mark, Material, Prop, Rig, RigView, Tone } from './types';

/** 畫布 9:16，和影片規格一樣 */
const W = 900;
const H = 1600;
/** 上方 12%、下方 18% 留給疊字；左右也留一點 */
const SAFE = { x0: W * 0.08, x1: W * 0.92, y0: H * 0.15, y1: H * 0.79 };
/** 每公尺最多幾像素 */
const MAX_SCALE = 560;

const TONES: Record<Tone, string> = {
  accent: '#e6f05a',
  good: '#3ecf8e',
  bad: '#ff6b6b',
  pull: '#8fb8ff',
};
/** 人偶和器材的外框色，比背景（夜場深綠）再暗一點，像貼紙的描邊 */
const INK = '#08090a';

type RGB = [number, number, number];
/** [近的顏色, 遠的顏色] */
type Palette = [RGB, RGB];
const SKIN: Palette = [
  [238, 242, 232],
  [128, 146, 136],
];
const SHORTS: Palette = [
  [72, 84, 104],
  [42, 49, 61],
];
const SHOES: Palette = [
  [230, 240, 90],
  [146, 154, 50],
];
const MATERIALS: Record<Material, RGB> = {
  metal: [56, 72, 66],
  accent: [230, 240, 90],
  pad: [42, 58, 50],
  skin: [238, 242, 232],
};

const rgb = (c: RGB) => `rgb(${c.map(Math.round).join(',')})`;
const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map((i) => b[i] + (a[i] - b[i]) * k) as RGB;

interface Camera {
  right: Vec;
  up: Vec;
  toward: Vec;
}

function camera({ yaw, pitch }: RigView): Camera {
  const y = (yaw * Math.PI) / 180;
  const p = (pitch * Math.PI) / 180;
  return {
    right: [Math.cos(y), 0, -Math.sin(y)],
    up: [-Math.sin(y) * Math.sin(p), Math.cos(p), -Math.cos(y) * Math.sin(p)],
    toward: [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)],
  };
}

const dot3 = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function boxCorners({ center, size }: Box): Vec[] {
  const out: Vec[] = [];
  for (const sx of [-0.5, 0.5])
    for (const sy of [-0.5, 0.5])
      for (const sz of [-0.5, 0.5]) out.push(add(center, [size[0] * sx, size[1] * sy, size[2] * sz]));
  return out;
}

/** 方塊的六個面：法線和四個角 */
function boxFaces({ center, size }: Box): { normal: Vec; corners: Vec[] }[] {
  const h = scale(size, 0.5);
  const faces: { normal: Vec; corners: Vec[] }[] = [];
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      const normal: Vec = [0, 0, 0];
      normal[axis] = sign;
      const [u, v] = [0, 1, 2].filter((i) => i !== axis);
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => {
        const p: Vec = [0, 0, 0];
        p[axis] = sign * h[axis];
        p[u] = a * h[u];
        p[v] = b * h[v];
        return add(center, p);
      });
      faces.push({ normal, corners });
    }
  }
  return faces;
}

function circle(center: Vec, r: number, n = 32): Vec[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return add(center, [Math.cos(a) * r, 0, Math.sin(a) * r]);
  });
}

type P2 = [number, number];

/** 兩個圓用外切線連起來的形狀（頭粗尾細的肢體）。回傳 SVG path。 */
function capsule(a: P2, b: P2, ra: number, rb: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy);
  const f = (n: number) => n.toFixed(1);
  const disc = (c: P2, r: number) => `M${f(c[0] - r)} ${f(c[1])}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;
  if (d < Math.abs(ra - rb) + 0.5) return disc(ra >= rb ? a : b, Math.max(ra, rb));
  const ux = dx / d;
  const uy = dy / d;
  const k = (ra - rb) / d;
  const c = Math.sqrt(Math.max(0, 1 - k * k));
  const v1: P2 = [ux * k - uy * c, uy * k + ux * c];
  const v2: P2 = [ux * k + uy * c, uy * k - ux * c];
  const pts: P2[] = [
    [a[0] + v1[0] * ra, a[1] + v1[1] * ra],
    [b[0] + v1[0] * rb, b[1] + v1[1] * rb],
    [b[0] + v2[0] * rb, b[1] + v2[1] * rb],
    [a[0] + v2[0] * ra, a[1] + v2[1] * ra],
  ];
  return `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z${disc(a, ra)}${disc(b, rb)}`;
}

/** 依角度算出縮放和位置，讓整支動作都待在安全區內、不會晃動 */
function useFit(rig: Rig, view: RigView) {
  return useMemo(() => {
    const cam = camera(view);
    const points: Vec[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = (rig.durationMs * i) / 24;
      const pose = poseAt(rig.correct, t);
      const j = solvePose(pose, rig.handSpace);
      points.push(...Object.values(j), add(j.head, [0, 0.14, 0]));
      // 會動的器材（雪橇、橫桿、啞鈴）也要放進畫面
      for (const prop of rig.props?.({ t, pose, joints: j }) ?? []) {
        if (prop.kind === 'rod') points.push(prop.a, prop.b);
        else if (prop.kind === 'cable') points.push(prop.from, prop.to);
        else points.push(...boxCorners(prop.box));
      }
    }
    for (const box of rig.boxes) points.push(...boxCorners(box));
    const xs = points.map((p) => dot3(p, cam.right));
    const ys = points.map((p) => dot3(p, cam.up));
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const fit = Math.min((SAFE.x1 - SAFE.x0) / (maxX - minX), (SAFE.y1 - SAFE.y0) / (maxY - minY), MAX_SCALE);
    const s = fit * (rig.frame?.zoom ?? 1);
    // 畫面中心：預設是整體範圍的中心；有 frame 時改成 focus 那一點
    const midX = rig.frame ? dot3(rig.frame.focus, cam.right) : (minX + maxX) / 2;
    const midY = rig.frame ? dot3(rig.frame.focus, cam.up) : (minY + maxY) / 2;
    const cx = (SAFE.x0 + SAFE.x1) / 2 - midX * s;
    const cy = (SAFE.y0 + SAFE.y1) / 2 + midY * s;
    const project = (p: Vec): P2 => [cx + dot3(p, cam.right) * s, cy - dot3(p, cam.up) * s];
    const depth = (p: Vec) => dot3(p, cam.toward);
    // 光從畫面左上、稍微偏鏡頭這邊打過來
    const light = normalize(add(add(scale(cam.right, -0.55), scale(cam.up, 0.75)), scale(cam.toward, 0.45)));
    return { cam, project, depth, s, light };
  }, [rig, view]);
}

interface Part {
  depth: number;
  node: ReactNode;
}

/** 一節肢體：[起點, 終點, 起點半徑, 終點半徑, 顏色] */
type Bone = [Vec, Vec, number, number, Palette];

interface Props {
  rig: Rig;
  view: View;
  t: number;
  title: string;
}

export default function RigStage({ rig, view, t, title }: Props) {
  const uid = useId().replace(/:/g, '');
  const rigView = rig.views.find((v) => v.id === view) ?? rig.views[0];
  const { cam, project, depth, s, light } = useFit(rig, rigView);
  const pose = poseAt(rig.correct, t);
  const j = solvePose(pose, rig.handSpace);
  const ctx = { t, pose, joints: j };

  const pelvisDepth = depth(j.pelvis);
  /** 0＝最遠、1＝最近 */
  const nearness = (p: Vec) => Math.min(1, Math.max(0, 0.58 + (depth(p) - pelvisDepth) / 0.42));
  const tint = (palette: Palette, p: Vec) => rgb(mix(palette[0], palette[1], nearness(p)));
  const pts = (list: Vec[]) => list.map((p) => project(p).map((n) => n.toFixed(1)).join(',')).join(' ');
  const outline = 0.016 * s;

  // ---------- 人偶 ----------
  // 同一隻手腳先畫全部外框、再畫全部顏色，關節處才不會有接縫
  const limb = (key: string, bones: Bone[]): Part => {
    const flat = bones.map(([a, b, ra, rb, palette]) => ({
      a: project(a),
      b: project(b),
      ra: ra * s,
      rb: rb * s,
      fill: tint(palette, mid(a, b)),
      skin: palette === SKIN,
    }));
    return {
      depth: depth(mid(bones[0][0], bones[bones.length - 1][1])),
      node: (
        <g key={key}>
          {flat.map((b, i) => (
            <path key={`o${i}`} d={capsule(b.a, b.b, b.ra + outline, b.rb + outline)} fill={INK} />
          ))}
          {flat.map((b, i) => (
            <path key={`f${i}`} d={capsule(b.a, b.b, b.ra, b.rb)} fill={b.fill} />
          ))}
          {flat
            .filter((b) => b.skin)
            .map((b, i) => {
              // 反光往畫面左上偏移
              const r = Math.min(b.ra, b.rb);
              const [ox, oy] = [-0.32 * r, -0.42 * r];
              return (
                <path
                  key={`h${i}`}
                  d={capsule([b.a[0] + ox, b.a[1] + oy], [b.b[0] + ox, b.b[1] + oy], b.ra * 0.38, b.rb * 0.38)}
                  fill="#ffffff"
                  opacity={0.16}
                />
              );
            })}
        </g>
      ),
    };
  };

  const parts: Part[] = [];
  for (const side of ['L', 'R'] as const) {
    const hip = j[`hip${side}`];
    const knee = j[`knee${side}`];
    const shortsEnd = add(hip, scale(sub(knee, hip), 0.38));
    parts.push(
      limb(`leg${side}`, [
        [j[`ankle${side}`], j[`toe${side}`], 0.042, 0.036, SHOES],
        [knee, j[`ankle${side}`], 0.056, 0.038, SKIN],
        [hip, knee, 0.082, 0.058, SKIN],
        [hip, shortsEnd, 0.09, 0.08, SHORTS],
      ]),
      limb(`arm${side}`, [
        [j[`shoulder${side}`], j[`elbow${side}`], 0.054, 0.041, SKIN],
        [j[`elbow${side}`], j[`hand${side}`], 0.041, 0.031, SKIN],
        [j[`hand${side}`], j[`hand${side}`], 0.037, 0.037, SKIN],
      ]),
    );
  }

  // 軀幹：胸口到腰是皮膚色，腰以下是短褲；圓角靠粗描邊做出來
  {
    const chest = pts([j.shoulderL, j.shoulderR, j.waistR, j.beltR, j.beltL, j.waistL]);
    const shorts = pts([j.beltL, j.beltR, j.hipOuterR, j.hipOuterL]);
    const round = 0.1 * s;
    const [dl, dr] = [project(j.shoulderL), project(j.shoulderR)];
    const delt = 0.062 * s;
    parts.push({
      depth: depth(mid(j.chest, j.pelvis)),
      node: (
        <g key="torso" strokeLinejoin="round">
          <polygon points={chest} fill={INK} stroke={INK} strokeWidth={round + outline * 2} />
          <polygon points={shorts} fill={INK} stroke={INK} strokeWidth={round + outline * 2} />
          <circle cx={dl[0]} cy={dl[1]} r={delt + outline} fill={INK} />
          <circle cx={dr[0]} cy={dr[1]} r={delt + outline} fill={INK} />
          <polygon points={chest} fill={tint(SKIN, j.chest)} stroke={tint(SKIN, j.chest)} strokeWidth={round} />
          <polygon points={shorts} fill={tint(SHORTS, j.pelvis)} stroke={tint(SHORTS, j.pelvis)} strokeWidth={round} />
          <circle cx={dl[0]} cy={dl[1]} r={delt} fill={tint(SKIN, j.shoulderL)} />
          <circle cx={dr[0]} cy={dr[1]} r={delt} fill={tint(SKIN, j.shoulderR)} />
        </g>
      ),
    });
  }

  // 脖子和頭
  {
    const [hx, hy] = project(j.head);
    const r = 0.1 * s;
    const n0 = project(j.neck);
    const n1 = project(mid(j.neck, j.head));
    parts.push({
      depth: depth(j.head) + 0.04,
      node: (
        <g key="head">
          <path d={capsule(n0, n1, 0.045 * s + outline, 0.04 * s + outline)} fill={INK} />
          <circle cx={hx} cy={hy} r={r + outline} fill={INK} />
          <path d={capsule(n0, n1, 0.045 * s, 0.04 * s)} fill={tint(SKIN, j.neck)} />
          <circle cx={hx} cy={hy} r={r} fill={tint(SKIN, j.head)} />
          <circle cx={hx - r * 0.32} cy={hy - r * 0.36} r={r * 0.42} fill="#ffffff" opacity={0.18} />
        </g>
      ),
    });
  }

  // ---------- 器材 ----------
  const boxPart = (key: string, box: Box, extra = 0): Part => {
    const base = MATERIALS[box.material ?? 'metal'];
    const faces = boxFaces(box).filter((f) => dot3(f.normal, cam.toward) > 0.001);
    return {
      depth: depth(box.center) + extra,
      node: (
        <g key={key} strokeLinejoin="round">
          {faces.map((f, k) => {
            const lit = 0.45 + 0.75 * Math.max(0, dot3(f.normal, light));
            return (
              <polygon
                key={k}
                points={pts(f.corners)}
                fill={rgb(base.map((c) => Math.min(255, c * lit)) as RGB)}
                stroke={INK}
                strokeWidth={2.5}
              />
            );
          })}
        </g>
      ),
    };
  };
  rig.boxes.forEach((box, i) => parts.push(boxPart(`box${i}`, box)));

  const propPart = (key: string, prop: Prop): Part => {
    if (prop.kind === 'box') return boxPart(key, prop.box, prop.depth);
    if (prop.kind === 'cable') {
      const [a, b] = [project(prop.from), project(prop.to)];
      const r = 0.05 * s;
      return {
        depth: depth(mid(prop.from, prop.to)) + (prop.depth ?? 0),
        node: (
          <g key={key}>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={INK} strokeWidth={8} strokeLinecap="round" />
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#c9d0da" strokeWidth={3.5} strokeLinecap="round" />
            {prop.wheel && (
              <>
                <circle cx={a[0]} cy={a[1]} r={r} fill="#2b3139" stroke={INK} strokeWidth={4} />
                <circle cx={a[0]} cy={a[1]} r={r * 0.62} fill="none" stroke="#7d8794" strokeWidth={3} />
                <circle cx={a[0]} cy={a[1]} r={r * 0.2} fill="#c9d0da" />
              </>
            )}
          </g>
        ),
      };
    }
    const [a, b] = [project(prop.a), project(prop.b)];
    const [ra, rb] = [prop.r * s, (prop.rb ?? prop.r) * s];
    const base = MATERIALS[prop.material ?? 'metal'];
    // 圓柱上緣亮一點，看起來有體積
    const sheen = Math.min(ra, rb) * 0.35;
    return {
      depth: depth(mid(prop.a, prop.b)) + (prop.depth ?? 0),
      node: (
        <g key={key}>
          <path d={capsule(a, b, ra + 3, rb + 3)} fill={INK} />
          <path d={capsule(a, b, ra, rb)} fill={rgb(base)} />
          <path
            d={capsule([a[0], a[1] - sheen], [b[0], b[1] - sheen], ra * 0.4, rb * 0.4)}
            fill="#ffffff"
            opacity={0.14}
          />
        </g>
      ),
    };
  };
  (rig.props?.(ctx) ?? []).forEach((prop, i) => parts.push(propPart(`prop${i}`, prop)));

  parts.sort((a, b) => a.depth - b.depth);

  // ---------- 地板：淡淡的格線，往外漸漸消失 ----------
  const feet = mid(j.ankleL, j.ankleR);
  const floorCenter: Vec = [feet[0] + 0.3, 0, feet[2]];
  const [fx, fy] = project(floorCenter);
  const grid: [Vec, Vec][] = [];
  for (let v = -1.6; v <= 1.61; v += 0.4) {
    grid.push([
      [floorCenter[0] + v, 0, -1.6],
      [floorCenter[0] + v, 0, 1.6],
    ]);
    grid.push([
      [floorCenter[0] - 1.6, 0, v],
      [floorCenter[0] + 1.6, 0, v],
    ]);
  }

  return (
    <svg className="player-media rig" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
      <defs>
        <radialGradient id={`${uid}bg`} cx="50%" cy="36%" r="75%">
          <stop offset="0" stopColor="#26292e" />
          <stop offset="0.55" stopColor="#17191c" />
          <stop offset="1" stopColor="#0d0e10" />
        </radialGradient>
        <radialGradient id={`${uid}floor`} cx={fx} cy={fy} r={1.5 * s} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id={`${uid}fade`}>
          <rect width={W} height={H} fill={`url(#${uid}floor)`} />
        </mask>
        <filter id={`${uid}soft`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={0.05 * s} />
        </filter>
        <filter id={`${uid}glow`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      <rect width={W} height={H} fill={`url(#${uid}bg)`} />
      <g mask={`url(#${uid}fade)`} stroke="#ffffff" strokeOpacity={0.07} strokeWidth={2}>
        {grid.map(([a, b], i) => {
          const [p, q] = [project(a), project(b)];
          return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} />;
        })}
      </g>
      <polygon points={pts(circle([feet[0] + 0.05, 0, feet[2]], 0.42))} fill="#000" opacity={0.55} filter={`url(#${uid}soft)`} />

      {parts.map((p) => p.node)}

      {rig.marks(ctx).map((mark, i) => (
        <MarkShape key={i} mark={mark} project={project} glow={`url(#${uid}glow)`} />
      ))}
    </svg>
  );
}

// ---------- 標示 ----------

/** 實心圓角標籤，跟 app 上方的階段文字同一種樣子 */
function Pill({ x, y, text, color }: { x: number; y: number; text: string; color: string }) {
  // 中文字寬約等於字級（34px），左右再留 24px
  const w = text.length * 36 + 48;
  const h = 62;
  const cx = Math.min(W - w / 2 - 12, Math.max(w / 2 + 12, x));
  return (
    <g>
      <rect x={cx - w / 2} y={y - h / 2} width={w} height={h} rx={h / 2} fill={color} stroke={INK} strokeWidth={4} />
      <text x={cx} y={y + 1} className="rig-label" fill="#101113" textAnchor="middle" dominantBaseline="middle">
        {text}
      </text>
    </g>
  );
}

function MarkShape({ mark, project, glow }: { mark: Mark; project: (p: Vec) => P2; glow: string }) {
  const color = TONES[mark.tone];
  if (mark.kind === 'label') {
    const [x, y] = project(mark.at);
    return <Pill x={x + (mark.dx ?? 0)} y={y + (mark.dy ?? 0)} text={mark.text} color={color} />;
  }
  const [a, b] = [project(mark.from), project(mark.to)];
  if (mark.kind === 'line') {
    return (
      <line
        x1={a[0]}
        y1={a[1]}
        x2={b[0]}
        y2={b[1]}
        stroke={color}
        strokeOpacity={0.85}
        strokeWidth={5}
        strokeDasharray={mark.dashed ? '4 14' : undefined}
        strokeLinecap="round"
      />
    );
  }
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // 箭頭正對鏡頭時投影太短，看不出方向，乾脆不畫
  if (len < 40) return null;
  const ux = (b[0] - a[0]) / len;
  const uy = (b[1] - a[1]) / len;
  const head = 40;
  const notch: P2 = [b[0] - ux * head * 0.8, b[1] - uy * head * 0.8];
  const wing: P2 = [-uy * head * 0.55, ux * head * 0.55];
  const back: P2 = [b[0] - ux * head, b[1] - uy * head];
  const tip = `${b[0]},${b[1]} ${back[0] + wing[0]},${back[1] + wing[1]} ${notch[0]},${notch[1]} ${back[0] - wing[0]},${back[1] - wing[1]}`;
  const shape = (
    <>
      <line x1={a[0]} y1={a[1]} x2={notch[0]} y2={notch[1]} strokeWidth={11} strokeLinecap="round" />
      <polygon points={tip} strokeWidth={6} strokeLinejoin="round" />
    </>
  );
  return (
    <g>
      <g stroke={color} fill={color} opacity={0.55} filter={glow}>
        {shape}
      </g>
      <g stroke={color} fill={color}>
        {shape}
      </g>
      {mark.text && (
        <Pill x={b[0] + ux * 70 + (mark.dx ?? 0)} y={b[1] + uy * 56 + (mark.dy ?? 0)} text={mark.text} color={color} />
      )}
    </g>
  );
}
