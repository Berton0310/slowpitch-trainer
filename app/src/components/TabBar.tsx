import { NavLink } from 'react-router-dom';
import { dateKey, runTabVisible } from '../lib/runPlan';

const iconProps = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

export default function TabBar() {
  // 大湖半馬賽後一週，半馬分頁就收起來
  const showRun = runTabVisible(dateKey(new Date()));
  return (
    <nav className="tabbar" aria-label="主選單">
      <div className="tabbar-inner" style={{ gridTemplateColumns: `repeat(${showRun ? 3 : 2}, 1fr)` }}>
        <NavLink to="/" end>
          <svg {...iconProps}>
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M8 3v4M16 3v4M3 10h18M9 15l2 2 4-4" />
          </svg>
          今天
        </NavLink>
        {showRun && (
          <NavLink to="/run">
            <svg {...iconProps}>
              <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
            </svg>
            半馬
          </NavLink>
        )}
        <NavLink to="/library">
          <svg {...iconProps}>
            <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />
          </svg>
          動作庫
        </NavLink>
      </div>
    </nav>
  );
}
