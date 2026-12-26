import { useState } from 'react';
import type { Exercise } from '../../data/types';
import Exercise3DStage from './Exercise3DStage';

interface Props {
  exercise: Exercise;
  onClose: () => void;
}

/** 訓練模式 3D 速查 Bottom Sheet（62–65% 高，倒數續跑不中斷，關閉回輸入狀態） */
export default function Workout3DSheet({ exercise, onClose }: Props) {
  const [mistakeIdx, setMistakeIdx] = useState<number | null>(null);
  const showAnkleRing =
    exercise.tags.includes('前腳掌注意') || exercise.category === 'run-ankle';

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${exercise.name} 3D 速查`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-panel ex3d-sheet-panel">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-head">
          <div style={{ minWidth: 0 }}>
            <h2>{exercise.name}</h2>
            <p className="muted" style={{ fontSize: 12 }}>
              {exercise.en} · 關閉即回到輸入（倒數續跑）
            </p>
          </div>
          <button type="button" className="sheet-close" onClick={onClose}>
            關閉
          </button>
        </div>

        <Exercise3DStage
          exerciseId={exercise.id}
          name={exercise.name}
          showAnkleRing={showAnkleRing}
          activeMistakeIndex={mistakeIdx}
          onMistakeChange={setMistakeIdx}
          compact
        />

        {exercise.tags.includes('前腳掌注意') && (
          <div className="safety-banner is-compact" role="alert" style={{ marginTop: 8 }}>
            <strong>⚠️ 前腳掌提醒：</strong>
            <span>平地小幅、無痛範圍，痛&gt;3/10就停</span>
          </div>
        )}

        <ol className="ex3d-sheet-cues">
          {exercise.steps.slice(0, 2).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
