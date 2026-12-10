// 開發用：把一個 2D 示範攤成「每個角度 × 每個時間點」的格子圖，一張截圖就能檢查整支動作。
// 只在 npm run dev 時有這個頁面：#/rig-sheet/<id>，可加 ?frames=10 改格數。
import { useParams, useSearchParams } from 'react-router-dom';
import { rigs } from '../../components/MotionPlayer/rig';
import RigStage from '../../components/MotionPlayer/rig/RigStage';

export default function RigSheetPage() {
  const { id = '' } = useParams();
  const [search] = useSearchParams();
  const rig = rigs[id];
  if (!rig) return <p style={{ padding: 16 }}>沒有這個 2D 示範：{id}（已登記：{Object.keys(rigs).join('、')}）</p>;

  const count = Math.max(2, Number(search.get('frames')) || 8);
  const times = Array.from({ length: count }, (_, i) => Math.round((rig.durationMs * i) / count));

  return (
    // 蓋住整個畫面，不受手機版頁面寬度限制
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, overflow: 'auto', padding: 12, background: 'var(--bg)' }}>
      <h1 style={{ fontSize: 18, marginBottom: 8 }}>{id}</h1>
      {rig.views.map((view) => (
        <section key={view.id} style={{ marginBottom: 16 }}>
          <h2 style={{ fontSize: 14, color: 'var(--muted)' }}>
            {view.id}（yaw {view.yaw}°、pitch {view.pitch}°）
          </h2>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {times.map((t) => (
              <figure key={t} style={{ margin: 0, width: 170 }}>
                <div style={{ position: 'relative', aspectRatio: '9 / 16', borderRadius: 10, overflow: 'hidden' }}>
                  <RigStage rig={rig} view={view.id} t={t} title={`${id} ${t}ms`} />
                </div>
                <figcaption style={{ fontSize: 12, textAlign: 'center' }}>{t} ms</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
