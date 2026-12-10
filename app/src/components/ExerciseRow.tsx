import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import ExerciseArt from './ExerciseArt';

interface Props {
  id: string;
  /** 小字：目的、器材 */
  eyebrow?: ReactNode;
  title: ReactNode;
  /** 名稱下面那一行：組數×次數、英文名 */
  detail?: ReactNode;
  /** 左邊的序號（課表才有） */
  index?: number;
  /** 和上一個動作同一台機器、接著做 */
  chained?: boolean;
}

/** 課表和動作庫共用的一列：縮圖、文字、右箭頭，整列可以點。 */
export default function ExerciseRow({ id, eyebrow, title, detail, index, chained }: Props) {
  return (
    <Link to={`/exercise/${id}`} className={`row${chained ? ' is-chained' : ''}`}>
      {index !== undefined && (
        <span className="row-index" aria-hidden="true">
          {String(index).padStart(2, '0')}
        </span>
      )}
      <ExerciseArt id={id} />
      <span className="row-body">
        {eyebrow && <span className="row-eyebrow">{eyebrow}</span>}
        <strong className="row-title">{title}</strong>
        {detail && <span className="row-detail">{detail}</span>}
      </span>
      <svg className="row-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m9 5 7 7-7 7" />
      </svg>
    </Link>
  );
}
