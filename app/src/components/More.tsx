import type { ReactNode } from 'react';

/** 長文字預設收起來，點了才看。 */
export default function More({ label, children, className = '' }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <details className={`more ${className}`}>
      <summary>
        <span className="more-label">{label}</span>
        <svg className="chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="more-body">{children}</div>
    </details>
  );
}
