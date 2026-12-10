import { Link, useSearchParams } from 'react-router-dom';
import ExerciseArt from '../../components/ExerciseArt';
import { categories, exercises } from '../../lib/content';
import { head } from '../../lib/format';

export default function LibraryPage() {
  // 搜尋字串和分類放在網址裡，看完動作按返回還在
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const filter = params.get('c') ?? '';
  const update = (q: string, c: string) =>
    setParams({ ...(q && { q }), ...(c && { c }) }, { replace: true });

  const needle = query.trim().toLowerCase();
  const matches = exercises.filter((e) =>
    [e.name, e.en, e.equipment, e.categoryLabel].some((text) => text.toLowerCase().includes(needle)),
  );
  const shown = categories.filter((c) => !filter || c.id === filter);
  const nothing = shown.every((c) => !matches.some((e) => e.category === c.id));

  return (
    <>
      <h1 className="page-title">動作庫</h1>

      <input
        type="search"
        className="search"
        placeholder="搜尋動作或器材"
        aria-label="搜尋動作或器材"
        value={query}
        onChange={(e) => update(e.target.value, filter)}
      />

      <div className="chips" role="group" aria-label="分類">
        {[{ id: '', label: '全部' }, ...categories].map((c) => (
          <button key={c.id} type="button" aria-pressed={filter === c.id} onClick={() => update(query, c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      {shown.map((category) => {
        const items = matches.filter((e) => e.category === category.id);
        if (items.length === 0) return null;
        return (
          <section key={category.id}>
            <h2 className="section-title">{category.label}</h2>
            <ul className="grid">
              {items.map((e) => (
                <li key={e.id}>
                  <Link to={`/exercise/${e.id}`} className="tile">
                    <ExerciseArt id={e.id} />
                    <strong>{e.name}</strong>
                    <span>{head(e.equipment)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {nothing && (
        <div className="empty">
          <p className="muted">找不到符合的動作</p>
          <button type="button" className="btn" onClick={() => update('', '')}>
            清除搜尋
          </button>
        </div>
      )}
    </>
  );
}
