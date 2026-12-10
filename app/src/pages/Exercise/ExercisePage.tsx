import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import More from '../../components/More';
import MotionPlayer from '../../components/MotionPlayer/MotionPlayer';
import Segmented from '../../components/Segmented';
import type { Exercise, WeightLevel } from '../../data/types';
import { findExercise, site, youtubeSearchUrl } from '../../lib/content';
import { errorPoints, parseDose, parseRest, splitFirstSentence, tempoSteps } from '../../lib/format';
import { useStoredChoice } from '../../lib/useStoredChoice';

const LEVELS: readonly WeightLevel[] = ['beginner', 'intermediate'];

export default function ExercisePage() {
  const { id } = useParams();
  const exercise = findExercise(id);
  const navigate = useNavigate();
  // 直接打開網址進來時沒有上一頁，返回就去動作庫
  const hasHistory = useLocation().key !== 'default';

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

      <MotionPlayer key={exercise.id} id={exercise.id} name={exercise.name} />

      <section>
        <h2 className="section-title">練什麼</h2>
        <p className="lead">{lead}</p>
        {rest && (
          <More label="更多">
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
        <More label="完整說明">
          <p>{exercise.setup}</p>
        </More>
      </section>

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
        <div className="mistake">
          <ul>
            {errorPoints(exercise.errorTitle).map((point) => (
              <li key={point}>
                <span aria-hidden="true">✕</span>
                {point}
              </li>
            ))}
          </ul>
          <More label="為什麼不行">
            <p>{exercise.errorDetail}</p>
          </More>
        </div>
      </section>

      <Prescription exercise={exercise} />

      <More className="card alt" label="器材被佔用？看替代動作">
        <p>{exercise.alt}</p>
      </More>

      <a className="btn btn-primary btn-block" href={youtubeSearchUrl(exercise)} target="_blank" rel="noreferrer">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5.5v13l11-6.5z" />
        </svg>
        看真人示範（YouTube）
      </a>
      <p className="video-note">{site.videoNote}</p>
    </article>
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
