import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Dose from '../../components/Dose';
import ExerciseRow from '../../components/ExerciseRow';
import More from '../../components/More';
import ProgramIcon from '../../components/ProgramIcon';
import type { ScheduleDay, ScheduleGroup } from '../../data/types';
import { findExercise, glossary, schedule, site, warmup } from '../../lib/content';
import { head, orderParts, parseDose, parseRest, restInNote } from '../../lib/format';
import { useStoredChoice } from '../../lib/useStoredChoice';

const dayIds = schedule.map((d) => d.id);
const WEEK = ['一', '二', '三', '四', '五', '六', '日'];
const GROUPS: readonly { id: ScheduleGroup; label: string }[] = [
  { id: 'sport', label: '慢壘專項' },
  { id: 'split', label: '部位分化' },
];

/** 「慢壘｜打擊日」→ 打擊日 */
function dayName(day: ScheduleDay) {
  return day.badge.split('｜')[1] ?? day.shortName;
}

/** 1＝週一 … 7＝週日 */
function isoWeekday(date: Date) {
  return date.getDay() || 7;
}

/** 每個動作的第一個組數加起來（「2–3 組」算 2） */
function totalSets(day: ScheduleDay) {
  return day.items.reduce((sum, item) => sum + (parseInt(parseDose(item.note)?.sets ?? '0', 10) || 0), 0);
}

const warmupTitle = site.warmupBadge.split('｜').at(-1)!;

/** 這次開 app 自己點過的課表：看完動作按返回時頁面會重新掛上，靠它留住選擇 */
let pickedThisVisit: string | null = null;

export default function TodayPage() {
  const now = new Date();
  const today = isoWeekday(now);

  // 這次自己點過就照點的；否則帶出上次選的課表
  const [stored, store] = useStoredChoice('slowpitch.day', dayIds, dayIds[0]);
  // 從半馬分頁「去看課表」進來時，網址會帶 ?day=dayF，直接選那套
  const [params, setParams] = useSearchParams();
  const asked = params.get('day');
  const linked = asked && dayIds.includes(asked) ? asked : null;
  const [dayId, setDayId] = useState(() => linked ?? pickedThisVisit ?? stored);
  const choose = (id: string) => {
    pickedThisVisit = id;
    setDayId(id);
    store(id);
  };

  useEffect(() => {
    if (!linked) return;
    choose(linked);
    setParams({}, { replace: true });
    // 只在帶著 ?day= 進來時做一次
  }, [linked]);

  const day = schedule.find((d) => d.id === dayId) ?? schedule[0];
  const name = dayName(day);
  const minutes = day.duration.match(/\d+/)?.[0];
  const first = findExercise(day.items[0].exId);

  return (
    <>
      <header className="app-head">
        <p className="eyebrow">
          {now.getMonth() + 1} 月 {now.getDate()} 日・週{WEEK[today - 1]}
        </p>
        <h1 className="page-title">今天練什麼</h1>
      </header>

      <section className="picker" aria-label="選擇今天要練的課表">
        {GROUPS.map((group) => {
          const programs = schedule.filter((d) => d.group === group.id);
          return (
            <div key={group.id} className="pick-group">
              <h2 className="label pick-group-label">{group.label}</h2>
              <div className="pick-grid" role="group" aria-label={group.label}>
                {programs.map((program) => {
                  const mins = program.duration.match(/\d+/)?.[0];
                  return (
                    <button
                      key={program.id}
                      type="button"
                      className="pick-card"
                      aria-pressed={program.id === day.id}
                      onClick={() => choose(program.id)}
                    >
                      <span className="pick-card-top">
                        <span className="pick-glyph" aria-hidden="true">
                          <ProgramIcon id={program.id} size={20} />
                        </span>
                        <span className="pick-name">{program.shortName}</span>
                      </span>
                      <span className="pick-meta">
                        {program.items.length} 動作{mins ? ` · ${mins} 分` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      <section className="session" aria-labelledby="session-title">
        <p className="eyebrow">{day.group === 'sport' ? '慢壘專項課表' : '部位分化課表'}</p>
        <div className="session-head">
          <span className="session-letter" aria-hidden="true">
            <ProgramIcon id={day.id} size={30} />
          </span>
          <div>
            <h2 id="session-title">{name}</h2>
            <p className="muted">{day.title.split('＋').map((part) => part.trim()).join('・')}</p>
          </div>
        </div>

        <dl className="session-stats">
          <div>
            <dt>動作</dt>
            <dd>{day.items.length}</dd>
          </div>
          <div>
            <dt>總組數</dt>
            <dd>{totalSets(day)}</dd>
          </div>
          {minutes && (
            <div>
              <dt>時間</dt>
              <dd>
                {minutes}
                <small>分</small>
              </dd>
            </div>
          )}
        </dl>

        {first && (
          <Link to={`/exercise/${first.id}`} className="btn btn-primary btn-block">
            從第 1 個動作開始
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </Link>
        )}
      </section>

      <section className="plan" aria-labelledby="plan-title">
        <div className="plan-head">
          <h2 id="plan-title" className="label">
            課表
          </h2>
          <span className="label">組 × 次・休息</span>
        </div>

        <More className="plan-warm" label={<>熱身<span className="muted">{warmupTitle.replace('熱身', '')}</span></>}>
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

        <ol className="plan-list">
          {day.items.map((item, i) => {
            const exercise = findExercise(item.exId);
            if (!exercise) return null;
            const { purpose, gear, chained } = orderParts(item.order);
            const rest = restInNote(item.note) ?? (() => {
              const r = parseRest(exercise.rx.rest);
              return r?.unit ? `${r.value} ${r.unit}` : null;
            })();
            return (
              <li key={item.exId}>
                <ExerciseRow
                  id={exercise.id}
                  index={i + 1}
                  chained={chained}
                  eyebrow={
                    <>
                      {purpose}
                      <span className="sep">·</span>
                      {gear ?? head(exercise.equipment)}
                      {chained && <span className="chain-tag">接著做</span>}
                    </>
                  }
                  title={exercise.name}
                  detail={
                    <>
                      <Dose text={item.note} />
                      {rest && <span className="rest">休 {rest}</span>}
                    </>
                  }
                />
              </li>
            );
          })}
        </ol>
      </section>

      <section className="notes" aria-label="訓練須知">
        <More className="card" label="這套為什麼這樣排">
          <p>{day.subtitle}</p>
        </More>
        <More className="card" label="排程與場館提醒">
          <dl className="detail">
            {site.scheduleNotes.map((note) => (
              <div key={note.label}>
                <dt>{note.label.replace(/^\P{L}+/u, '').replace(/[：:]$/, '')}</dt>
                <dd>
                  {note.body.map((seg, i) => (seg.bold ? <b key={i}>{seg.text}</b> : <span key={i}>{seg.text}</span>))}
                </dd>
              </div>
            ))}
          </dl>
        </More>
        <More className="card" label="課表用語與加重規則">
          <dl className="detail">
            {glossary.map((g) => (
              <div key={g.term}>
                <dt>{g.term}</dt>
                <dd>{g.definition}</dd>
              </div>
            ))}
          </dl>
        </More>
      </section>
    </>
  );
}
