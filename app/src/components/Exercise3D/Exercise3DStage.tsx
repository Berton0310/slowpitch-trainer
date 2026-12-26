import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExercisePlayer } from '../../player';
import {
  acquirePlayer,
  isOwner,
  loadManifest,
  releasePlayer,
  type CameraPreset,
  type ManifestEntry,
} from './playerHost';
import './Exercise3D.css';

export interface Exercise3DStageProps {
  exerciseId: string;
  name: string;
  showAnkleRing?: boolean;
  /** Controlled active mistake index from error card click (null = good form). */
  activeMistakeIndex?: number | null;
  onMistakeChange?: (index: number | null) => void;
  /** Optional compact mode for workout bottom sheet. */
  compact?: boolean;
  /** Called once manifest is loaded so parent can show real mistake buttons if desired. */
  onManifest?: (entry: ManifestEntry | null) => void;
}

type Status = 'loading' | 'ready' | 'error';

function friendlyErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : '';
  if (!msg || /failed to fetch|networkerror|load failed|abort/i.test(msg)) {
    return '目前離線或資產暫時無法連線，文字教學照常';
  }
  if (/^\d{3}\s+for\s+/i.test(msg)) {
    return '3D 示範暫時無法取得，文字教學照常';
  }
  return msg;
}

