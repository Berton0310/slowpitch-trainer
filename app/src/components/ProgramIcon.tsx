// Platework Custom Geometric Line Set（全自繪原創，規格見 icon-preview/NEON-SPEC.md）
import type { ReactNode } from 'react';

const ICONS: Record<string, ReactNode> = {
  // 1. dayPush: 上肢推 (v2 修訂方案 A 推薦：厚重槓片槓鈴＋去中軸純寬翼人字 102.7°)
  dayPush: (
    <>
      <rect x="3.25" y="13.0" width="3.75" height="7.5" rx="1.25" />
      <rect x="17.0" y="13.0" width="3.75" height="7.5" rx="1.25" />
      <path d="M7.0 16.75 H17.0" />
      <path d="M5.75 9.0 L12 4.0 L18.25 9.0" />
    </>
  ),
  // 2. dayPull: 上肢拉 (v2 修訂方案 A 推薦：高位下拉寬把＋去中軸純寬翼人字 102.7°)
  dayPull: (
    <>
      <path d="M12 3.0 V7.25" />
      <path d="M3.0 10.75 L6.5 7.25 H17.5 L21.0 10.75" />
      <path d="M5.75 15.0 L12 20.0 L18.25 15.0" />
    </>
  ),
  // 3. dayLegCore: 腿＋核心 (v2 修訂方案 A 推薦：局部屈膝深蹲腿幾何＋髖部核心張力弧)
  dayLegCore: (
    <>
      <path d="M3.75 7.25 Q6.0 4.25 10.0 3.25" />
      <path d="M10.5 6.75 Q14.75 7.75 17.75 10.5 C19.5 11.75 19.5 13.5 17.75 14.75 L15.25 20.25" />
      <path d="M4.75 11.25 Q8.75 12.75 12.25 13.75 Q10.5 16.75 9.5 20.25" />
      <path d="M8.5 20.25 H20.0" />
    </>
  ),
  // 4. daySoftball: 打擊長傳
  daySoftball: (
    <>
      <path d="M10.0 11.5 L16.2 3.8 A2.83 2.83 0 0 1 20.2 7.8 L12.5 14.0 Z" />
      <path d="M11.25 12.75 L4.5 19.5" />
      <path d="M3.2 18.2 L5.8 20.8" />
      <circle cx="18" cy="18" r="3.0" />
    </>
  ),
  // 5. dayHalfMarathon: 半馬輔助
  dayHalfMarathon: (
    <>
      <circle cx="16" cy="4.5" r="2.0" />
      <path d="M6.5 11 L9.5 8.5 L13 9.5 L16.5 11.5 L20 10" />
      <path d="M13 9.5 L10.5 14.5 L15.5 16 L14.5 21" />
      <path d="M10.5 14.5 L7.5 17.5 L3.5 17.5" />
    </>
  ),
  // 6. dayAnkle: 腳踝微課表 (實心踝點唯一 fill 例外)
  dayAnkle: (
    <>
      <path d="M4.5 3.5 V13.5 Q4.5 16 7 16 H17 C18.7 16 19.5 15.2 19.5 14.25 C19.5 13.2 18.6 12.5 17.5 12.5 L11 9 V3.5" />
      <circle cx="8.0" cy="12.0" r="1.25" fill="currentColor" stroke="none" />
      <path d="M5 19.5 Q11.5 21.8 18 19.5" />
    </>
  ),
};

export default function ProgramIcon({ id, size = 20 }: { id: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[id] ?? ICONS.dayPush}
    </svg>
  );
}
