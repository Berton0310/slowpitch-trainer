import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import More from '../../components/More';
import RunIcon from '../../components/RunIcon';
import type { RunSession } from '../../data/types';
import { runPlan } from '../../lib/content';
import {
  WEEKDAY,
  addDays,
  checkable,
  dateKey,
  daysBetween,
  longDate,
  raceStage,
  sessionOn,
  shortDate,
  useDoneDays,
  weekIndexOf,
  weekdayIndex,
} from '../../lib/runPlan';

const { race } = runPlan;
const raceLabel = `${shortDate(race.date)}（${WEEKDAY[weekdayIndex(race.date)]}）`;

/** 網址加 ?d=2027-02-27 可以看那天的畫面（檢查比賽日、賽後用） */
function previewDay(value: string | null) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

/** 哪一週的哪一段階段（給階段條和標題用） */
function phaseOf(weekIndex: number) {
  return runPlan.weeks[weekIndex]?.phase ?? runPlan.weeks[0].phase;
}

function longLine(weekIndex: number) {
  const week = runPlan.weeks[weekIndex];
  if (week.days.some((id) => runPlan.sessions[id]?.kind === 'race')) return '這週比賽';
  return week.longKm != null ? `這週長跑 ${week.longKm} 公里` : `這週${week.longNote ?? ''}`;
}

