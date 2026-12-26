import { useEffect, useRef, useState } from 'react';

interface Props {
  label: string;
  value: number | undefined;
  unit: string;
  step: number;
  min?: number;
  decimal?: boolean;
  placeholder?: string;
  onChange: (next: number | undefined) => void;
}

/**
 * 健身房汗手友善步進器：
 * - 56px 大按鈕＋長按加速（250ms 起、愈久愈快）
 * - 當前值 40px 等寬粗體
 * - 鍵盤降級為備援（點數字才開啟輸入框）
 */
export default function StepperField({
  label,
  value,
  unit,
  step,
  min = 0,
  decimal = false,
  placeholder = '—',
  onChange,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState('');
  const valRef = useRef(value);
  valRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const timerRef = useRef<number | null>(null);
  const repeatCountRef = useRef(0);

  const stopHold = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    repeatCountRef.current = 0;
  };

  useEffect(() => () => stopHold(), []);

  const nudge = (dir: 1 | -1, mult = 1) => {
    const cur = valRef.current ?? 0;
    const raw = cur + dir * step * mult;
    const clamped = Math.max(min, Math.round(raw * 100) / 100);
    onChangeRef.current(clamped);
  };

  const startHold = (dir: 1 | -1) => {
    stopHold();
    nudge(dir, 1);
    const loop = () => {
      repeatCountRef.current += 1;
      const mult = repeatCountRef.current >= 10 ? 2 : 1;
      nudge(dir, mult);
      const delay = repeatCountRef.current >= 12 ? 70 : repeatCountRef.current >= 5 ? 110 : 210;
      timerRef.current = window.setTimeout(loop, delay);
    };
    timerRef.current = window.setTimeout(loop, 360);
  };

  const openKeyboard = () => {
    setDraftText(value !== undefined ? String(value) : '');
    setEditing(true);
  };

  const commitKeyboard = () => {
    const trimmed = draftText.trim();
    if (trimmed === '') {
      onChange(undefined);
    } else {
      const n = Number(trimmed);
      if (Number.isFinite(n) && n >= min) {
        onChange(Math.round(n * 100) / 100);
      }
    }
    setEditing(false);
  };

  return (
    <div className="stepper-field">
      <span className="stepper-label">{label}</span>
      <div className="stepper-row">
        <button
          type="button"
          className="stepper-btn"
          aria-label={`減少${label}`}
          onPointerDown={(e) => {
            e.preventDefault();
            startHold(-1);
          }}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          −
        </button>

        {editing ? (
          <input
            type="number"
            autoFocus
            step={decimal ? '0.5' : '1'}
            inputMode={decimal ? 'decimal' : 'numeric'}
            className="stepper-input"
            aria-label={`輸入${label}`}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onBlur={commitKeyboard}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitKeyboard();
              if (e.key === 'Escape') setEditing(false);
            }}
          />
        ) : (
          <button
            type="button"
            className="stepper-value-btn"
            aria-label={`手動輸入${label}（目前 ${value ?? '未填'}）`}
            onClick={openKeyboard}
          >
            <span className={`stepper-value${value === undefined ? ' is-empty' : ''}`}>
              {value !== undefined ? value : placeholder}
            </span>
            <span className="stepper-unit">{unit}</span>
          </button>
        )}

        <button
          type="button"
          className="stepper-btn"
          aria-label={`增加${label}`}
          onPointerDown={(e) => {
            e.preventDefault();
            startHold(1);
          }}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          onContextMenu={(e) => e.preventDefault()}
        >
          +
        </button>
      </div>
    </div>
  );
}
