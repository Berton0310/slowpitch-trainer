import { useEffect, useRef, useState } from 'react';
import { motionUrl } from '../../lib/content';
import ExerciseArt from '../ExerciseArt';
import Segmented from '../Segmented';
import { rigs } from './rig';
import RigStage from './rig/RigStage';
import { cueAt, phaseAt, useTimeline, type Timeline, type Variant, type View } from './timeline';
import './MotionPlayer.css';

const VIEW_LABELS: Record<View, string> = { angle: '斜前方', front: '正面', side: '側面', top: '俯視' };

interface Props {
  /** 動作 id，也是 public/motion/<id>/ 的資料夾名 */
  id: string;
  name: string;
  equipment?: string;
  categoryLabel?: string;
}

/** 換動作時請帶 key={id}，讓播放狀態重來。 */
export default function MotionPlayer({ id, name, equipment, categoryLabel }: Props) {
  const hasRig = Boolean(rigs[id]);
  const state = useTimeline(id);

  // 新動作尚無 2D rig（Phase 3 將接入 3D 舞台）：約 120px 深色解剖藍圖卡（剪影 + 分類/器材 + 3D·Phase 3 藥丸）
  if (!hasRig) {
    return (
      <div className="player">
        <div className="player-blueprint">
          <div className="blueprint-art" aria-hidden="true">
            <ExerciseArt id={id} />
          </div>
          <div className="blueprint-info">
            <strong>{name}</strong>
            {categoryLabel && <span className="blueprint-meta">肌群／分類：{categoryLabel}</span>}
            {equipment && <span className="blueprint-meta">器材：{equipment}</span>}
          </div>
          <span className="blueprint-pill">3D · Phase 3</span>
        </div>
      </div>
    );
  }

  if (state.status === 'loading') {
    return (
      <div className="player">
        <div className="player-stage" aria-busy="true" />
      </div>
    );
  }

  if (state.status === 'missing') {
    return (
      <div className="player">
        <Placeholder id={id} title="示範影片製作中" detail="先看下面的步驟" />
      </div>
    );
  }

  return <Player id={id} name={name} timeline={state.timeline} />;
}

/** 缺素材時的預留框：放封面照或線條圖示，高度較矮，下面的內容不用捲很遠。 */
function Placeholder({ id, title, detail }: { id: string; title: string; detail: string }) {
  return (
    <div className="player-placeholder">
      <ExerciseArt id={id} />
      <p>
        <strong>{title}</strong>
        <span>{detail}</span>
      </p>
    </div>
  );
}

