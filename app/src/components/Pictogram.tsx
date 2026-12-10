// 每個動作的線條圖示。白色是身體、灰色是遠側手腳、橘色是器材和移動方向。
import type { ReactNode } from 'react';

const head = (x: number, y: number) => <circle className="pg-head" cx={x} cy={y} r="7" />;
const body = (d: string) => <path className="pg-body" d={d} />;
const far = (d: string) => <path className="pg-far" d={d} />;
const gear = (d: string) => <path className="pg-gear" d={d} />;
const path = (d: string) => <path className="pg-path" d={d} />;
const weight = (x: number, y: number) => <path className="pg-weight" d={`M${x - 7} ${y}h14M${x - 7} ${y - 4}v8M${x + 7} ${y - 4}v8`} />;
/** 滑輪機的立柱和滑輪 */
const tower = (pulleyY: number) => (
  <>
    {gear('M9 10V91M4 91h14')}
    <circle className="pg-pulley" cx="11" cy={pulleyY} r="4" />
  </>
);

const FIGURES: Record<string, ReactNode> = {
  'sled-push': (
    <>
      {far('M34 59 23 74 10 90')}
      {gear('M62 88h30M68 88V40')}
      <rect className="pg-fill" x="75" y="69" width="15" height="15" rx="3" />
      {body('M49 42 34 59 48 70 41 90M49 42 57 53 68 47')}
      {head(56, 31)}
    </>
  ),
  'db-rdl': (
    <>
      {far('M37 52 34 70 31 90h7')}
      {body('M61 40 37 52 45 70 44 90h9M61 40 60 66')}
      {head(72, 34)}
      {weight(60, 69)}
      {path('M76 50v26m-4-5 4 5 4-5')}
    </>
  ),
  'split-squat': (
    <>
      {gear('M7 66h22M11 66v24M25 66v24')}
      {far('M49 54 40 75 22 62')}
      {body('M54 32 49 54 70 67 68 90h9M54 32 57 57')}
      {head(56, 20)}
      {weight(57, 61)}
    </>
  ),
  'db-squat': (
    <>
      {body('M50 31v24M50 55 31 67 33 90h-8M50 55 69 67 67 90h8M50 34 30 43 28 61M50 34 70 43 72 61')}
      {head(50, 19)}
      {weight(28, 65)}
      {weight(72, 65)}
    </>
  ),
  'cable-rotation': (
    <>
      {tower(41)}
      {gear('M14 41 77 43')}
      {far('M51 56 39 72 34 90h-6')}
      {body('M54 33 51 56 65 72 67 90h8M54 36 65 47 77 43')}
      {head(55, 21)}
      {path('M62 22q22 0 26 17m-7-3 7 5 3-9')}
    </>
  ),
  'lateral-bound': (
    <>
      {path('M12 88Q42 54 84 82m-9 0 9 1-2-9')}
      {far('M46 50 29 58 16 51')}
      {body('M56 31 46 50 61 59 68 74h8M56 31 72 40 80 32M56 31 40 36 31 28')}
      {head(62, 20)}
    </>
  ),
  'lat-pulldown': (
    <>
      {gear('M50 3v10M20 13h60M33 74h34M50 74v16')}
      {body('M50 43v24M50 46 31 40 28 14M50 46 69 40 72 14M50 66 34 71v19M50 66 66 71v19')}
      {head(50, 31)}
      {path('M13 24v18m-4-5 4 5 4-5M87 24v18m-4-5 4 5 4-5')}
    </>
  ),
  'high-low-chop': (
    <>
      {tower(15)}
      {gear('M14 15 74 63')}
      {far('M50 57 39 73 35 90h-6')}
      {body('M54 34 50 57 64 73 66 90h8M54 37 60 55 74 63')}
      {head(56, 22)}
      {path('M70 24 88 54m-8-4 8 5 1-10')}
    </>
  ),
  'pallof-press': (
    <>
      {tower(43)}
      {gear('M14 43h70')}
      {body('M47 31v26M47 57 36 73 33 90h-6M47 57 60 73 63 90h6M47 39 63 47 84 43')}
      {head(47, 19)}
      {path('M65 27h25m-7-6 7 6-7 6')}
    </>
  ),
  'cable-ext-rot': (
    <>
      {tower(52)}
      {gear('M14 52 79 42')}
      {far('M49 34 40 46 40 60')}
      {body('M49 30v28M49 58 41 74v16h-6M49 58 59 74v16h6M49 34 58 52 79 42')}
      {head(49, 18)}
      {path('M70 61q18-3 19-18m-6 5 6-6 4 8')}
    </>
  ),
  'face-pull': (
    <>
      {gear('M30 24 50 9 70 24M50 3v6')}
      {body('M50 43v23M50 66 40 90h-6M50 66 60 90h6M50 48 25 45 30 23M50 48 75 45 70 23')}
      {head(50, 31)}
      {path('M13 20 8 33m-2-8 2 8 7-5M87 20l5 13m2-8-2 8-7-5')}
    </>
  ),
  'wrist-forearm': (
    <>
      {gear('M8 66h56M16 66v24M56 66v24')}
      {body('M17 24 20 55h42l14-10')}
      {weight(78, 42)}
      {head(19, 12)}
      {path('M88 62q8-15 0-34m-3 9 3-9 7 5')}
    </>
  ),
  'db-bench-press': (
    <>
      {gear('M12 64h60M20 64v26M64 64v26')}
      {far('M60 56 72 44 76 90')}
      {body('M24 56h36M60 56 70 46 82 90h6M32 56 34 30')}
      {head(16, 54)}
      {weight(34, 27)}
      {path('M48 48V24m-4 5 4-5 4 5')}
    </>
  ),
  'cable-fly': (
    <>
      {tower(36)}
      {gear('M14 36 44 50')}
      {body('M56 32v26M56 58 48 74 46 90h-6M56 58 64 74 66 90h6M56 36 44 50M56 36 72 50')}
      {head(56, 20)}
      {path('M30 22q16-8 22 6m-1-8 1 8-7-2')}
    </>
  ),
  'push-up': (
    <>
      {gear('M6 90h88')}
      {body('M68 56 12 84h-4M68 56 66 88')}
      {head(78, 52)}
      {path('M88 50v26m-4-5 4 5 4-5')}
    </>
  ),
  'db-shoulder-press': (
    <>
      {gear('M30 64h40M34 64v26M66 64v26')}
      {body('M50 36v26M50 62 36 66 34 90M50 62 64 66 66 90M50 39 34 32 34 14M50 39 66 32 66 14')}
      {head(50, 24)}
      {weight(34, 12)}
      {weight(66, 12)}
      {path('M14 40V18m-4 5 4-5 4 5M86 40V18m-4 5 4-5 4 5')}
    </>
  ),
  'db-lateral-raise': (
    <>
      {body('M50 34v26M50 60 42 90h-6M50 60 58 90h6M50 37 30 39 14 38M50 37 70 39 86 38')}
      {head(50, 22)}
      {weight(14, 38)}
      {weight(86, 38)}
      {path('M22 64 12 50m0 7v-7h7M78 64l10-14m0 7v-7h-7')}
    </>
  ),
  'db-rear-fly': (
    <>
      {far('M36 50 30 70 34 90h7')}
      {body('M36 50 68 46M36 50 42 70 40 90h8M66 47 66 70M66 47 80 36')}
      {head(78, 46)}
      {weight(66, 73)}
      {path('M88 66V44m-4 5 4-5 4 5')}
    </>
  ),
  'db-row': (
    <>
      {gear('M14 58h36M18 58v32M46 58v32')}
      {far('M38 44 26 58M38 44 31 66 28 90h-5')}
      {body('M38 44 65 40M38 44 45 66 48 90h6M62 41 58 63')}
      {head(74, 37)}
      {weight(58, 66)}
      {path('M76 66V44m-4 5 4-5 4 5')}
    </>
  ),
  'seated-row': (
    <>
      {gear('M22 66h34M34 66v24M52 38v28M78 24v66M78 46 54 49')}
      {body('M32 34v32M32 66 56 69 72 86h6M32 39 48 50 62 48')}
      {head(32, 22)}
      {path('M64 34H42m5-4-5 4 5 4')}
    </>
  ),
  'hammer-curl': (
    <>
      {body('M46 32v28M46 60 39 90h-6M46 60 54 90h6M46 36 47 56 66 43')}
      {head(46, 20)}
      {weight(66, 40)}
      {path('M78 58q7-16-4-28m-1 8-1-8 8 2')}
    </>
  ),
  'db-tricep-ext': (
    <>
      {body('M48 34v26M48 60 40 90h-6M48 60 56 90h6M48 37 45 14 27 26')}
      {head(49, 22)}
      {weight(25, 29)}
      {path('M18 40V16m-4 5 4-5 4 5')}
    </>
  ),
  'dead-bug': (
    <>
      {gear('M8 86h84')}
      {far('M36 78 36 50M64 78 64 56 80 56')}
      {body('M34 78h32M36 78 20 66M64 78 80 72')}
      {head(24, 76)}
      {path('M18 46H8m4-3-4 3 4 3M82 54h10m-4-3 4 3-4 3')}
    </>
  ),
  'lateral-lunge': (
    <>
      {body('M56 34 60 56M60 56 26 70 16 90h-5M60 56 76 70 76 90h7M56 38 64 49 52 50')}
      {head(57, 22)}
      {weight(51, 50)}
      {path('M24 44h26m-5-4 5 4-5 4')}
    </>
  ),
};

export default function Pictogram({ id }: { id: string }) {
  return (
    <svg className="pictogram" viewBox="0 0 100 100" aria-hidden="true">
      {FIGURES[id] ?? FIGURES['db-squat']}
    </svg>
  );
}
