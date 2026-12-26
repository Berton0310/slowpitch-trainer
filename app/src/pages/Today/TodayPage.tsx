import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Dose from '../../components/Dose';
import ExerciseRow from '../../components/ExerciseRow';
import More from '../../components/More';
import ProgramIcon from '../../components/ProgramIcon';
import type { ScheduleDay, ScheduleGroup } from '../../data/types';
import { exercisesById, findExercise, glossary, schedule, site, warmup } from '../../lib/content';
import { head, orderParts, parseDose, parseRest, restInNote } from '../../lib/format';
import { cleanNoteText } from '../../lib/substitutes';
import { useStoredChoice } from '../../lib/useStoredChoice';
import { getWeeklyProgress, setIosInstallDismissed, startDraft, useWorkoutStore } from '../../lib/workoutStore';

const dayIds = schedule.map((d) => d.id);
const WEEK = ['一', '二', '三', '四', '五', '六', '日'];
const GROUPS: readonly { id: ScheduleGroup; label: string }[] = [
  { id: 'base', label: '基礎增肌' },
  { id: 'run-protect', label: '半馬與保護' },
  { id: 'sport', label: '專項訓練' },
];

const GROUP_BADGE_LABEL: Record<ScheduleGroup, string> = {
  base: '基礎增肌課表',
  'run-protect': '半馬與保護課表',
  sport: '專項訓練課表',
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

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

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

const warmupTitle = site.warmupBadge.split('｜').at(-1)!;

/** 這次開 app 自己點過的課表：看完動作按返回時頁面會重新掛上，靠它留住選擇 */
let pickedThisVisit: string | null = null;

export default function TodayPage() {
  const now = new Date();
  const today = isoWeekday(now);
  const navigate = useNavigate();
  const store = useWorkoutStore();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  // 這次自己點過就照點的；否則帶出上次選的課表
  const [stored, storeChoice] = useStoredChoice('slowpitch.day', dayIds, dayIds[0]);
  const [dayId, setDayId] = useState(() => pickedThisVisit ?? stored);
  const choose = (id: string) => {
    pickedThisVisit = id;
    setDayId(id);
    storeChoice(id);
  };

  const day = schedule.find((d) => d.id === dayId) ?? schedule[0];
  const name = dayName(day);
  const minutes = day.duration.match(/\d+/)?.[0];
  const setsTotal = totalSets(day);
  const draft = store.draft;
  const hasDraftForThisDay = draft?.dayId === day.id;
  const weekly = getWeeklyProgress(store, now);

  const handleStart = () => {
    if (draft && draft.dayId === day.id) {
      navigate(`/workout/${day.id}`);
      return;
    }
    if (draft && draft.dayId !== day.id) {
      navigate(`/workout/${day.id}`);
      return;
    }
    startDraft(day, exercisesById);
    navigate(`/workout/${day.id}`);
  };

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const showIosHint = isIosDevice() && !isStandaloneMode() && !store.settings.iosInstallDismissed;

  return (
    <>
      <header className="app-head">
        <p className="eyebrow">
          {now.getMonth() + 1} 月 {now.getDate()} 日・週{WEEK[today - 1]}
        </p>
        <h1 className="page-title">今天練什麼</h1>
      </header>

      <section className="weekly-card" aria-label="本週完成度">
        <div className="weekly-head">
          <div>
            <span className="weekly-label">本週完成度</span>
            <p className="weekly-sub">目標 {weekly.targetMin}–{weekly.targetMax} 次・休息日也算達成</p>
          </div>
          <strong className="weekly-count">
            {weekly.count}
            <small> / {weekly.targetMax} 次</small>
          </strong>
        </div>
        <div className="weekly-days" role="list">
          {weekly.days.map((d) => (
            <div
              key={d.dateKey}
              role="listitem"
              className={`weekly-day${d.trained ? ' is-trained' : ''}${d.isToday ? ' is-today' : ''}${d.isFuture ? ' is-future' : ''}`}
              aria-label={`週${d.label} ${d.trained ? '已練' : d.isFuture ? '待排' : '休息'}`}
            >
              <span className="weekly-day-dot">{d.trained ? '✓' : '·'}</span>
              <span className="weekly-day-lbl">{d.label}</span>
            </div>
          ))}
        </div>
      </section>

      {installPrompt && (
        <div className="pwa-banner card">
          <div>
            <strong>安裝 Platework 到主畫面</strong>
            <p className="muted">像原生 App 一樣開啟，訓練紀錄更不容易遺失。</p>
          </div>
          <button type="button" className="btn-chip is-active" onClick={handleInstall}>
            安裝
          </button>
        </div>
      )}

      {!installPrompt && showIosHint && (
        <div className="pwa-banner card">
          <div>
            <strong>加入主畫面（iOS）</strong>
            <p className="muted">點選 Safari 下方「分享」→「加入主畫面」，離線記錄更安心。</p>
          </div>
          <button
            type="button"
            className="btn-chip is-muted"
            onClick={() => setIosInstallDismissed(true)}
          >
            知道了
          </button>
        </div>
      )}

      {draft && !hasDraftForThisDay && (
        <Link to={`/workout/${draft.dayId}`} className="draft-banner card">
          <div>
            <span className="eyebrow">進行中草稿</span>
            <strong>繼續訓練：{draft.dayName}</strong>
          </div>
          <span className="draft-banner-cta">繼續 →</span>
        </Link>
      )}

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
                          <ProgramIcon id={program.id} size={18} />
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
        <p className="eyebrow">{GROUP_BADGE_LABEL[day.group]}・{day.frequency}</p>
        <div className="session-head">
          <span className="session-letter" aria-hidden="true">
            <ProgramIcon id={day.id} size={24} />
          </span>
          <div>
            <h2 id="session-title">{name}</h2>
            <p className="muted">{day.title.split('＋').map((part) => part.trim()).join('・')}</p>
          </div>
        </div>

        <div className="session-caution" role="note">
          <span className="session-caution-label">⚠️ 防衝突與提醒</span>
          <p>{day.caution}</p>
        </div>

        <dl className="session-stats">
          <div>
            <dt>動作</dt>
            <dd>{day.items.length}</dd>
          </div>
          <div>
            <dt>總組數</dt>
            <dd>{setsTotal}</dd>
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
      </section>

      <section className="plan" aria-labelledby="plan-title">
        <div className="plan-head">
          <h2 id="plan-title" className="label">
            課表動作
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
            const cleanedDose = cleanNoteText(item.note);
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
                    <span className="dose-lines">
                      <Dose text={cleanedDose || item.note} />
                      {rest && (
                        <span className="dose-line-sub">
                          <span className="rest-pill">休 {rest}</span>
                        </span>
                      )}
                    </span>
                  }
                />
              </li>
            );
          })}
        </ol>
      </section>

      <section className="notes" aria-label="訓練須知">
        <More className="card" label="這套課表的設計邏輯">
          <p>{day.subtitle}</p>
        </More>
        <More className="card" label="排程與場館器材提醒">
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

      {/* 底部 sticky action bar：開始訓練永遠落在首屏拇指區 */}
      <div className="sticky-action-bar">
        <div className="sticky-action-inner">
          <div className="sticky-action-meta">
            <strong>{name}</strong>
            <span>
              {day.items.length} 動作 · {setsTotal} 組{minutes ? ` · ${minutes} 分` : ''}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary sticky-action-btn"
            onClick={handleStart}
          >
            {hasDraftForThisDay ? '繼續訓練' : '開始訓練'}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>
    </>
  );
}