function Player({ id, name, timeline }: Props & { timeline: Timeline }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  /** 目前播到幾秒；換片（正確／錯誤、角度）時用它接續 */
  const positionRef = useRef(0);
  /** 有 2D 示範就用程式畫，不讀影片；2D 示範只有正確動作 */
  const rig = rigs[id];
  const views = rig ? rig.views.map((v) => v.id) : timeline.views;
  const hasError = !rig && timeline.hasError;

  const [variant, setVariant] = useState<Variant>('correct');
  const [view, setView] = useState<View>(views[0]);
  const [slow, setSlow] = useState(false);
  const [paused, setPaused] = useState(false);
  const [timeMs, setTimeMs] = useState(0);
  const [broken, setBroken] = useState<string[]>([]);

  const file = variant === 'error' ? 'error-angle.mp4' : `correct-${view}.mp4`;
  const src = motionUrl(id, file);
  const isBroken = broken.includes(src);
  const rate = slow ? 0.5 : 1;

  // 疊字跟著影片時間走（timeupdate 一秒只有約 4 次，太慢）
  useEffect(() => {
    if (rig) return;
    let frame = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        positionRef.current = video.currentTime;
        setTimeMs(Math.round(video.currentTime * 1000));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [rig]);

  // 2D 示範自己計時，一樣循環播放、支援慢動作和暫停
  useEffect(() => {
    if (!rig || paused) return;
    const loop = rig.durationMs / 1000;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      positionRef.current = (positionRef.current + ((now - last) / 1000) * rate) % loop;
      last = now;
      setTimeMs(Math.round(positionRef.current * 1000));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [rig, paused, rate]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) video.playbackRate = rate;
  }, [rate]);

  const play = () => {
    // 瀏覽器擋自動播放時（例如省電模式），顯示播放鈕讓使用者點
    videoRef.current?.play().catch((error: DOMException) => {
      if (error.name === 'NotAllowedError') setPaused(true);
    });
  };

  const handleLoaded = () => {
    const video = videoRef.current;
    if (!video) return;
    // React 的 muted 屬性不一定寫進 DOM，自動播放前自己設一次
    video.muted = true;
    video.playbackRate = rate;
    if (positionRef.current > 0 && positionRef.current < video.duration) {
      video.currentTime = positionRef.current;
    }
    if (!paused) play();
  };

  const togglePlay = () => {
    if (rig) {
      setPaused(!paused);
      return;
    }
    if (paused) play();
    else videoRef.current?.pause();
    setPaused(!paused);
  };

  const scrub = (ms: number) => {
    const video = videoRef.current;
    if (!rig && !video) return;
    video?.pause();
    setPaused(true);
    if (video) video.currentTime = ms / 1000;
    positionRef.current = ms / 1000;
    setTimeMs(ms);
  };

  const phase = phaseAt(timeline.phases, timeMs);
  const phaseText = variant === 'error' ? (phase?.errorLabel ?? phase?.label) : phase?.label;
  const cue = cueAt(timeline.cues[variant], timeMs);

  return (
    <div className="player">
      {!rig && isBroken ? (
        <Placeholder
          id={id}
          title={variant === 'error' ? '錯誤示範影片製作中' : '示範影片製作中'}
          detail="先看下面的步驟"
        />
      ) : (
        <div className={`player-stage ${variant === 'error' ? 'is-error' : ''}`}>
          {rig ? (
            <RigStage rig={rig} view={view} t={timeMs} title={`${name}示範動畫`} />
          ) : (
          <video
            ref={videoRef}
            className="player-media"
            src={src}
            poster={motionUrl(id, 'poster.jpg')}
            muted
            playsInline
            loop
            autoPlay={!paused}
            preload="auto"
            onLoadedMetadata={handleLoaded}
            onError={() => setBroken((list) => [...list, src])}
          />
          )}
          <button
            type="button"
            className="player-tap"
            onClick={togglePlay}
            aria-label={paused ? `播放${name}示範` : `暫停${name}示範`}
          >
            {paused && (
              <span className="player-play" aria-hidden="true">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5.5v13l11-6.5z" />
                </svg>
              </span>
            )}
          </button>
          {phaseText && <p className="player-phase">{phaseText}</p>}
          {cue && (
            <p className="player-cue" key={cue.text}>
              {cue.text}
            </p>
          )}
        </div>
      )}

      <div className="player-controls">
        {hasError && (
          <Segmented
            label="示範內容"
            options={[
              { value: 'correct', text: '✅ 正確' },
              { value: 'error', text: '❌ 錯誤' },
            ]}
            value={variant}
            onChange={setVariant}
          />
        )}
        {(rig || variant === 'correct') && views.length > 1 && (
          <Segmented
            label="觀看角度"
            options={views.map((v) => ({ value: v, text: VIEW_LABELS[v] }))}
            value={view}
            onChange={setView}
          />
        )}
        {(rig || !isBroken) && (
          <div className="player-row">
            <button type="button" className="btn" aria-pressed={slow} onClick={() => setSlow(!slow)}>
              0.5× 慢動作
            </button>
            <input
              type="range"
              className="player-scrub"
              min={0}
              max={rig?.durationMs ?? timeline.durationMs}
              step={33}
              value={Math.min(timeMs, rig?.durationMs ?? timeline.durationMs)}
              onChange={(e) => scrub(Number(e.target.value))}
              aria-label="拖曳逐格看"
            />
          </div>
        )}
      </div>

      <Muscles muscles={timeline.muscles} showFault={variant === 'error'} hideFault={Boolean(rig)} />
    </div>
  );
}

function Muscles({ muscles, showFault, hideFault }: { muscles: Timeline['muscles']; showFault: boolean; hideFault: boolean }) {
  const rows = [
    { key: 'primary', label: '主要出力', names: muscles.primary },
    { key: 'assist', label: '輔助穩定', names: muscles.assist },
    { key: 'fault', label: '做錯時代償', names: hideFault ? [] : muscles.fault },
  ].filter((row) => row.names.length > 0);

  if (rows.length === 0) return null;

  return (
    <dl className="muscles">
      {rows.map((row) => (
        <div key={row.key} className={`muscles-${row.key} ${row.key === 'fault' && showFault ? 'is-active' : ''}`}>
          <dt>{row.label}</dt>
          {row.names.map((n) => (
            <dd key={n}>{n}</dd>
          ))}
        </div>
      ))}
    </dl>
  );
}
