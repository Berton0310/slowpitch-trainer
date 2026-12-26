import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { prefetchExercise3D } from '../../components/Exercise3D/playerHost';
import StepperField from '../../components/StepperField';
import type { Exercise, TrackingType } from '../../data/types';
import { exerciseDisplayName, exercisesById, findExercise, schedule } from '../../lib/content';
import { head } from '../../lib/format';
import { cleanNoteText, findSubstitutes } from '../../lib/substitutes';
import {
  clearOverride,
  completeSession,
  createEmptySet,
  discardDraft,
  formatSetSummary,
  getExercisePR,
  getLastPerformance,
  isSetPR,
  setDraftRest,
  setOverride,
  startDraft,
  suggestion,
  updateDraft,
  useWorkoutStore,
  type SessionExercise,
  type WorkoutSession,
  type WorkoutSet,
} from '../../lib/workoutStore';

const Workout3DSheet = lazy(() => import('../../components/Exercise3D/Workout3DSheet'));

const TRACKING_LABEL: Record<TrackingType, string> = {
  weight_reps: '重量×次數',
  reps: '徒手次數',
  time: '計時秒數',
  per_side: '單邊（左/右）',
};

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function parseOptionalNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function calcSessionVolume(session: WorkoutSession): number {
  let vol = 0;
  for (const ex of session.exercises) {
    if (ex.skipped) continue;
    for (const s of ex.sets) {
      if (!s.completed) continue;
      if (ex.trackingType === 'weight_reps' && s.weight && s.reps) {
        vol += s.weight * s.reps;
      } else if (ex.trackingType === 'per_side' && s.weight) {
        vol += s.weight * ((s.leftReps ?? 0) + (s.rightReps ?? 0));
      }
    }
  }
  return Math.round(vol);
}

