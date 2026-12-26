import { Suspense, lazy, useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { ManifestEntry } from '../../components/Exercise3D/playerHost';
import More from '../../components/More';
import Segmented from '../../components/Segmented';
import type { Exercise, WeightLevel } from '../../data/types';
import { findExercise, site, youtubeSearchUrl } from '../../lib/content';
import { errorPoints, parseDose, parseRest, splitFirstSentence, tempoSteps } from '../../lib/format';
import { useStoredChoice } from '../../lib/useStoredChoice';
import {
  clearOverride,
  formatSetSummary,
  getLastPerformance,
  setOverride,
  suggestion,
  useWorkoutStore,
} from '../../lib/workoutStore';

const Exercise3DStage = lazy(() => import('../../components/Exercise3D/Exercise3DStage'));

const LEVELS: readonly WeightLevel[] = ['beginner', 'intermediate'];

export default function ExercisePage() {
  const { id } = useParams();
  const exercise = findExercise(id);
  const navigate = useNavigate();
  const hasHistory = useLocation().key !== 'default';
  const [mistakeIdx, setMistakeIdx] = useState<number | null>(null);
  const [manifestEntry, setManifestEntry] = useState<ManifestEntry | null>(null);

  const handleManifest = useCallback((entry: ManifestEntry | null) => {
    setManifestEntry(entry);
    setMistakeIdx(null);
  }, []);

  if (!exercise) {
    return (
      <div className="empty">
        <p>找不到這個動作</p>
        <Link to="/library" className="btn btn-primary">
          回動作庫
        </Link>
      </div>
    );
  }

  const [lead, rest] = splitFirstSentence(exercise.effect);
  const showAnkleRing =
    exercise.tags.includes('前腳掌注意') || exercise.category === 'run-ankle';
  const has3DMistakes = Boolean(manifestEntry && manifestEntry.mistakes.length > 0);
  const primaryMuscles = manifestEntry?.muscles.filter((m) => m.share >= 0.7) ?? [];
  const synergistMuscles = manifestEntry?.muscles.filter((m) => m.share < 0.7) ?? [];

  return (
    <article className="exercise">
      <header className="topbar">
        <button
          type="button"
          className="back"
          aria-label="返回"
          onClick={() => (hasHistory ? navigate(-1) : navigate('/library'))}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </button>
        <div>
          <h1>{exercise.name}</h1>
          <p>{exercise.en}</p>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="ex3d-wrap">
            <div className="ex3d-stage" aria-busy="true">
              <div className="ex3d-overlay ex3d-skeleton">
                <div className="ex3d-progress-line" />
                <span className="ex3d-loading-label">準備 3D 舞台…</span>
              </div>
            </div>
            <div className="ex3d-controls" aria-hidden="true" />
          </div>
        }
      >
        <Exercise3DStage
          key={exercise.id}
          exerciseId={exercise.id}
          name={exercise.name}
          showAnkleRing={showAnkleRing}
          activeMistakeIndex={mistakeIdx}
          onMistakeChange={setMistakeIdx}
          onManifest={handleManifest}
        />
      </Suspense>

      {exercise.tags.includes('前腳掌注意') && (
        <div className="safety-banner" role="alert">
          <strong>⚠️ 前腳掌安全提示</strong>
          <p>平地小幅、無痛範圍，痛&gt;3/10就停</p>
        </div>
      )}

      {(exercise.tags.length > 0 || primaryMuscles.length > 0) && (
        <ul className="ex-tags" aria-label="動作標籤與肌群">
          {exercise.tags.map((t) => (
            <li key={t} className={`ex-tag ${t === '前腳掌注意' ? 'is-warn' : t === '腳踝友善' ? 'is-safe' : ''}`}>
              {t}
            </li>
          ))}
          {primaryMuscles.map((m) => (
            <li key={`p-${m.name}`} className="ex-tag is-muscle-primary">
              主動 · {m.name}
            </li>
          ))}
          {synergistMuscles.slice(0, 3).map((m) => (
            <li key={`s-${m.name}`} className="ex-tag is-muscle-synergist">
              協同 · {m.name}
            </li>
          ))}
        </ul>
      )}

      <section>
        <h2 className="section-title">3 步驟做法</h2>
        <ol className="steps" tabIndex={0} aria-label="左右滑動看每一步">
          {exercise.steps.map((step, i) => (
            <li key={step}>
              <b aria-hidden="true">{i + 1}</b>
              <p>{step}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="section-title">常見錯誤</h2>
        <div className={`mistake${mistakeIdx !== null ? ' is-linked-active' : ''}`}>
          {has3DMistakes ? (
            <button
              type="button"
              className="mistake-head-row mistake-head-btn"
              aria-pressed={mistakeIdx !== null}
              onClick={() => setMistakeIdx(mistakeIdx === null ? 0 : null)}
            >
              <ul>
                {errorPoints(exercise.errorTitle).map((point) => (
                  <li key={point}>
                    <span aria-hidden="true">✕</span>
                    {point}
                  </li>
                ))}
              </ul>
              <span className="mistake-3d-pill">
                {mistakeIdx !== null ? '切換回正確姿勢' : '在 3D 看錯誤'}
              </span>
            </button>
          ) : (
            <div className="mistake-head-row">
              <ul>
                {errorPoints(exercise.errorTitle).map((point) => (
                  <li key={point}>
                    <span aria-hidden="true">✕</span>
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {has3DMistakes && manifestEntry && manifestEntry.mistakes.length > 1 && (
            <div className="mistake-variants">
              {manifestEntry.mistakes.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  className={`mistake-variant-btn${mistakeIdx === idx ? ' is-active' : ''}`}
                  onClick={() => setMistakeIdx(mistakeIdx === idx ? null : idx)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
          <More label="代償機制與風險說明">
            <p>{exercise.errorDetail}</p>
          </More>
        </div>
      </section>

      <section>
        <h2 className="section-title">練什麼</h2>
        <p className="lead">{lead}</p>
        {rest && (
          <More label="動作效益與完整說明">
            <p>{rest}</p>
          </More>
        )}
      </section>

      <section>
        <h2 className="section-title">器材怎麼調</h2>
        <ul className="setup">
          {exercise.setupTags.map((tag) => (
            <li key={tag}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
              {tag}
            </li>
          ))}
        </ul>
        <More label="器材調整詳細步驟">
          <p>{exercise.setup}</p>
        </More>
      </section>

      <Prescription exercise={exercise} />

      <HistoryAndSuggestion exercise={exercise} />

      <More className="card alt" label="器材佔用時的替代方案">
        <p>{exercise.alt}</p>
      </More>

      <a className="btn btn-primary btn-block" href={youtubeSearchUrl(exercise)} target="_blank" rel="noreferrer">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5.5v13l11-6.5z" />
        </svg>
        看真人示範（YouTube）
      </a>
      <p className="video-note">{site.videoNote}</p>

      <footer className="ex-credit-foot">
        <Link to="/records#licenses">3D 模型與動作授權聲明（MIT · 含器材授權）</Link>
      </footer>
    </article>
  );
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

function HistoryAndSuggestion({ exercise }: { exercise: Exercise }) {
  const store = useWorkoutStore();
  const last = getLastPerformance(exercise.id, store);
  const sug = suggestion(exercise.id, { exercise, state: store });
  const [overrideInput, setOverrideInput] = useState('');

  if (!last && !sug) {
    return null;
  }

  return (
    <section className="ex-history">
      <h2 className="section-title">上次紀錄與建議（輔助）</h2>

      {last && (
        <div className="card ex-history-card">
          <p className="label">上次</p>
          <p className="ex-history-date">
            {formatShortDate(last.completedAt)}・{last.dayName}
          </p>
          <ul className="ex-history-sets">
            {last.sets.map((s, i) => (
              <li key={s.id}>
                <span className="muted">第 {i + 1} 組</span>
                <strong>{formatSetSummary(s, last.trackingType)}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      {sug && (
        <div className={`sug-box is-${sug.action}`} data-suggestion-action={sug.action}>
          <div className="sug-head">
            <strong>
              {sug.action === 'increase' ? '建議加重' : sug.action === 'override' ? '手動覆寫' : '維持重量'}：
              {sug.suggestedWeight} kg
            </strong>
            {sug.isOverride && (
              <button type="button" className="btn-link" onClick={() => clearOverride(exercise.id)}>
                還原自動
              </button>
            )}
          </div>
          <p className="sug-reason">{sug.reason}</p>
          <div className="sug-override">
            <input
              type="number"
              step="0.5"
              inputMode="decimal"
              className="set-input sug-input"
              aria-label="手動覆寫建議重量"
              placeholder={`${sug.suggestedWeight}`}
              value={overrideInput}
              onChange={(e) => setOverrideInput(e.target.value)}
            />
            <button
              type="button"
              className="btn-chip"
              onClick={() => {
                const v = Number(overrideInput.trim());
                if (overrideInput.trim() !== '' && Number.isFinite(v) && v >= 0) {
                  setOverride(exercise.id, v, '詳情頁手動覆寫');
                  setOverrideInput('');
                }
              }}
            >
              覆寫 kg
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Prescription({ exercise }: { exercise: Exercise }) {
  const [level, setLevel] = useStoredChoice<WeightLevel>('slowpitch.level', LEVELS, 'beginner');
  const { rx } = exercise;
  const dose = parseDose(rx.setsReps);
  const pause = parseRest(rx.rest);

  return (
    <section>
      <h2 className="section-title">重量與組數</h2>

      {dose && pause ? (
        <dl className="stats">
          <div>
            <dt>{dose.setsUnit}數</dt>
            <dd>
              <b>{dose.sets}</b>
              {dose.setsUnit}
            </dd>
          </div>
          <div>
            <dt>{dose.side ?? '每' + dose.setsUnit}</dt>
            <dd>
              <b>{dose.amount}</b>
              {dose.amountUnit}
            </dd>
          </div>
          <div>
            <dt>休息</dt>
            <dd className={pause.unit ? '' : 'is-long'}>
              <b>{pause.value}</b>
              {pause.unit}
            </dd>
          </div>
        </dl>
      ) : (
        <p>
          {rx.setsReps}，{rx.rest}
        </p>
      )}

      <ol className="tempo" aria-label={site.rxLabels.tempo}>
        {tempoSteps(rx.tempo).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      <div className="card level">
        <Segmented
          label="訓練經驗"
          options={LEVELS.map((value) => ({ value, text: site.levelLabels[value] }))}
          value={level}
          onChange={setLevel}
        />
        <p>{exercise.weights[level]}</p>
      </div>

      <More label="重量怎麼選・休息細節">
        <dl className="detail">
          <dt>{site.rxLabels.rm}</dt>
          <dd>{rx.rm}</dd>
          <dt>{site.rxLabels.setsReps}</dt>
          <dd>{rx.setsReps}</dd>
          <dt>{site.rxLabels.rest}</dt>
          <dd>{rx.rest}</dd>
        </dl>
      </More>
    </section>
  );
}