export default function RunPage() {
  const [params] = useSearchParams();
  const today = previewDay(params.get('d')) ?? dateKey(new Date());
  const stage = raceStage(today);
  const weekIndex = weekIndexOf(today) ?? runPlan.weeks.length - 1;

  const [viewing, setViewing] = useState<string | null>(null);
  const [done, setDone] = useDoneDays();
  const [weeksOpen, setWeeksOpen] = useState(false);
  const [openTip, setOpenTip] = useState<number | null>(null);

  const shown = viewing ?? today;
  const weekStart = addDays(runPlan.planStart, weekIndex * 7);

  return (
    <>
      <header className="run-head">
        {stage === 'before' && (
          <>
            <p className="eyebrow">
              {longDate(today)}・第 {weekIndex + 1} 週・{phaseOf(weekIndex)}期
            </p>
            <h1 className="page-title">{race.name}</h1>
            <div className="run-count">
              <span className="run-count-num">{daysBetween(today, race.date)}</span>
              <span className="run-count-text">
                天後比賽・{raceLabel} {race.start} 開跑
              </span>
            </div>
          </>
        )}
        {stage === 'race' && (
          <>
            <p className="eyebrow">{longDate(today)}・比賽日</p>
            <h1 className="page-title">{race.name}</h1>
            <div className="run-count">
              <span className="run-count-word">今天</span>
              <span className="run-count-text">
                {race.start} 開跑・限時 {race.limitHours} 小時
              </span>
            </div>
          </>
        )}
        {stage === 'after' && (
          <>
            <p className="eyebrow">{longDate(today)}・恢復週</p>
            <h1 className="page-title">{race.name}</h1>
            <div className="run-count">
              <span className="run-finish-badge">
                <RunIcon name="check" size={26} strokeWidth={2.5} />
              </span>
              <span className="run-count-word is-good">完賽</span>
              <span className="run-count-text">
                {shortDate(race.date)} 跑完 {race.km} 公里
              </span>
            </div>
          </>
        )}
        <PhaseBar stage={stage} weekIndex={weekIndex} />
      </header>

      <DayCard
        date={shown}
        today={today}
        done={done.has(shown)}
        onDone={(value) => setDone(shown, value)}
        onBack={viewing ? () => setViewing(null) : undefined}
      />

      {stage !== 'after' && (
        <>
          <section className="run-week" aria-labelledby="run-week-title">
            <div className="run-week-head">
              <h2 id="run-week-title">這週</h2>
              <span>
                {shortDate(weekStart)}–{shortDate(addDays(weekStart, 6))}
              </span>
            </div>
            <div className="run-strip">
              {WEEKDAY.map((wd, i) => {
                const key = addDays(weekStart, i);
                const session = sessionOn(key);
                const isDone = done.has(key);
                const past = daysBetween(key, today) > 0;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`run-day is-${session.kind}${key === today ? ' is-today' : ''}${past && !isDone ? ' is-past' : ''}`}
                    aria-pressed={key === shown}
                    aria-label={`${shortDate(key)} 週${wd}：${session.title}${isDone ? '，已完成' : ''}`}
                    onClick={() => setViewing(key === today ? null : key)}
                  >
                    {isDone && (
                      <span className="run-day-done">
                        <RunIcon name="check" size={12} strokeWidth={3.5} />
                      </span>
                    )}
                    <span className="run-day-date">
                      {wd} {key.slice(8).replace(/^0/, '')}
                    </span>
                    <span className="run-day-icon">
                      <RunIcon name={session.kind} />
                    </span>
                    <span className="run-day-word">{session.short}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className={`run-weeks${weeksOpen ? ' is-open' : ''}`}>
            <button type="button" className="run-row" aria-expanded={weeksOpen} onClick={() => setWeeksOpen(!weeksOpen)}>
              <span className="run-row-icon">
                <RunIcon name="calendar" />
              </span>
              <span className="run-row-text">
                <span className="run-row-title">全部週次</span>
                <span className="run-row-sub">
                  {weeksOpen ? '右邊是每週長跑距離' : `${runPlan.weeks.length} 週・${longLine(weekIndex)}`}
                </span>
              </span>
              <span className="run-row-chevron">
                <RunIcon name={weeksOpen ? 'up' : 'down'} size={20} strokeWidth={2.5} />
              </span>
            </button>
            {weeksOpen && (
              <ol className="run-weeks-list">
                {runPlan.weeks.map((week, i) => (
                  <li key={week.start} className={i === weekIndex ? 'is-current' : undefined}>
                    <span className="run-weeks-no">W{i + 1}</span>
                    <span>
                      {shortDate(week.start)} {week.phase}
                      {week.tag && <span className="run-weeks-tag">{week.tag}</span>}
                    </span>
                    {week.longKm != null ? (
                      <span className="run-weeks-km">
                        {week.longKm}
                        <small>公里</small>
                      </span>
                    ) : (
                      <span className="run-weeks-note">{week.longNote}</span>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="run-tips" aria-labelledby="run-tips-title">
            <h2 id="run-tips-title" className="label">
              小提醒
            </h2>
            {runPlan.tips.map((tip, i) => {
              const open = openTip === i;
              return (
                <div key={tip.title} className={`run-tip${open ? ' is-open' : ''}`}>
                  <button type="button" className="run-row" aria-expanded={open} onClick={() => setOpenTip(open ? null : i)}>
                    <span className={`run-row-icon is-${tip.icon}`}>
                      <RunIcon name={tip.icon} />
                    </span>
                    <span className="run-row-text">
                      <span className="run-row-title">{tip.title}</span>
                    </span>
                    <span className="run-row-chevron">
                      <RunIcon name={open ? 'up' : 'down'} size={20} strokeWidth={2.5} />
                    </span>
                  </button>
                  {open && (
                    <ul className="run-tip-lines">
                      {tip.lines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}
    </>
  );
}

function PhaseBar({ stage, weekIndex }: { stage: 'before' | 'race' | 'after'; weekIndex: number }) {
  const total = runPlan.weeks.length;
  let first = 0;
  return (
    <div className={`run-phases is-${stage}`}>
      <div className="run-phase-bar" aria-hidden="true">
        {runPlan.weeks.map((week, i) => (
          <span key={week.start} className={stage !== 'before' || i <= weekIndex ? 'is-filled' : undefined} />
        ))}
      </div>
      {stage === 'before' && (
        <div className="run-phase-labels" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
          {runPlan.phases.map((phase) => {
            const start = first;
            first += phase.weeks;
            const isCurrent = weekIndex >= start && weekIndex < first;
            return (
              <span key={`${phase.label}-${start}`} className={isCurrent ? 'is-current' : undefined} style={{ gridColumn: `${start + 1} / span ${phase.weeks}` }}>
                {phase.label}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DayCard({
  date,
  today,
  done,
  onDone,
  onBack,
}: {
  date: string;
  today: string;
  done: boolean;
  onDone: (value: boolean) => void;
  onBack?: () => void;
}) {
  const session = sessionOn(date);
  const tomorrow = sessionOn(addDays(date, 1));
  const isToday = date === today;
  const when = isToday ? '今天' : `${shortDate(date)}（${WEEKDAY[weekdayIndex(date)]}）`;
  const canCheck = checkable(session) && daysBetween(date, today) >= 0;
  const next = tomorrowText(tomorrow);

  const back = onBack && (
    <button type="button" className="run-back" onClick={onBack}>
      <RunIcon name="back" size={16} strokeWidth={2.5} />
      回到今天
    </button>
  );

  if (session.kind === 'recover') {
    return (
      <section className="run-card run-card-small">
        <span className="run-card-icon is-quiet">
          <RunIcon name="recover" size={24} />
        </span>
        <div className="run-card-small-text">
          <strong>{session.title}</strong>
          <span>{session.lead}</span>
        </div>
        {back}
      </section>
    );
  }

  if (session.kind === 'rest') {
    return (
      <section className="run-card run-card-small">
        <span className="run-card-icon is-quiet">
          <RunIcon name="rest" size={24} />
        </span>
        <div className="run-card-small-text">
          <strong>{isToday ? '今天休息' : `${when}休息`}</strong>
          <span>明天：{next}</span>
        </div>
        {back}
      </section>
    );
  }

  if (done && canCheck) {
    return (
      <section className="run-card run-card-small is-done">
        <span className="run-card-icon is-done">
          <RunIcon name="check" size={26} />
        </span>
        <div className="run-card-small-text">
          <strong>{isToday ? '完成了' : `${when}完成了`}</strong>
          <span>
            {session.title}・明天：{next}
          </span>
        </div>
        <button type="button" className="run-undo" onClick={() => onDone(false)}>
          取消
        </button>
        {back}
      </section>
    );
  }

  return (
    <section className="run-card" aria-labelledby="run-card-title">
      <div className="run-card-top">
        <p className="eyebrow">{when}</p>
        {back}
      </div>
      <div className="session-head">
        <span className={`run-card-icon is-${session.kind}`}>
          <RunIcon name={session.kind} size={28} />
        </span>
        <div>
          <h2 id="run-card-title">{session.title}</h2>
          {session.lead && <p className="muted">{session.lead}</p>}
        </div>
      </div>

      {session.stats && (
        <dl className="session-stats">
          {session.stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd className={/^[\d.]/.test(stat.value) ? undefined : 'is-word'}>
                {stat.value}
                {stat.unit && <small>{stat.unit}</small>}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {session.steps && (
        <ol className="run-steps">
          {session.steps.map((step, i) => (
            <li key={step}>
              <span>{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      )}

      {session.howTo && (
        <More className="run-howto" label="看測試怎麼做">
          <ul>
            {session.howTo.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </More>
      )}

      {session.programId && (
        <Link to={`/?day=${session.programId}`} className="btn btn-block">
          去看課表
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </Link>
      )}

      {canCheck && (
        <button type="button" className="btn btn-block run-done-btn" onClick={() => onDone(true)}>
          <RunIcon name="check" />
          跑完了
        </button>
      )}

      {session.kind !== 'race' && <p className="run-next">明天：{next}</p>}
    </section>
  );
}

function tomorrowText(session: RunSession) {
  return session.kind === 'rest' ? '休息' : session.title;
}