export default function WorkoutPage() {
  const { dayId } = useParams();
  const navigate = useNavigate();
  const store = useWorkoutStore();
  const [completed, setCompleted] = useState<WorkoutSession | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [editingRestExId, setEditingRestExId] = useState<string | null>(null);
  const [swapExIdx, setSwapExIdx] = useState<number | null>(null);
  const [quick3DEx, setQuick3DEx] = useState<Exercise | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [skipUndo, setSkipUndo] = useState<{ exIdx: number; name: string } | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const discardingRef = useRef(false);

  const day = useMemo(() => schedule.find((d) => d.id === dayId), [dayId]);
  const draft = store.draft;

  useEffect(() => {
    if (!day || completed || discardingRef.current) return;
    if (!store.draft) {
      startDraft(day, exercisesById);
    }
  }, [day, completed, store.draft]);

  // 訓練模式：背景預載下一個動作的 3D 資產
  const activeIdx = draft ? Math.max(0, Math.min(draft.activeIndex ?? 0, draft.exercises.length - 1)) : 0;
  const nextExId = draft?.exercises[activeIdx + 1]?.exerciseId;
  useEffect(() => {
    if (!nextExId) return;
    const t = window.setTimeout(() => {
      void prefetchExercise3D(nextExId);
    }, 800);
    return () => window.clearTimeout(t);
  }, [nextExId]);

  // 以結束時間戳回推剩餘秒數（不用 setInterval 遞減計數）
  useEffect(() => {
    if (!draft?.restEndsAt) return;
    const tick = () => setNowMs(Date.now());
    tick();
    const id = window.setInterval(tick, 250);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [draft?.restEndsAt]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  if (completed) {
    return <WorkoutSummary session={completed} />;
  }

  if (!day) {
    return (
      <div className="empty">
        <p>找不到這套課表</p>
        <Link to="/" className="btn btn-primary">
          回今天
        </Link>
      </div>
    );
  }

  if (draft && draft.dayId !== day.id) {
    return (
      <section className="workout-conflict card">
        <p className="eyebrow">進行中草稿</p>
        <h1 className="page-title">已有未完成的訓練</h1>
        <p className="muted">
          目前有一份「{draft.dayName}」草稿（{formatShortDate(draft.startedAt)} 開始）。
        </p>
        <div className="workout-conflict-actions">
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => navigate(`/workout/${draft.dayId}`, { replace: true })}
          >
            繼續「{draft.dayName}」
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={() => {
              if (window.confirm(`確定放棄「${draft.dayName}」草稿並開始新課表嗎？`)) {
                startDraft(day, exercisesById);
              }
            }}
          >
            放棄草稿，開始「{day.shortName}」
          </button>
        </div>
      </section>
    );
  }

  if (!draft) {
    return (
      <div className="empty">
        <p className="muted">準備訓練中…</p>
      </div>
    );
  }

  const activeIndex = Math.max(0, Math.min(draft.activeIndex ?? 0, draft.exercises.length - 1));
  const totalSets = draft.exercises.reduce((sum, ex) => (ex.skipped ? sum : sum + ex.sets.length), 0);
  const doneSets = draft.exercises.reduce(
    (sum, ex) => (ex.skipped ? sum : sum + ex.sets.filter((s) => s.completed).length),
    0,
  );
  const allSetsDone = totalSets > 0 && doneSets >= totalSets;

  const restEndsAt = draft.restEndsAt;
  const restRemainingSec = restEndsAt ? (restEndsAt - nowMs) / 1000 : null;
  const restDone = restRemainingSec !== null && restRemainingSec <= 0;

  const setActiveIndex = (idx: number) => {
    const safe = Math.max(0, Math.min(idx, draft.exercises.length - 1));
    updateDraft((d) => ({ ...d, activeIndex: safe }));
  };

  const handleUpdateSet = (exIdx: number, setIdx: number, patch: Partial<WorkoutSet>, manualWeight?: boolean) => {
    const targetEx = draft.exercises[exIdx];
    updateDraft((d) => {
      const nextExercises = d.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        const nextSets = ex.sets.map((s, j) => {
          if (j !== setIdx) return s;
          return { ...s, ...patch, updatedAt: new Date().toISOString() };
        });
        return { ...ex, sets: nextSets };
      });
      return { ...d, exercises: nextExercises };
    });

    if (manualWeight && patch.weight !== undefined && targetEx) {
      setOverride(targetEx.exerciseId, patch.weight, '訓練中手動修改');
    }
  };

  const handleToggleComplete = (exIdx: number, setIdx: number) => {
    const ex = draft.exercises[exIdx];
    const currentSet = ex.sets[setIdx];
    const nextDone = !currentSet.completed;
    const exMeta = findExercise(ex.exerciseId);

    updateDraft((d) => {
      const nextExercises = d.exercises.map((item, i) => {
        if (i !== exIdx) return item;
        const nextSets = item.sets.map((s, j) => {
          if (j !== setIdx) return s;
          return {
            ...s,
            completed: nextDone,
            completedAt: nextDone ? new Date().toISOString() : undefined,
            updatedAt: new Date().toISOString(),
          };
        });
        return { ...item, sets: nextSets };
      });
      return { ...d, exercises: nextExercises };
    });

    if (nextDone) {
      const endsAt = Date.now() + ex.restSec * 1000;
      setDraftRest(endsAt, `${exMeta?.name ?? ex.name ?? ex.exerciseId}・第 ${setIdx + 1} 組`);
    }
  };

  const handleAddSet = (exIdx: number) => {
    updateDraft((d) => ({
      ...d,
      exercises: d.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        const prev = ex.sets[ex.sets.length - 1];
        const nextSet = createEmptySet(ex.exerciseId, ex.trackingType, {
          weight: prev?.weight,
          reps: prev?.reps,
          seconds: prev?.seconds,
          leftReps: prev?.leftReps,
          rightReps: prev?.rightReps,
        });
        return { ...ex, sets: [...ex.sets, nextSet] };
      }),
    }));
  };

  const handleRemoveSet = (exIdx: number) => {
    updateDraft((d) => ({
      ...d,
      exercises: d.exercises.map((ex, i) => {
        if (i !== exIdx || ex.sets.length <= 1) return ex;
        return { ...ex, sets: ex.sets.slice(0, -1) };
      }),
    }));
  };

  const handleToggleSkip = (exIdx: number) => {
    const target = draft.exercises[exIdx];
    const willSkip = !target.skipped;
    const displayName = exerciseDisplayName(target.exerciseId, target.name);

    updateDraft((d) => ({
      ...d,
      exercises: d.exercises.map((ex, i) => (i === exIdx ? { ...ex, skipped: willSkip } : ex)),
    }));

    if (willSkip) {
      setSkipUndo({ exIdx, name: displayName });
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = window.setTimeout(() => setSkipUndo(null), 5000);
    } else if (skipUndo?.exIdx === exIdx) {
      setSkipUndo(null);
    }
  };

  const handleUndoSkip = () => {
    if (!skipUndo) return;
    const { exIdx } = skipUndo;
    updateDraft((d) => ({
      ...d,
      exercises: d.exercises.map((ex, i) => (i === exIdx ? { ...ex, skipped: false } : ex)),
    }));
    setSkipUndo(null);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
  };

  const handleChangeRestSec = (exIdx: number, restSec: number) => {
    const safe = Math.max(10, Math.min(600, Math.round(restSec)));
    updateDraft((d) => ({
      ...d,
      exercises: d.exercises.map((ex, i) => (i === exIdx ? { ...ex, restSec: safe } : ex)),
    }));
  };

  const handleOverrideWeight = (exIdx: number, exerciseId: string, weight: number) => {
    setOverride(exerciseId, weight, '訓練中手動覆寫');
    updateDraft((d) => ({
      ...d,
      exercises: d.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s) => (s.completed ? s : { ...s, weight, updatedAt: new Date().toISOString() })),
        };
      }),
    }));
  };

  const handleApplyLast = (exIdx: number, lastSets: WorkoutSet[]) => {
    if (lastSets.length === 0) return;
    updateDraft((d) => ({
      ...d,
      exercises: d.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        const nextSets = ex.sets.map((s, si) => {
          if (s.completed) return s;
          const ref = lastSets[si] ?? lastSets[lastSets.length - 1];
          return {
            ...s,
            weight: ref.weight ?? s.weight,
            reps: ref.reps ?? s.reps,
            seconds: ref.seconds ?? s.seconds,
            leftReps: ref.leftReps ?? s.leftReps,
            rightReps: ref.rightReps ?? s.rightReps,
            updatedAt: new Date().toISOString(),
          };
        });
        return { ...ex, sets: nextSets };
      }),
    }));
  };

  const handleReplaceExercise = (exIdx: number, nextEx: Exercise) => {
    const last = getLastPerformance(nextEx.id, store);
    updateDraft((d) => ({
      ...d,
      exercises: d.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        const origId = ex.replacedFromId ?? ex.exerciseId;
        const origName = ex.replacedFromName ?? exerciseDisplayName(ex.exerciseId, ex.name);
        const origNote = ex.replacedFromNote ?? ex.note;
        const setCount = Math.max(1, ex.sets.length);
        const newSets: WorkoutSet[] = [];
        for (let si = 0; si < setCount; si++) {
          const ref = last?.sets[si] ?? last?.sets[last.sets.length - 1];
          newSets.push(
            createEmptySet(nextEx.id, nextEx.trackingType, {
              weight: ref?.weight,
              reps: ref?.reps ?? ex.targetRepsMin ?? undefined,
              seconds: ref?.seconds,
              leftReps: ref?.leftReps ?? ex.targetRepsMin ?? undefined,
              rightReps: ref?.rightReps ?? ex.targetRepsMin ?? undefined,
            }),
          );
        }
        return {
          ...ex,
          exerciseId: nextEx.id,
          name: nextEx.name,
          trackingType: nextEx.trackingType,
          note: nextEx.rx.setsReps ? `${nextEx.rx.setsReps}` : '',
          replacedFromId: origId,
          replacedFromName: origName,
          replacedFromNote: origNote,
          sets: newSets,
        };
      }),
    }));
    setSwapExIdx(null);
  };

  const handleRestoreOriginal = (exIdx: number) => {
    const target = draft.exercises[exIdx];
    if (!target.replacedFromId) return;
    const origEx = findExercise(target.replacedFromId);
    if (!origEx) return;
    const last = getLastPerformance(origEx.id, store);
    updateDraft((d) => ({
      ...d,
      exercises: d.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        const setCount = Math.max(1, ex.sets.length);
        const newSets: WorkoutSet[] = [];
        for (let si = 0; si < setCount; si++) {
          const ref = last?.sets[si] ?? last?.sets[last.sets.length - 1];
          newSets.push(
            createEmptySet(origEx.id, origEx.trackingType, {
              weight: ref?.weight,
              reps: ref?.reps ?? ex.targetRepsMin ?? undefined,
              seconds: ref?.seconds,
              leftReps: ref?.leftReps ?? ex.targetRepsMin ?? undefined,
              rightReps: ref?.rightReps ?? ex.targetRepsMin ?? undefined,
            }),
          );
        }
        return {
          ...ex,
          exerciseId: origEx.id,
          name: origEx.name,
          trackingType: origEx.trackingType,
          note: ex.replacedFromNote ?? ex.note,
          replacedFromId: undefined,
          replacedFromName: undefined,
          replacedFromNote: undefined,
          sets: newSets,
        };
      }),
    }));
  };

  // 職責分離：未填任何值也可完成整場並存檔，不跳必填警告
  const handleFinish = () => {
    const session = completeSession();
    setCompleted(session);
    window.scrollTo(0, 0);
  };

  const handleDiscard = () => {
    setMenuOpen(false);
    if (window.confirm('確定放棄這場訓練嗎？草稿會被清除且無法復原。')) {
      discardingRef.current = true;
      discardDraft();
      navigate('/', { replace: true });
    }
  };

  const swapTargetLog = swapExIdx !== null ? draft.exercises[swapExIdx] : null;
  const swapTargetMeta = swapTargetLog ? findExercise(swapTargetLog.exerciseId) : undefined;
  const swapExcludeIds =
    swapExIdx !== null
      ? new Set(draft.exercises.filter((_, i) => i !== swapExIdx).map((e) => e.exerciseId))
      : undefined;
  const swapCandidates = swapTargetMeta
    ? findSubstitutes(swapTargetMeta, store, 3, swapExcludeIds)
    : [];

  return (
    <article className="workout">
      <header className="topbar">
        <button type="button" className="back" aria-label="返回今天" onClick={() => navigate('/')}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </button>
        <div className="workout-head-text">
          <h1>{draft.dayName}</h1>
          <p>
            已完成 <b className="num-inline">{doneSets}</b> / {totalSets} 組・有記有賺，沒記也沒關係
          </p>
        </div>
        <button
          type="button"
          className="btn-more-dots"
          aria-label="更多選項"
          onClick={() => setMenuOpen(true)}
        >
          ⋯
        </button>
      </header>

      <nav className="jump-strip" aria-label="跳轉動作">
        {draft.exercises.map((ex, i) => {
          const exDone = ex.sets.filter((s) => s.completed).length;
          const isComplete = !ex.skipped && ex.sets.length > 0 && exDone === ex.sets.length;
          const isActive = i === activeIndex;
          return (
            <button
              key={ex.id}
              type="button"
              className={`jump-pill${isActive ? ' is-active' : ''}${isComplete ? ' is-complete' : ''}${ex.skipped ? ' is-skipped' : ''}`}
              aria-current={isActive ? 'step' : undefined}
              onClick={() => setActiveIndex(i)}
            >
              {String(i + 1).padStart(2, '0')}
              {isComplete ? ' ✓' : ''}
            </button>
          );
        })}
      </nav>

      <div className="workout-list">
        {draft.exercises.map((ex, exIdx) => {
          const nextEx = exIdx < draft.exercises.length - 1 ? draft.exercises[exIdx + 1] : null;
          return (
            <WorkoutExerciseCard
              key={ex.id}
              index={exIdx}
              exerciseLog={ex}
              isActive={exIdx === activeIndex}
              nextExercise={nextEx}
              storeState={store}
              editingRest={editingRestExId === ex.id}
              onFocus={() => setActiveIndex(exIdx)}
              onNext={() => setActiveIndex(exIdx + 1)}
              onToggleEditRest={() => setEditingRestExId(editingRestExId === ex.id ? null : ex.id)}
              onChangeRest={(sec) => handleChangeRestSec(exIdx, sec)}
              onToggleSkip={() => handleToggleSkip(exIdx)}
              onOpenSwap={() => setSwapExIdx(exIdx)}
              onOpenQuick3D={(meta) => setQuick3DEx(meta)}
              onRestoreOriginal={() => handleRestoreOriginal(exIdx)}
              onApplyLast={(lastSets) => handleApplyLast(exIdx, lastSets)}
              onUpdateSet={(setIdx, patch, manualWeight) => handleUpdateSet(exIdx, setIdx, patch, manualWeight)}
              onToggleComplete={(setIdx) => handleToggleComplete(exIdx, setIdx)}
              onAddSet={() => handleAddSet(exIdx)}
              onRemoveSet={() => handleRemoveSet(exIdx)}
              onOverrideWeight={(w) => handleOverrideWeight(exIdx, ex.exerciseId, w)}
              onClearOverride={() => clearOverride(ex.exerciseId)}
            />
          );
        })}
      </div>

      <footer className="workout-footer">
        <button
          type="button"
          className={`btn btn-block ${allSetsDone ? 'btn-finish-ready' : 'btn-finish-muted'}`}
          onClick={handleFinish}
        >
          {allSetsDone ? `完成訓練（${doneSets}/${totalSets} 組）` : `結束並儲存（${doneSets}/${totalSets} 組）`}
        </button>
        <p className="muted workout-footer-hint">記錄歸 Muse，本頁輔助・未填值也可直接完成存檔。</p>
      </footer>

      {skipUndo && (
        <div className={`undo-toast${restEndsAt !== null ? ' above-rest' : ''}`} role="status">
          <span>已跳過「{skipUndo.name}」</span>
          <button type="button" onClick={handleUndoSkip}>
            復原
          </button>
        </div>
      )}

      {restEndsAt !== null && (
        <section
          className={`rest-dock ${restDone ? 'is-done' : ''}${restRemainingSec !== null && restRemainingSec > 0 && restRemainingSec <= 5 ? ' is-final5' : ''}`}
          aria-live="polite"
          data-rest-ends-at={restEndsAt}
          data-rest-remaining={Math.max(0, Math.ceil(restRemainingSec ?? 0))}
        >
          <div className="rest-dock-inner">
            <div className="rest-dock-info">
              <p className="rest-dock-label">
                {restDone ? '休息時間到！' : '休息倒數'}
                {draft.restLabel ? ` · ${draft.restLabel}` : ''}
              </p>
              <p className="rest-dock-time">{restDone ? '0:00' : formatClock(restRemainingSec ?? 0)}</p>
            </div>
            <div className="rest-dock-actions">
              <button
                type="button"
                className="rest-dock-btn"
                onClick={() => {
                  const base = Math.max(Date.now(), restEndsAt);
                  setDraftRest(base + 30_000, draft.restLabel);
                }}
              >
                +30 秒
              </button>
              <button
                type="button"
                className={`rest-dock-btn${restDone ? ' is-done-btn' : ''}`}
                onClick={() => setDraftRest(null)}
              >
                {restDone ? '完成' : '跳過'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 3D 速查 Bottom Sheet（倒數續跑不中斷） */}
      {quick3DEx && (
        <Suspense
          fallback={
            <div className="sheet-backdrop" role="dialog" aria-modal="true">
              <div className="sheet-panel ex3d-sheet-panel">
                <div className="sheet-handle" aria-hidden="true" />
                <p className="muted" style={{ textAlign: 'center', padding: 24 }}>
                  載入 3D 速查…
                </p>
              </div>
            </div>
          }
        >
          <Workout3DSheet exercise={quick3DEx} onClose={() => setQuick3DEx(null)} />
        </Suspense>
      )}

      {swapExIdx !== null && swapTargetLog && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="選擇替代動作"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSwapExIdx(null);
          }}
        >
          <div className="sheet-panel">
            <div className="sheet-handle" aria-hidden="true" />
            <div className="sheet-head">
              <div>
                <h2>換替代動作</h2>
                <p className="muted" style={{ fontSize: 12 }}>
                  取代「{exerciseDisplayName(swapTargetLog.exerciseId, swapTargetLog.name)}」・紀錄獨立不混記
                </p>
              </div>
              <button type="button" className="sheet-close" onClick={() => setSwapExIdx(null)}>
                關閉
              </button>
            </div>

            {swapCandidates.length === 0 ? (
              <p className="muted">目前沒有合適的替代動作。</p>
            ) : (
              <div className="sub-list">
                {swapCandidates.map(({ exercise: cand, lastWeight }) => (
                  <button
                    key={cand.id}
                    type="button"
                    className="sub-item"
                    onClick={() => handleReplaceExercise(swapExIdx, cand)}
                  >
                    <div className="sub-item-body">
                      <strong>{cand.name}</strong>
                      <p className="sub-item-meta">
                        {head(cand.equipment)}
                        {lastWeight !== null ? ` · 上次 ${lastWeight} kg` : ' · 尚無重量紀錄'}
                      </p>
                      <div className="sub-item-tags">
                        {cand.tags.slice(0, 3).map((t) => (
                          <span
                            key={t}
                            className={`tag-inline-${t === '前腳掌注意' ? 'warn' : t === '腳踝友善' ? 'safe' : 'neutral'}`}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                    <span className="sub-item-cta">替換</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {menuOpen && (
        <div
          className="sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="訓練選項"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false);
          }}
        >
          <div className="sheet-panel">
            <div className="sheet-handle" aria-hidden="true" />
            <div className="sheet-head">
              <h2>訓練選項</h2>
              <button type="button" className="sheet-close" onClick={() => setMenuOpen(false)}>
                關閉
              </button>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              <button type="button" className="btn btn-ghost btn-block" onClick={() => setMenuOpen(false)}>
                繼續訓練
              </button>
              <button type="button" className="sheet-danger-btn" onClick={handleDiscard}>
                放棄這場訓練草稿
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

interface WorkoutExerciseCardProps {
  index: number;
  exerciseLog: SessionExercise;
  isActive: boolean;
  nextExercise: SessionExercise | null;
  storeState: ReturnType<typeof useWorkoutStore>;
  editingRest: boolean;
  onFocus: () => void;
  onNext: () => void;
  onToggleEditRest: () => void;
  onChangeRest: (sec: number) => void;
  onToggleSkip: () => void;
  onOpenSwap: () => void;
  onOpenQuick3D: (meta: Exercise) => void;
  onRestoreOriginal: () => void;
  onApplyLast: (lastSets: WorkoutSet[]) => void;
  onUpdateSet: (setIdx: number, patch: Partial<WorkoutSet>, manualWeight?: boolean) => void;
  onToggleComplete: (setIdx: number) => void;
  onAddSet: () => void;
  onRemoveSet: () => void;
  onOverrideWeight: (weight: number) => void;
  onClearOverride: () => void;
}

function WorkoutExerciseCard({
  index,
  exerciseLog,
  isActive,
  nextExercise,
  storeState,
  editingRest,
  onFocus,
  onNext,
  onToggleEditRest,
  onChangeRest,
  onToggleSkip,
  onOpenSwap,
  onOpenQuick3D,
  onRestoreOriginal,
  onApplyLast,
  onUpdateSet,
  onToggleComplete,
  onAddSet,
  onRemoveSet,
  onOverrideWeight,
  onClearOverride,
}: WorkoutExerciseCardProps) {
  const meta = findExercise(exerciseLog.exerciseId);
  const last = useMemo(
    () => getLastPerformance(exerciseLog.exerciseId, storeState),
    [exerciseLog.exerciseId, storeState],
  );
  const prevPR = useMemo(
    () => getExercisePR(exerciseLog.exerciseId, storeState),
    [exerciseLog.exerciseId, storeState],
  );
  const sug = useMemo(
    () =>
      suggestion(exerciseLog.exerciseId, {
        targetRepsMax: exerciseLog.targetRepsMax,
        exercise: meta,
        state: storeState,
      }),
    [exerciseLog.exerciseId, exerciseLog.targetRepsMax, meta, storeState],
  );
  const [overrideInput, setOverrideInput] = useState('');
  const [selectedSetIdx, setSelectedSetIdx] = useState<number | null>(null);

  const { trackingType } = exerciseLog;
  const doneCount = exerciseLog.sets.filter((s) => s.completed).length;
  const isComplete = !exerciseLog.skipped && exerciseLog.sets.length > 0 && doneCount === exerciseLog.sets.length;
  const displayName = exerciseDisplayName(exerciseLog.exerciseId, exerciseLog.name);
  const cleanedNote = cleanNoteText(exerciseLog.note);

  // 當前要記錄的組：使用者點選的組，或第一組未完成的組
  const firstPendingIdx = exerciseLog.sets.findIndex((s) => !s.completed);
  const focusedSetIdx =
    selectedSetIdx !== null && selectedSetIdx < exerciseLog.sets.length
      ? selectedSetIdx
      : firstPendingIdx >= 0
        ? firstPendingIdx
        : Math.max(0, exerciseLog.sets.length - 1);
  const focusedSet = exerciseLog.sets[focusedSetIdx];

  if (!isActive) {
    return (
      <section
        className={`card workout-ex ${exerciseLog.skipped ? 'is-skipped' : ''} ${isComplete ? 'is-complete' : ''}`}
        style={{ padding: 0 }}
        data-exercise-id={exerciseLog.exerciseId}
        data-tracking-type={trackingType}
        data-collapsed="true"
      >
        <button type="button" className="workout-ex-collapsed" onClick={onFocus}>
          <span className="workout-ex-collapsed-num">{isComplete ? '✓' : index + 1}</span>
          <span className="workout-ex-collapsed-body">
            <strong>{displayName}</strong>
            <span>
              {exerciseLog.skipped ? '已跳過' : isComplete ? '已完成' : TRACKING_LABEL[trackingType]}
              {exerciseLog.replacedFromName ? ` · 替代自 ${exerciseLog.replacedFromName}` : ''}
            </span>
          </span>
          <span className="workout-ex-collapsed-status">
            {exerciseLog.skipped ? '跳過' : `${doneCount}/${exerciseLog.sets.length}`}
          </span>
        </button>
      </section>
    );
  }

  return (
    <section
      className={`card workout-ex is-active ${exerciseLog.skipped ? 'is-skipped' : ''} ${isComplete ? 'is-complete' : ''}`}
      data-exercise-id={exerciseLog.exerciseId}
      data-tracking-type={trackingType}
      data-collapsed="false"
    >
      <div className="workout-ex-head">
        {meta ? (
          <button
            type="button"
            className="workout-3d-thumb"
            aria-label={`開啟 ${displayName} 3D 速查`}
            onClick={() => onOpenQuick3D(meta)}
          >
            <img src={`./3d-thumbs/${meta.id}.webp`} alt="" width={52} height={52} />
            <span className="workout-3d-thumb-badge" aria-hidden="true">3D</span>
          </button>
        ) : (
          <span className="workout-ex-num">{index + 1}</span>
        )}
        <div className="workout-ex-title">
          <div className="workout-ex-meta">
            <span className="tag-pill">{TRACKING_LABEL[trackingType]}</span>
            <button type="button" className="rest-pill" onClick={onToggleEditRest}>
              休 {exerciseLog.restSec} 秒
            </button>
            <button type="button" className="btn-swap" onClick={onOpenSwap}>
              ⇄ 換動作
            </button>
          </div>
          <h2>
            <Link to={`/exercise/${exerciseLog.exerciseId}`}>{displayName}</Link>
          </h2>
          {cleanedNote && <p className="muted workout-ex-note">{cleanedNote}</p>}
          {exerciseLog.replacedFromName && (
            <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="muted" style={{ fontSize: 12 }}>
                已替換原動作：{exerciseLog.replacedFromName}
              </span>
              <button type="button" className="btn-swap-undo" onClick={onRestoreOriginal}>
                復原
              </button>
            </div>
          )}
        </div>
        <button type="button" className="btn-chip is-muted" onClick={onToggleSkip}>
          {exerciseLog.skipped ? '恢復' : '跳過'}
        </button>
      </div>

      {editingRest && (
        <div className="rest-edit-row">
          <span className="muted">休息秒數：</span>
          {[45, 60, 90, 120].map((sec) => (
            <button
              key={sec}
              type="button"
              className={`btn-chip ${exerciseLog.restSec === sec ? 'is-active' : 'is-muted'}`}
              onClick={() => onChangeRest(sec)}
            >
              {sec}s
            </button>
          ))}
          <input
            type="number"
            inputMode="numeric"
            className="set-input rest-custom-input"
            aria-label="自訂休息秒數"
            value={exerciseLog.restSec}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (Number.isFinite(v) && v >= 10) onChangeRest(v);
            }}
          />
        </div>
      )}

      {!exerciseLog.skipped && meta?.tags.includes('前腳掌注意') && (
        <div className="safety-banner is-compact" role="alert">
          <strong>⚠️ 前腳掌注意：</strong>
          <span>平地小幅、無痛範圍，痛&gt;3/10就停</span>
        </div>
      )}

      {!exerciseLog.skipped && (
        <>
          <div className="last-weight-bar">
            <div className="last-weight-info">
              {last ? (
                <>
                  <strong>上次 {formatShortDate(last.completedAt)}</strong>
                  <span> · {last.sets.map((s) => formatSetSummary(s, last.trackingType)).join(' · ')}</span>
                </>
              ) : (
                <span>可留空直接打勾・有記有賺</span>
              )}
            </div>
            {last && (
              <button
                type="button"
                className="btn-apply-last"
                onClick={() => onApplyLast(last.sets)}
              >
                套用上次
              </button>
            )}
          </div>

          {sug && (
            <div className={`sug-box is-${sug.action}`} data-suggestion-action={sug.action}>
              <div className="sug-head">
                <strong>
                  {sug.action === 'increase' ? '建議加重' : sug.action === 'override' ? '手動覆寫' : '維持重量'}：
                  {sug.suggestedWeight} kg
                </strong>
                {sug.isOverride && (
                  <button type="button" className="btn-link" onClick={onClearOverride}>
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
                  placeholder={`${sug.suggestedWeight}`}
                  className="set-input sug-input"
                  aria-label="覆寫建議重量"
                  value={overrideInput}
                  onChange={(e) => setOverrideInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-chip"
                  onClick={() => {
                    const val = parseOptionalNumber(overrideInput);
                    if (val !== undefined) {
                      onOverrideWeight(val);
                      setOverrideInput('');
                    }
                  }}
                >
                  覆寫 kg
                </button>
              </div>
            </div>
          )}

          {/* 步進優先輸入區（當前組）：56px 大按鈕＋長按加速＋40px 數字＋整寬 ≥64px 完成鈕 */}
          {focusedSet && (
            <div className="focus-set-box" data-focused-set-index={focusedSetIdx}>
              <div className="focus-set-head">
                <span className="focus-set-title">
                  第 <strong>{focusedSetIdx + 1}</strong> 組
                  {isSetPR(focusedSet, trackingType, prevPR) && (
                    <span className="pr-badge" aria-label="個人最佳 PR">PR</span>
                  )}
                </span>
                <span className="muted" style={{ fontSize: 12 }}>點數字可改鍵盤輸入</span>
              </div>

              <div className="stepper-grid">
                {trackingType === 'weight_reps' && (
                  <>
                    <StepperField
                      label="重量"
                      unit="kg"
                      step={2.5}
                      decimal
                      value={focusedSet.weight}
                      placeholder={last?.sets[focusedSetIdx]?.weight !== undefined ? String(last.sets[focusedSetIdx].weight) : '—'}
                      onChange={(w) => onUpdateSet(focusedSetIdx, { weight: w }, true)}
                    />
                    <StepperField
                      label="次數"
                      unit="下"
                      step={1}
                      value={focusedSet.reps}
                      placeholder={last?.sets[focusedSetIdx]?.reps !== undefined ? String(last.sets[focusedSetIdx].reps) : '—'}
                      onChange={(r) => onUpdateSet(focusedSetIdx, { reps: r })}
                    />
                  </>
                )}

                {trackingType === 'reps' && (
                  <StepperField
                    label="次數"
                    unit="下"
                    step={1}
                    value={focusedSet.reps}
                    placeholder={last?.sets[focusedSetIdx]?.reps !== undefined ? String(last.sets[focusedSetIdx].reps) : '—'}
                    onChange={(r) => onUpdateSet(focusedSetIdx, { reps: r })}
                  />
                )}

                {trackingType === 'time' && (
                  <StepperField
                    label="秒數"
                    unit="秒"
                    step={5}
                    value={focusedSet.seconds}
                    placeholder="45"
                    onChange={(sec) => onUpdateSet(focusedSetIdx, { seconds: sec })}
                  />
                )}

                {trackingType === 'per_side' && (
                  <>
                    <StepperField
                      label="重量（選）"
                      unit="kg"
                      step={2.5}
                      decimal
                      value={focusedSet.weight}
                      placeholder="徒手"
                      onChange={(w) => onUpdateSet(focusedSetIdx, { weight: w }, true)}
                    />
                    <StepperField
                      label="左邊次數"
                      unit="下"
                      step={1}
                      value={focusedSet.leftReps}
                      onChange={(r) => onUpdateSet(focusedSetIdx, { leftReps: r })}
                    />
                    <StepperField
                      label="右邊次數"
                      unit="下"
                      step={1}
                      value={focusedSet.rightReps}
                      onChange={(r) => onUpdateSet(focusedSetIdx, { rightReps: r })}
                    />
                  </>
                )}
              </div>

              <button
                type="button"
                className={`focus-complete-btn${focusedSet.completed ? ' is-checked' : ''}`}
                aria-pressed={focusedSet.completed}
                onClick={() => {
                  const willComplete = !focusedSet.completed;
                  onToggleComplete(focusedSetIdx);
                  if (willComplete) {
                    setSelectedSetIdx(null);
                  }
                }}
              >
                {focusedSet.completed
                  ? `已完成第 ${focusedSetIdx + 1} 組（點一下取消）`
                  : `✓ 完成第 ${focusedSetIdx + 1} 組`}
              </button>
            </div>
          )}

          {/* 組列表（點擊可快速切換焦點組或直接勾選） */}
          <div className="set-chips-list" aria-label="各組狀態">
            {exerciseLog.sets.map((s, si) => {
              const pr = isSetPR(s, trackingType, prevPR);
              const isFocus = si === focusedSetIdx;
              return (
                <div
                  key={s.id}
                  className={`set-chip-row${s.completed ? ' is-done' : ''}${isFocus ? ' is-focus' : ''}`}
                >
                  <button
                    type="button"
                    className="set-chip-select"
                    onClick={() => setSelectedSetIdx(si)}
                  >
                    <span className="set-chip-idx">第 {si + 1} 組</span>
                    <span className="set-chip-val">{formatSetSummary(s, trackingType)}</span>
                    {pr && <span className="pr-badge">PR</span>}
                  </button>
                  <button
                    type="button"
                    className={`set-check ${s.completed ? 'is-checked' : ''}`}
                    aria-label={s.completed ? `取消完成第 ${si + 1} 組` : `完成第 ${si + 1} 組`}
                    aria-pressed={s.completed}
                    onClick={() => onToggleComplete(si)}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>

          <div className="set-actions-row">
            <button type="button" className="btn-neutral-sm" onClick={onAddSet}>
              + 新增一組
            </button>
            <button
              type="button"
              className="btn-neutral-sm"
              disabled={exerciseLog.sets.length <= 1}
              onClick={onRemoveSet}
            >
              − 減少一組
            </button>
          </div>
        </>
      )}

      {nextExercise && (
        <button type="button" className="next-preview-btn" onClick={onNext}>
          <span>
            下一動作：<strong>{exerciseDisplayName(nextExercise.exerciseId, nextExercise.name)}</strong>
          </span>
          <span>→</span>
        </button>
      )}
    </section>
  );
}

function WorkoutSummary({ session }: { session: WorkoutSession }) {
  const store = useWorkoutStore();
  const [copied, setCopied] = useState(false);

  const completedExercises = session.exercises.filter((e) => !e.skipped && e.sets.some((s) => s.completed));
  const totalCompletedSets = completedExercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0,
  );
  const mins = Math.max(
    1,
    Math.round((new Date(session.completedAt).getTime() - new Date(session.startedAt).getTime()) / 60000),
  );
  const totalVolume = calcSessionVolume(session);

  const prevSameDay = store.sessions.find((s) => s.id !== session.id && s.dayId === session.dayId);
  const prevVolume = prevSameDay ? calcSessionVolume(prevSameDay) : null;
  const volDelta = prevVolume !== null ? totalVolume - prevVolume : null;

  // PR 彙總
  const prList = useMemo(() => {
    const items: { name: string; detail: string }[] = [];
    for (const ex of completedExercises) {
      const prev = getExercisePR(ex.exerciseId, store, session.id);
      if (!prev) continue;
      const hitSet = ex.sets.find((s) => isSetPR(s, ex.trackingType, prev));
      if (hitSet) {
        items.push({
          name: exerciseDisplayName(ex.exerciseId, ex.name),
          detail: formatSetSummary(hitSet, ex.trackingType),
        });
      }
    }
    return items;
  }, [completedExercises, store, session.id]);

  const suggestions = completedExercises
    .map((ex) => {
      const meta = findExercise(ex.exerciseId);
      const sug = suggestion(ex.exerciseId, { targetRepsMax: ex.targetRepsMax, exercise: meta, state: store });
      return sug ? { ex, name: exerciseDisplayName(ex.exerciseId, ex.name), sug } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const increaseList = suggestions.filter((x) => x.sug.action === 'increase');

  const curIdx = schedule.findIndex((d) => d.id === session.dayId);
  const nextDay = schedule[(curIdx + 1) % schedule.length];

  const handleCopySummary = async () => {
    const lines = [
      `【Platework 完訓摘要】${session.dayName}`,
      `日期：${formatShortDate(session.completedAt)}｜時長：約 ${mins} 分｜完成：${totalCompletedSets} 組｜總容量：${totalVolume.toLocaleString()} kg`,
    ];
    if (prList.length > 0) {
      lines.push(`PR 紀錄：${prList.map((p) => `${p.name}（${p.detail}）`).join('、')}`);
    }
    if (increaseList.length > 0) {
      lines.push(
        `下次建議加重：${increaseList.map((i) => `${i.name} → ${i.sug.suggestedWeight} kg`).join('、')}`,
      );
    }
    if (completedExercises.length > 0) {
      lines.push('明細：');
      for (const ex of completedExercises) {
        const done = ex.sets.filter((s) => s.completed);
        lines.push(`- ${exerciseDisplayName(ex.exerciseId, ex.name)}：${done.map((s) => formatSetSummary(s, ex.trackingType)).join(' / ')}`);
      }
    }
    const text = lines.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt('複製以下摘要回報 Muse：', text);
    }
  };

  return (
    <section className="workout-summary">
      <div className="summary-hero">
        <p className="eyebrow">SESSION COMPLETE · 訓練完成</p>
        <h1 className="page-title">{session.dayName}</h1>
      </div>

      <dl className="summary-grid-2x2">
        <div className="summary-stat-card is-volume">
          <dt>總容量</dt>
          <dd>
            {totalVolume.toLocaleString()}
            <small>kg</small>
          </dd>
          <p className={`summary-delta${volDelta !== null && volDelta > 0 ? ' is-up' : volDelta !== null && volDelta < 0 ? ' is-down' : ''}`}>
            {volDelta === null
              ? '本次已存檔'
              : volDelta > 0
                ? `較上次 +${volDelta.toLocaleString()} kg`
                : volDelta < 0
                  ? `較上次 ${volDelta.toLocaleString()} kg`
                  : '與上次持平'}
          </p>
        </div>

        <div className="summary-stat-card">
          <dt>完成組數</dt>
          <dd>
            {totalCompletedSets}
            <small>組</small>
          </dd>
          <p className="summary-delta">{completedExercises.length} 個動作</p>
        </div>

        <div className="summary-stat-card">
          <dt>訓練時長</dt>
          <dd>
            {mins}
            <small>分</small>
          </dd>
        </div>

        <div className="summary-stat-card is-progress">
          <dt>PR / 加重</dt>
          <dd>
            {prList.length > 0 ? prList.length : increaseList.length}
            <small>{prList.length > 0 ? 'PR' : '項'}</small>
          </dd>
          <p className="summary-delta">{prList.length > 0 ? '突破個人最佳' : increaseList.length > 0 ? '達標可進階' : '穩紮穩打'}</p>
        </div>
      </dl>

      {prList.length > 0 && (
        <div className="summary-card-section">
          <h2>PR 個人最佳彙總</h2>
          <ul className="summary-rec-list">
            {prList.map((p) => (
              <li key={p.name} className="summary-rec-item">
                <span>
                  <strong>{p.name}</strong>
                  <span className="muted" style={{ display: 'block', fontSize: 12 }}>
                    {p.detail}
                  </span>
                </span>
                <span className="pr-badge">PR</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="summary-card-section">
        <h2>進步亮點與加重建議</h2>
        {increaseList.length > 0 ? (
          <ul className="summary-rec-list">
            {increaseList.map(({ ex, name, sug }) => (
              <li key={ex.id} className="summary-rec-item">
                <span>
                  <strong>{name}</strong>
                  <span className="muted" style={{ display: 'block', fontSize: 12 }}>
                    下次建議 {sug.suggestedWeight} kg（+{sug.increment} kg）
                  </span>
                </span>
                <span className="summary-rec-badge">建議加重</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ fontSize: 13 }}>
            本次已完成。下次維持目前重量並拚到目標次數上限即可解鎖加重建議。
          </p>
        )}
      </div>

      {nextDay && (
        <div className="summary-card-section">
          <h2>下次課表預告</h2>
          <p style={{ fontSize: 15, fontWeight: 700 }}>{nextDay.badge}</p>
          <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>
            {nextDay.title} · {nextDay.items.length} 動作 · {nextDay.duration}
          </p>
        </div>
      )}

      <button
        type="button"
        className={`btn btn-block ${copied ? 'btn-finish-ready' : 'btn-primary'}`}
        style={{ marginBottom: 12 }}
        onClick={handleCopySummary}
      >
        {copied ? '✓ 已複製摘要，可貼到 Muse 回報' : '複製摘要回報 Muse'}
      </button>

      <ul className="summary-list">
        {completedExercises.map((ex) => {
          const doneSets = ex.sets.filter((s) => s.completed);
          return (
            <li key={ex.id} className="card">
              <strong>{exerciseDisplayName(ex.exerciseId, ex.name)}</strong>
              <p className="muted">{doneSets.map((s) => formatSetSummary(s, ex.trackingType)).join(' · ')}</p>
            </li>
          );
        })}
      </ul>

      <div className="summary-actions">
        <Link to="/records" className="btn btn-ghost btn-block">
          查看紀錄
        </Link>
        <Link to="/" className="btn btn-primary btn-block">
          回今天
        </Link>
      </div>
    </section>
  );
}
