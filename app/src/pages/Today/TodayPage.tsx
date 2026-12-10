import { Link } from 'react-router-dom';
import Dose from '../../components/Dose';
import ExerciseArt from '../../components/ExerciseArt';
import More from '../../components/More';
import Segmented from '../../components/Segmented';
import { findExercise, schedule, site, warmup } from '../../lib/content';
import { head } from '../../lib/format';
import { useStoredChoice } from '../../lib/useStoredChoice';

const dayIds = schedule.map((d) => d.id);

/** 「Day A｜打擊日（例：週二）」→ Day A、打擊日 */
function dayName(badge: string) {
  const [code, rest = ''] = badge.split('｜');
  return { code, name: head(rest) };
}

const dayOptions = schedule.map((d) => {
  const { code, name } = dayName(d.badge);
  return { value: d.id, text: `${code.replace('Day ', '')}　${name}` };
});

const warmupTitle = site.warmupBadge.split('｜').at(-1)!;

/** 球場的粉筆線：內野菱形、兩條界外線、投手丘 */
function Diamond() {
  return (
    <svg className="diamond" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="0.8" aria-hidden="true">
      <path d="M50 92 12 54 50 16 88 54Z" />
      <path d="M50 92 2 44M50 92 98 44" strokeDasharray="1.5 1.5" />
      <circle cx="50" cy="56" r="4" />
      <rect x="47.5" y="13.5" width="5" height="5" transform="rotate(45 50 16)" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function TodayPage() {
  const [dayId, setDayId] = useStoredChoice('slowpitch.day', dayIds, dayIds[0]);
  const day = schedule.find((d) => d.id === dayId) ?? schedule[0];
  const { code, name } = dayName(day.badge);
  const minutes = day.duration.match(/\d+/)?.[0];
  const first = findExercise(day.items[0].exId);

  return (
    <>
      <header className="today-hero">
        <Diamond />
        <Segmented label="選擇訓練日" options={dayOptions} value={day.id} onChange={setDayId} />
        <p className="today-code" aria-hidden="true">
          {code}
        </p>
        <h1>{name}</h1>
        <p className="today-focus">{day.title.split('＋').map((part) => part.trim()).join('、')}</p>
        <p className="today-meta">
          <b>{day.items.length}</b> 個動作{minutes && <>，約 <b>{minutes}</b> 分鐘</>}
        </p>
      </header>

      <section className="lineup" aria-labelledby="lineup-title">
        <div className="lineup-head">
          <h2 id="lineup-title">今日打序</h2>
          <span>組 × 次</span>
        </div>

        <More className="lineup-warm" label={`先${warmupTitle}`}>
          <ol>
            {warmup.map((item, i) => (
              <li key={item.name}>
                <span className="num">{i + 1}</span>
                <div>
                  <strong>{item.name}</strong>
                  <p className="muted">{item.note}</p>
                </div>
              </li>
            ))}
          </ol>
        </More>

        <ol>
          {day.items.map((item, i) => {
            const exercise = findExercise(item.exId);
            if (!exercise) return null;
            return (
              <li key={item.exId}>
                <Link to={`/exercise/${exercise.id}`} className={i === 0 ? 'lineup-row is-up' : 'lineup-row'}>
                  <span className="lineup-order">{i + 1}</span>
                  <span className="lineup-body">
                    <strong>{exercise.name}</strong>
                    <Dose text={item.note} />
                    <span className="lineup-equip">{head(exercise.equipment)}</span>
                  </span>
                  <span className="lineup-art">
                    <ExerciseArt id={exercise.id} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {first && (
        <Link to={`/exercise/${first.id}`} className="btn btn-primary btn-block lineup-go">
          看第 1 棒：{first.name}
        </Link>
      )}

      <More className="card why" label="這天為什麼這樣排">
        <p>{day.subtitle}</p>
      </More>
    </>
  );
}
