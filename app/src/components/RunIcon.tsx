import type { ReactNode } from 'react';
import type { RunKind, RunTipIcon } from '../data/types';

type Name = RunKind | RunTipIcon | 'check' | 'calendar' | 'flag' | 'up' | 'down' | 'back';

const PATHS: Record<Name, ReactNode> = {
  // 跑鞋：輕鬆跑
  easy: (
    <>
      <path d="M4 15.5h11.5a3.5 3.5 0 0 0 3.5-3.5l-5.5-2L12 7H8.5L7.5 10 4 11z" />
      <path d="M4 15.5V18h16" />
    </>
  ),
  // 閃電：節奏跑
  tempo: <path d="M13 3 5 13.5h6L10 21l8-10.5h-6z" />,
  // 山坡：坡道跑
  hill: <path d="M3 19 9 9l4 6 3-4 5 8z" />,
  // 路線：長跑
  long: (
    <>
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="6" r="2" />
      <path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6" />
    </>
  ),
  // 啞鈴：重訓
  gym: <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />,
  // 碼錶：測試
  test: (
    <>
      <circle cx="12" cy="14" r="7" />
      <path d="M12 10.5V14l2 2M10 3h4M12 3v4" />
    </>
  ),
  // 月亮：休息、恢復
  rest: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  recover: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  // 旗子：比賽、半馬分頁
  race: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  flag: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  // 儀表：配速
  pace: (
    <>
      <path d="M4 16a8 8 0 1 1 16 0" />
      <path d="m12 16 4-5" />
    </>
  ),
  // 警告：哪裡痛要停
  warn: (
    <>
      <path d="M12 3.5 2.5 20h19z" />
      <path d="M12 10v4.5M12 17.5h.01" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </>
  ),
  up: <path d="m6 15 6-6 6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  back: <path d="M19 12H5m6-6-6 6 6 6" />,
};

export default function RunIcon({ name, size = 22, strokeWidth = 2 }: { name: Name; size?: number; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
