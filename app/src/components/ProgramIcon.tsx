import type { ReactNode } from 'react';

const ICONS: Record<string, ReactNode> = {
  // 打擊：斜握球棒與壘球
  dayA: (
    <>
      <path d="m4.5 19.5 3-3" />
      <path d="m7 15 9.5-10.5 3 3L9 17z" />
      <circle cx="7" cy="7.5" r="2.5" />
    </>
  ),
  // 長傳：帶縫線的壘球與出手速度線
  dayB: (
    <>
      <circle cx="15" cy="9" r="5" />
      <path d="M12.5 5.2a5 5 0 0 1 0 7.6M17.5 5.2a5 5 0 0 0 0 7.6" />
      <path d="M3.5 15.5 7 12M4.5 20l4.5-4.5M9.5 19.5 12 17" />
    </>
  ),
  // 胸＋三頭：橫桿與向上推舉箭頭
  dayC: (
    <>
      <path d="M4 15h16M7 12v6M17 12v6" />
      <path d="M12 11V4m-3 3 3-3 3 3" />
    </>
  ),
  // 背＋二頭：橫桿與向下／向內拉動箭頭
  dayE: (
    <>
      <path d="M4 6h16M7 6v3M17 6v3" />
      <path d="M12 10v9m-3-3 3 3 3-3" />
    </>
  ),
  // 肩＋核心：肩頸輪廓與兩側上舉弧線
  dayD: (
    <>
      <circle cx="12" cy="6.5" r="2.2" />
      <path d="M7.5 14.5c0-2.2 2-3.5 4.5-3.5s4.5 1.3 4.5 3.5" />
      <path d="M4.5 18.5c-.8-2.4-.2-4.8 1.5-6.5M19.5 18.5c.8-2.4.2-4.8-1.5-6.5" />
    </>
  ),
  // 腿＋核心：雙腳蹲姿與下肢發力站距
  dayF: (
    <>
      <path d="M8.5 5.5h7" />
      <path d="m9 6-3.5 6 2 7M15 6l3.5 6-2 7" />
      <path d="M5.5 19h3.5M15 19h3.5" />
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
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[id] ?? ICONS.dayA}
    </svg>
  );
}
