import { useSearchParams } from 'react-router-dom';
import ExerciseRow from '../../components/ExerciseRow';
import type { CategoryId, ExerciseTag } from '../../data/types';
import { categories, exercises } from '../../lib/content';
import { head } from '../../lib/format';

const TAG_FILTERS: readonly ExerciseTag[] = ['腳踝友善', '增肌', '半馬', '慢壘', '前腳掌注意'];

/** 縮短分類文字讓 375px 換行零橫捲、一屏完整可見 */
const SHORT_CAT_LABELS: Record<CategoryId, string> = {
  'upper-push': '上肢推',
  'upper-pull': '上肢拉',
  lower: '下肢',
  'core-rotation': '核心旋轉',
  'run-ankle': '跑步腳踝',
};

export default function LibraryPage() {
  // 搜尋字串、分類和標籤放在網址裡，看完動作按返回還在
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const filter = params.get('c') ?? '';
  const tag = params.get('t') ?? '';
  const update = (q: string, c: string, t: string) =>
    setParams({ ...(q && { q }), ...(c && { c }), ...(t && { t }) }, { replace: true });

  const needle = query.trim().toLowerCase();
  const matches = exercises.filter((e) => {
    const matchText =
      !needle ||
      [e.name, e.en, e.equipment, e.categoryLabel, ...e.tags].some((text) =>
        text.toLowerCase().includes(needle),
      );
    const matchTag = !tag || e.tags.includes(tag as ExerciseTag);
    return matchText && matchTag;
  });
  const shown = categories.filter((c) => !filter || c.id === filter);
  const nothing = shown.every((c) => !matches.some((e) => e.category === c.id));

  const countByCat = (catId: CategoryId) => exercises.filter((e) => e.category === catId).length;

  return (
    <>
      <header className="app-head">
        <p className="eyebrow">{exercises.length} 個動作・{categories.length} 個分類</p>
        <h1 className="page-title">動作庫</h1>
      </header>

      <input
        type="search"
        className="search"
        placeholder="搜尋動作、器材或標籤"
        aria-label="搜尋動作、器材或標籤"
        value={query}
        onChange={(e) => update(e.target.value, filter, tag)}
      />

      <div className="chips lib-cat-chips" role="group" aria-label="分類">
        <button type="button" aria-pressed={filter === ''} onClick={() => update(query, '', tag)}>
          全部 {exercises.length}
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={filter === c.id}
            onClick={() => update(query, c.id, tag)}
          >
            {SHORT_CAT_LABELS[c.id]} {countByCat(c.id)}
          </button>
        ))}
      </div>

      <div className="chips lib-tag-chips" role="group" aria-label="目標與安全標籤">
        {TAG_FILTERS.map((t) => (
          <button
            key={t}
            type="button"
            className={t === '前腳掌注意' ? 'chip-warn' : t === '腳踝友善' ? 'chip-safe' : undefined}
            aria-pressed={tag === t}
            onClick={() => update(query, filter, tag === t ? '' : t)}
          >
            {t}
          </button>
        ))}
      </div>

      {shown.map((category) => {
        const items = matches.filter((e) => e.category === category.id);
        if (items.length === 0) return null;
        return (
          <section key={category.id} className="lib-group">
            <h2 className="label lib-group-head">
              {SHORT_CAT_LABELS[category.id]}
              <span>{items.length}</span>
            </h2>
            <ul className="list">
              {items.map((e) => (
                <li key={e.id}>
                  <ExerciseRow
                    id={e.id}
                    eyebrow={head(e.equipment)}
                    title={e.name}
                    detail={
                      <span className="lib-row-detail">
                        <span className="en">{e.en}</span>
                        {e.tags.includes('前腳掌注意') && <span className="tag-inline-warn">前腳掌注意</span>}
                        {e.tags.includes('腳踝友善') && <span className="tag-inline-safe">腳踝友善</span>}
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {nothing && (
        <div className="empty">
          <p className="muted">找不到符合條件的動作</p>
          <button type="button" className="btn" onClick={() => update('', '', '')}>
            清除篩選
          </button>
        </div>
      )}
    </>
  );
}
