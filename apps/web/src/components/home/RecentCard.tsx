import { useAsync } from '../../hooks/useAsync';
import { api } from '../../lib/api';
import { relativeDay, scoreOf, shortDate } from '../../lib/activity';
import { emit, FOCUS_MIC_EVENT } from '../../lib/events';
import { Icon } from '../Icon';
import { Card } from '../ui/Card';

export function RecentCard({
  className = '',
  index = 3,
  onOpenFolder,
  onOpenAllRules,
}: {
  className?: string;
  index?: number;
  onOpenFolder: (path: string | null) => void;
  onOpenAllRules: () => void;
}) {
  const { data, error } = useAsync(() => api.list({ limit: 6 }), []);
  const { data: stats } = useAsync(api.stats, []);
  const items = data?.items.map((item) => item.preference) ?? [];
  const score = stats ? scoreOf(stats.like, stats.dislike) : 0;
  const filled = Math.round(score / 5);

  return (
    <Card className={`recent ${className}`} index={index} aria-labelledby="recent-title">
      <div className="recent__head">
        <h2 id="recent-title" className="recent__title">
          Последние правила
        </h2>
        <button
          type="button"
          className="recent__add"
          aria-label="Добавить правило"
          title="Добавить правило"
          onClick={() => emit(FOCUS_MIC_EVENT)}
        >
          <Icon name="plus" />
        </button>
      </div>

      <div className="recent__score" title="Доля правил «люблю» среди всех правил">
        <span className="recent__score-label">Индекс любви</span>
        <span className="score-bars" aria-hidden="true">
          {Array.from({ length: 20 }, (_, i) => (
            <span key={i} className="score-bars__bar" data-on={i < filled || undefined} />
          ))}
        </span>
        <span className="recent__score-value">{stats ? score : '—'}</span>
      </div>

      {data === null ? (
        error ? (
          <div className="recent__empty">{error}</div>
        ) : (
          <div className="recent__skeleton" aria-hidden="true">
            <span className="skeleton" />
            <span className="skeleton" />
            <span className="skeleton" />
          </div>
        )
      ) : items.length === 0 ? (
        <div className="recent__empty">
          <span>Пока пусто — скажите первую фразу, и она появится здесь</span>
        </div>
      ) : (
        <ul className="recent__list">
          {items.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="recent__row"
                onClick={() => onOpenFolder(p.folder_path.join('/'))}
              >
                <span className="recent__date">
                  <span className="recent__day">{shortDate(p.updated_at)}</span>
                  <span className="recent__ago">{relativeDay(p.updated_at)}</span>
                </span>
                <span className="recent__name" title={p.statement}>
                  {p.statement}
                </span>
                <span className="recent__meta">
                  <span className="status-pill" data-tone={p.polarity}>
                    <span className="status-pill__dot" aria-hidden="true" />
                    {p.polarity === 'like' ? 'люблю' : 'не люблю'}
                  </span>
                  <span className="recent__value" title="Сила правила">
                    {p.strength}/5
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" className="recent__all" onClick={onOpenAllRules}>
        Все правила
        <Icon name="chevron-right" className="icon--plain" />
      </button>
    </Card>
  );
}