export default function Exercise3DStage({
  exerciseId,
  name,
  showAnkleRing = false,
  activeMistakeIndex = null,
  onMistakeChange,
  compact = false,
  onManifest,
}: Exercise3DStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ownerRef = useRef<symbol>(Symbol('ex3d-stage'));
  const playerRef = useRef<ExercisePlayer | null>(null);
  const onManifestRef = useRef(onManifest);
  onManifestRef.current = onManifest;

  const [status, setStatus] = useState<Status>('loading');
  const [entry, setEntry] = useState<ManifestEntry | null>(null);
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const [preset, setPreset] = useState<CameraPreset>('home');
  const [musclesOn, setMusclesOn] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const isErrorMode = activeMistakeIndex !== null && Boolean(entry?.mistakes[activeMistakeIndex]);
  const thumbSrc = `./3d-thumbs/${exerciseId}.webp`;

  // Acquire singleton player & load clip
  useEffect(() => {
    let cancelled = false;
    const owner = ownerRef.current;
    const mount = mountRef.current;
    if (!mount) return;

    const onLost = () => {
      if (!cancelled) {
        setContextLost(true);
        setStatus('error');
        setErrorMsg('WebGL 畫面暫時中斷');
      }
    };
    const onRestored = () => {
      if (!cancelled) {
        setContextLost(false);
        setRetryCount((c) => c + 1);
      }
    };

    setStatus('loading');
    setErrorMsg('');

    (async () => {
      try {
        const manifest = await loadManifest();
        if (cancelled) return;
        const found = manifest[exerciseId] ?? null;
        setEntry(found);
        onManifestRef.current?.(found);
        if (!found) {
          throw new Error('找不到此動作的 3D 資產對應');
        }

        const player = await acquirePlayer(mount, owner, {
          onContextLost: onLost,
          onContextRestored: onRestored,
        });
        if (cancelled || !isOwner(owner)) return;
        playerRef.current = player;

        const shares = found.muscles.map((m) => m.share);
        const ok = await player.load(found.slug, 'male', shares, { showAnkleRing });
        if (cancelled || !isOwner(owner)) return;
        if (!ok) return;

        player.speed = 1;
        player.play();
        player.setMusclesEnabled(true);
        setPlaying(true);
        setSlow(false);
        setPreset('home');
        setMusclesOn(true);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setErrorMsg(friendlyErrorMessage(err));
      }
    })();

    return () => {
      cancelled = true;
      playerRef.current = null;
      releasePlayer(owner, { onContextLost: onLost, onContextRestored: onRestored });
    };
  }, [exerciseId, retryCount, showAnkleRing]);

  // Sync mistake mode from parent
  useEffect(() => {
    const player = playerRef.current;
    if (!player || status !== 'ready' || !entry) return;
    if (activeMistakeIndex !== null && entry.mistakes[activeMistakeIndex]) {
      const m = entry.mistakes[activeMistakeIndex];
      player.compare({ id: m.id, region: m.region }, true);
    } else {
      player.compare(null, false);
    }
  }, [activeMistakeIndex, entry, status]);

  // Pause rAF when tab hidden or stage scrolled out of viewport
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    let inView = true;
    const sync = () => {
      const player = playerRef.current;
      if (!player || !isOwner(ownerRef.current)) return;
      player.setSuspended(document.hidden || !inView);
    };

    const onVis = () => sync();
    document.addEventListener('visibilitychange', onVis);

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries.some((e) => e.isIntersecting);
        sync();
      },
      { threshold: 0.05 },
    );
    io.observe(el);

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      io.disconnect();
    };
  }, [status]);

  const togglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    if (playing) {
      player.pause();
      setPlaying(false);
    } else {
      player.play();
      setPlaying(true);
    }
  }, [playing]);

  const toggleSlow = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    const next = !slow;
    player.speed = next ? 0.5 : 1;
    setSlow(next);
  }, [slow]);

  const handlePreset = useCallback((next: CameraPreset) => {
    const player = playerRef.current;
    if (!player) return;
    setPreset(next);
    player.setCameraPreset(next);
  }, []);

  const toggleMuscles = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    const next = !musclesOn;
    player.setMusclesEnabled(next);
    setMusclesOn(next);
  }, [musclesOn]);

  const handleModeSwitch = (mode: 'good' | 'error') => {
    if (!entry) return;
    if (mode === 'good') {
      onMistakeChange?.(null);
    } else if (entry.mistakes.length > 0) {
      onMistakeChange?.(activeMistakeIndex ?? 0);
    }
  };

  const hasMistakes = Boolean(entry && entry.mistakes.length > 0);
  const hasSynergistMuscles = Boolean(entry?.muscles.some((m) => m.share < 0.7));
  const currentMistakeLabel =
    isErrorMode && entry && activeMistakeIndex !== null ? entry.mistakes[activeMistakeIndex]?.label : null;

  return (
    <div className={`ex3d-wrap${compact ? ' is-compact' : ''}`} ref={stageRef}>
      <div
        className={`ex3d-stage${isErrorMode ? ' is-error' : ''}${status === 'ready' ? ' is-ready' : ''}`}
        aria-label={`${name} 3D 示範`}
      >
        {/* Left/right 16px scroll grip zones */}
        <div className="ex3d-grip ex3d-grip-left" aria-hidden="true" />
        <div className="ex3d-grip ex3d-grip-right" aria-hidden="true" />

        {/* Canvas mount point */}
        <div className="ex3d-canvas-host" ref={mountRef} />

        {/* Loading skeleton (locked aspect ratio, CLS=0) */}
        {status === 'loading' && (
          <div className="ex3d-overlay ex3d-skeleton" aria-busy="true">
            <img src={thumbSrc} alt="" className="ex3d-fallback-img is-dim" onError={(e) => (e.currentTarget.style.display = 'none')} />
            <div className="ex3d-progress-line" />
            <span className="ex3d-loading-label">載入 3D 示範…</span>
          </div>
        )}

        {/* Offline / load failure fallback */}
        {status === 'error' && (
          <div className="ex3d-overlay ex3d-fallback" role="status">
            <img
              src={thumbSrc}
              alt={`${name} 2D 關鍵圖解`}
              className="ex3d-fallback-img"
              onError={(e) => (e.currentTarget.style.display = 'none')}
            />
            <span className="ex3d-offline-badge">
              {contextLost ? 'WebGL 已暫停 · 2D 圖解' : '離線 · 2D 圖解'}
            </span>
            <p className="ex3d-fallback-note">{errorMsg || '無法載入 3D，文字教學照常'}</p>
            <button
              type="button"
              className="ex3d-retry-btn"
              onClick={() => setRetryCount((c) => c + 1)}
            >
              重試載入 3D
            </button>
          </div>
        )}

        {/* Top-right frosted Correct | Error pill (hidden when not ready) */}
        {hasMistakes && status === 'ready' && (
          <div className="ex3d-mode-pill" role="group" aria-label="姿勢切換">
            <button
              type="button"
              className={!isErrorMode ? 'is-active-good' : ''}
              aria-pressed={!isErrorMode}
              onClick={() => handleModeSwitch('good')}
            >
              正確
            </button>
            <button
              type="button"
              className={isErrorMode ? 'is-active-bad' : ''}
              aria-pressed={isErrorMode}
              onClick={() => handleModeSwitch('error')}
            >
              錯誤
            </button>
          </div>
        )}

        {/* Minimal legend bottom-left */}
        {status === 'ready' && (
          <div className="ex3d-legend" aria-hidden="true">
            {isErrorMode ? (
              <span className="ex3d-legend-item">
                <i className="dot is-bad" />
                {currentMistakeLabel ? '錯誤關節' : '錯誤姿勢'}
              </span>
            ) : (
              <>
                {musclesOn && (
                  <>
                    <span className="ex3d-legend-item">
                      <i className="dot is-volt" />
                      主動
                    </span>
                    {hasSynergistMuscles && (
                      <span className="ex3d-legend-item">
                        <i className="dot is-ice" />
                        協同
                      </span>
                    )}
                  </>
                )}
                {showAnkleRing && (
                  <span className="ex3d-legend-item">
                    <i className="dot is-amber" />
                    右腳踝/前腳掌
                  </span>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Independent 48px control bar below stage */}
      <div className="ex3d-controls" role="toolbar" aria-label="3D 播放控制">
        <button
          type="button"
          className="ex3d-ctrl-btn"
          onClick={togglePlay}
          disabled={status !== 'ready'}
          aria-label={playing ? '暫停' : '播放'}
          aria-pressed={!playing}
        >
          {playing ? '暫停' : '播放'}
        </button>

        <button
          type="button"
          className={`ex3d-ctrl-btn${slow ? ' is-on' : ''}`}
          onClick={toggleSlow}
          disabled={status !== 'ready'}
          aria-pressed={slow}
          aria-label="切換播放速度"
        >
          {slow ? '0.5×' : '1×'}
        </button>

        <div className="ex3d-ctrl-group" role="group" aria-label="視角">
          {(
            [
              ['front', '正'],
              ['side', '側'],
              ['angle45', '45°'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`ex3d-ctrl-btn is-seg${preset === id ? ' is-on' : ''}`}
              onClick={() => handlePreset(id)}
              disabled={status !== 'ready'}
              aria-pressed={preset === id}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`ex3d-ctrl-btn${musclesOn ? ' is-on' : ''}`}
          onClick={toggleMuscles}
          disabled={status !== 'ready'}
          aria-pressed={musclesOn}
          aria-label="肌群標色開關"
        >
          肌群
        </button>
      </div>
    </div>
  );
}
