import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { exerciseDisplayName, exercises } from '../../lib/content';
import {
  deleteSession,
  exportJSON,
  getExerciseTrend,
  getWeeklyProgress,
  importJSON,
  useWorkoutStore,
  type WorkoutSession,
} from '../../lib/workoutStore';

function formatSessionDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

function sessionVolume(session: WorkoutSession): number {
  let vol = 0;
  for (const ex of session.exercises) {
    if (ex.skipped) continue;
    for (const s of ex.sets) {
      if (!s.completed) continue;
      if (ex.trackingType === 'weight_reps' && s.weight && s.reps) {
        vol += s.weight * s.reps;
      } else if (ex.trackingType === 'per_side' && s.weight) {
        const reps = (s.leftReps ?? 0) + (s.rightReps ?? 0);
        vol += s.weight * reps;
      }
    }
  }
  return Math.round(vol);
}

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function TrendSparkline({ values }: { values: number[] }) {
  if (values.length === 0) return null;
  const w = 108;
  const h = 32;
  const pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const pts = values.map((v, i) => {
    const x = values.length === 1 ? w / 2 : pad + (i / (values.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="trend-spark" aria-hidden="true">
      {values.length > 1 && (
        <polyline
          fill="none"
          stroke="var(--good)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pts.join(' ')}
        />
      )}
      {values.map((v, i) => {
        const x = values.length === 1 ? w / 2 : pad + (i / (values.length - 1)) * (w - pad * 2);
        const y = h - pad - ((v - min) / span) * (h - pad * 2);
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i === values.length - 1 ? 3.5 : 2}
            fill={i === values.length - 1 ? 'var(--accent)' : 'var(--good)'}
          />
        );
      })}
    </svg>
  );
}

export default function RecordsPage() {
  const store = useWorkoutStore();
  const location = useLocation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMessage, setBackupMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [licenseTab, setLicenseTab] = useState<'none' | 'mit' | 'gym3d'>('none');
  const [licenseText, setLicenseText] = useState<string>('');

  const now = new Date();
  const weekly = getWeeklyProgress(store, now);

  useEffect(() => {
    if (location.hash === '#licenses') {
      document.getElementById('licenses')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash]);

  const loadLicense = async (kind: 'mit' | 'gym3d') => {
    if (licenseTab === kind) {
      setLicenseTab('none');
      return;
    }
    setLicenseTab(kind);
    setLicenseText('載入中…');
    try {
      const url = kind === 'mit' ? './3d/licenses/MIT-LICENSE.txt' : './3d/licenses/gym3d-LICENSE.txt';
      const res = await fetch(url);
      setLicenseText(res.ok ? await res.text() : '無法載入授權條文檔案');
    } catch {
      setLicenseText('無法載入授權條文檔案');
    }
  };

  const totalSessions = store.sessions.length;
  const totalCompletedSets = store.sessions.reduce(
    (sum, s) =>
      sum +
      s.exercises.reduce(
        (esum, e) => (e.skipped ? esum : esum + e.sets.filter((st) => st.completed).length),
        0,
      ),
    0,
  );
  const totalVolume = store.sessions.reduce((sum, s) => sum + sessionVolume(s), 0);

  // 月曆密度（當月，週一起算）
  const calendar = useMemo(() => {
    const year = now.getFullYear();
    const month = now.getMonth();
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const offset = (first.getDay() || 7) - 1; // 0..6
    const todayKey = toDateKey(now);
    const counts = new Map<string, number>();
    for (const s of store.sessions) {
      const d = new Date(s.completedAt);
      if (Number.isNaN(d.getTime())) continue;
      const k = toDateKey(d);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    const cells: { day: number | null; key: string; count: number; isToday: boolean }[] = [];
    for (let i = 0; i < offset; i++) cells.push({ day: null, key: `pad-${i}`, count: 0, isToday: false });
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({ day, key, count: counts.get(key) ?? 0, isToday: key === todayKey });
    }
    return { label: `${year} 年 ${month + 1} 月`, cells };
  }, [store.sessions, now.getFullYear(), now.getMonth(), now.getDate()]);

  // 每動作趨勢清單（只列有紀錄者）
  const trends = useMemo(() => {
    return exercises
      .map((ex) => {
        const pts = getExerciseTrend(ex.id, store);
        return pts.length > 0 ? { ex, pts, latest: pts[pts.length - 1] } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .slice(0, 12);
  }, [store]);

  const handleExport = () => {
    const json = exportJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateTag = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `platework-backup-${dateTag}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage({ kind: 'ok', text: `已匯出 ${store.sessions.length} 筆紀錄` });
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      if (!window.confirm('匯入會以檔案內容覆蓋目前的本機紀錄與草稿，確定繼續嗎？')) {
        return;
      }
      const next = importJSON(text, 'replace');
      setBackupMessage({ kind: 'ok', text: `已成功匯入 ${next.sessions.length} 筆紀錄` });
    } catch (err) {
      setBackupMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : '匯入失敗，請確認檔案格式',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = (s: WorkoutSession) => {
    if (window.confirm(`確定刪除 ${formatSessionDate(s.completedAt)}「${s.dayName}」這筆紀錄嗎？刪除後無法復原。`)) {
      deleteSession(s.id);
    }
  };

  return (
    <>
      <header className="app-head">
        <p className="eyebrow">輔助查看・主要記錄歸 Muse</p>
        <h1 className="page-title">紀錄</h1>
      </header>

      <dl className="records-summary">
        <div className="records-stat">
          <dt>本週次數</dt>
          <dd>
            {weekly.count}
            <small style={{ fontSize: 13, color: 'var(--muted)', marginLeft: 2 }}>/{weekly.targetMax}</small>
          </dd>
        </div>
        <div className="records-stat">
          <dt>總組數</dt>
          <dd>{totalCompletedSets}</dd>
        </div>
        <div className="records-stat">
          <dt>總容量 kg</dt>
          <dd>{totalVolume.toLocaleString()}</dd>
        </div>
      </dl>

      {/* 月曆密度 */}
      <section className="history-section" aria-labelledby="cal-title">
        <div className="plan-head">
          <h2 id="cal-title" className="label">
            訓練月曆・{calendar.label}
          </h2>
          <span className="label">練 / 休皆正常</span>
        </div>
        <div className="card cal-card">
          <div className="cal-weekhead" aria-hidden="true">
            {['一', '二', '三', '四', '五', '六', '日'].map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>
          <div className="cal-grid">
            {calendar.cells.map((c) =>
              c.day === null ? (
                <span key={c.key} className="cal-cell is-pad" aria-hidden="true" />
              ) : (
                <span
                  key={c.key}
                  className={`cal-cell${c.count > 0 ? ' is-trained' : ''}${c.isToday ? ' is-today' : ''}`}
                  aria-label={`${c.day} 日${c.count > 0 ? ` 已練 ${c.count} 次` : ' 休息'}`}
                >
                  {c.day}
                </span>
              ),
            )}
          </div>
        </div>
      </section>

      {/* 每動作趨勢小圖 */}
      {trends.length > 0 && (
        <section className="history-section" aria-labelledby="trends-title">
          <div className="plan-head">
            <h2 id="trends-title" className="label">
              動作趨勢
            </h2>
            <span className="label">點選看詳情</span>
          </div>
          <ul className="trend-list">
            {trends.map(({ ex, pts, latest }) => (
              <li key={ex.id}>
                <Link to={`/exercise/${ex.id}`} className="card trend-row">
                  <div className="trend-meta">
                    <strong>{ex.name}</strong>
                    <span className="muted">
                      {pts.length} 次紀錄 · 最新 {latest.value} {latest.unit}
                    </span>
                  </div>
                  <TrendSparkline values={pts.map((p) => p.value)} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="history-section" aria-labelledby="records-history-title">
        <div className="plan-head">
          <h2 id="records-history-title" className="label">
            完訓歷史
          </h2>
          <span className="label">{totalSessions} 筆</span>
        </div>

        {store.sessions.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '24px 16px' }}>
            <p className="muted">尚無本機紀錄。先去看看今天的課表吧。</p>
            <Link to="/" className="btn btn-primary" style={{ marginTop: 12 }}>
              回今天
            </Link>
          </div>
        ) : (
          <ul className="history-list">
            {store.sessions.map((s) => {
              const exCount = s.exercises.filter((e) => !e.skipped && e.sets.some((st) => st.completed)).length;
              const setCount = s.exercises.reduce(
                (sum, e) => (e.skipped ? sum : sum + e.sets.filter((st) => st.completed).length),
                0,
              );
              const vol = sessionVolume(s);
              return (
                <li key={s.id} className="card history-row">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <strong>{s.dayName}</strong>
                    <p className="muted">
                      {formatSessionDate(s.completedAt)}・{exCount} 動作 / {setCount} 組
                      {vol > 0 ? ` · ${vol.toLocaleString()} kg` : ''}
                    </p>
                    {s.exercises.length > 0 && (
                      <p className="muted history-ex-names">
                        {s.exercises
                          .filter((e) => !e.skipped && e.sets.some((st) => st.completed))
                          .slice(0, 4)
                          .map((e) => exerciseDisplayName(e.exerciseId, e.name))
                          .join('、')}
                        {s.exercises.filter((e) => !e.skipped && e.sets.some((st) => st.completed)).length > 4
                          ? '…'
                          : ''}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn-delete-safe"
                    onClick={() => handleDelete(s)}
                  >
                    刪除
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="history-section" aria-labelledby="backup-title">
        <div className="plan-head">
          <h2 id="backup-title" className="label">
            資料備份（JSON）
          </h2>
        </div>

        <div className="card backup-card">
          <p className="muted" style={{ fontSize: 13, marginBottom: 10 }}>
            紀錄儲存在本機瀏覽器作為輔助查看。建議定期匯出 JSON 備份，換裝置或清快取時可隨時還原。
          </p>
          <div className="backup-actions">
            <button type="button" className="btn btn-ghost" onClick={handleExport}>
              匯出 JSON
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => fileInputRef.current?.click()}>
              匯入 JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="選擇備份 JSON 檔案"
              onChange={(e) => handleImportFile(e.target.files?.[0])}
            />
          </div>
          {backupMessage && (
            <p className={`backup-msg is-${backupMessage.kind}`} role="status">
              {backupMessage.text}
            </p>
          )}
        </div>
      </section>

      <section id="licenses" className="history-section" aria-labelledby="license-title">
        <div className="plan-head">
          <h2 id="license-title" className="label">
            來源與授權
          </h2>
        </div>
        <div className="card license-card">
          <p className="license-item">
            <strong>3D 動作與播放器</strong>：開源 3D 動作資料庫（作者 Mustafa Cihat Aykaş，MIT License）。本應用程式未使用其商標名稱或 Logo。
          </p>
          <p className="license-item">
            <strong>健身房器材模型</strong>：gym3d（作者 devteamdrew，MIT License，隨附授權條文）。
          </p>
          <p className="license-note">
            限制說明：肌群標色為定性示意（非 EMG 實測），且人體模型無腳趾關節（提踵等腳掌細節僅作示意），非醫療建議。
          </p>
          <div className="backup-actions" style={{ marginTop: 10 }}>
            <button
              type="button"
              className={`btn-chip${licenseTab === 'mit' ? ' is-active' : ' is-muted'}`}
              onClick={() => loadLicense('mit')}
            >
              檢視 MIT 授權全文
            </button>
            <button
              type="button"
              className={`btn-chip${licenseTab === 'gym3d' ? ' is-active' : ' is-muted'}`}
              onClick={() => loadLicense('gym3d')}
            >
              檢視 gym3d 授權全文
            </button>
          </div>
          {licenseTab !== 'none' && (
            <pre className="license-pre">{licenseText}</pre>
          )}
        </div>
      </section>
    </>
  );
}
