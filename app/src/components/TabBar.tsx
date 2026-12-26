import { NavLink } from 'react-router-dom';

const iconProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

export default function TabBar() {
  return (
    <nav className="tabbar" aria-label="主選單">
      <div className="tabbar-inner">
        <NavLink to="/" end>
          <svg {...iconProps}>
            <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" />
            <path d="M8 2.75 V6.25" />
            <path d="M16 2.75 V6.25" />
            <path d="M3 9.75 H21" />
            <path d="M9 15.25 L11.25 17.5 L15.5 13.25" />
          </svg>
          今天
        </NavLink>
        <NavLink to="/library">
          <svg {...iconProps}>
            <path d="M3 12 H21" />
            <path d="M6.75 6.5 V17.5" />
            <path d="M17.25 6.5 V17.5" />
            <path d="M3 9 V15" />
            <path d="M21 9 V15" />
          </svg>
          動作庫
        </NavLink>
        <NavLink to="/records">
          <svg {...iconProps}>
            <path d="M3.5 4 V18.5 A1.5 1.5 0 0 0 5 20 H20.5" />
            <path d="M8.5 20 V13.5" />
            <path d="M13 20 V9.5" />
            <path d="M17.5 20 V5" />
          </svg>
          紀錄
        </NavLink>
      </div>
    </nav>
  );
}
