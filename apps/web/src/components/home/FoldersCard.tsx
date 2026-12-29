import { useMemo } from 'react';
import { useAsync } from '../../hooks/useAsync';
import { api } from '../../lib/api';
import type { FolderNode } from '../../lib/types';
import { Icon } from '../Icon';
import { Card } from '../ui/Card';
import { plural, RULES } from './plural';

const COLORS = [
  'var(--donut-1)',
  'var(--donut-2)',
  'var(--donut-3)',
  'var(--donut-4)',
  'var(--donut-5)',
];
const OTHER_COLOR = 'var(--donut-other)';
const RADIUS = 48;
const CIRC = 2 * Math.PI * RADIUS;

type Segment = {
  key: string;
  name: string;
  count: number;
  path: string[];
  color: string;
};

function buildSegments(tree: FolderNode[]): Segment[] {
  const roots = tree
    .filter((node) => node.total_count > 0)
    .sort((a, b) => b.total_count - a.total_count);
  const top = roots.slice(0, 5).map((node, index) => ({
    key: node.id,
    name: node.name,
    count: node.total_count,
    path: node.path,
    color: COLORS[index] ?? OTHER_COLOR,
  }));
  if (roots.length <= 5) return top;
  const rest = roots.slice(5);
  return [
    ...top,
    {
      key: 'other',
      name: 'Другое',
      count: rest.reduce((sum, node) => sum + node.total_count, 0),
      path: [],
      color: OTHER_COLOR,
    },
  ];
}

export function FoldersCard({
  className = '',
  index = 2,
  onOpenFolder,
}: {
  className?: string;
  index?: number;
  onOpenFolder: (path: string | null) => void;
}) {
  const { data, error } = useAsync(api.folders, []);
  const segments = useMemo(() => buildSegments(data?.tree ?? []), [data]);
  const total = segments.reduce((sum, segment) => sum + segment.count, 0);
  const top = segments[0];
  const loading = data === null;
  const hasFolders = (data?.tree ?? []).length > 0;
  let offset = 0;

  const open = (path: string[]) => onOpenFolder(path.length ? path.join('/') : null);

  return (
    <Card className={`donut ${className}`} index={index} aria-labelledby="folders-title">
      <div className="donut__head">
        <h2 id="folders-title" className="donut__title">
          Папки
        </h2>
        <button type="button" className="pill-btn" onClick={() => onOpenFolder(null)}>
          Все папки
        </button>
      </div>

      {loading ? (
        <div className="donut__body" aria-hidden="true">
          <div className="donut__chart">
            <span className="skeleton donut__ring" />
          </div>
          <div className="donut__legend">
            <span className="skeleton donut__skeleton-row" />
            <span className="skeleton donut__skeleton-row" />
            <span className="skeleton donut__skeleton-row" />
          </div>
        </div>
      ) : total === 0 ? (
        <div className="donut__empty">
          <span className="donut__empty-mark" aria-hidden="true">
            <Icon name={hasFolders ? 'folder-open' : 'folder'} />
          </span>
          <p className="donut__empty-title">{hasFolders ? 'Правил пока нет' : 'Папок пока нет'}</p>
          <p className="donut__empty-text">
            {hasFolders
              ? 'Добавьте первое правило — и папки наполнятся.'
              : 'Модель разложит правила по темам и проектам, здесь появится структура.'}
          </p>
          <button type="button" className="pill-btn" onClick={() => onOpenFolder(null)}>
            Открыть папки
          </button>
        </div>
      ) : (
        <div className="donut__body">
          <div className="donut__chart">
            <svg viewBox="0 0 120 120" role="group" aria-label="Папки по количеству правил">
              <circle
                cx="60"
                cy="60"
                r={RADIUS}
                fill="none"
                stroke="var(--donut-track)"
                strokeWidth="15"
              />
              {segments.map((segment) => {
                const arc = (segment.count / total) * CIRC;
                const dash = Math.max(0, arc - 3);
                const current = offset;
                offset += arc;
                return (
                  <circle
                    key={segment.key}
                    className="donut__seg"
                    cx="60"
                    cy="60"
                    r={RADIUS}
                    fill="none"
                    stroke={segment.color}
                    strokeWidth="15"
                    strokeDasharray={`${dash} ${CIRC - dash}`}
                    strokeDashoffset={-current}
                    transform="rotate(-90 60 60)"
                    role="button"
                    tabIndex={0}
                    aria-label={`${segment.name}: ${segment.count} ${plural(segment.count, RULES)}`}
                    onClick={() => open(segment.path)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        open(segment.path);
                      }
                    }}
                  >
                    <title>{segment.name}</title>
                  </circle>
                );
              })}
            </svg>
            <div className="donut__center">
              <span className="donut__sum">{total}</span>
              <span className="donut__unit">{plural(total, RULES)}</span>
            </div>
          </div>
          <div className="donut__legend">
            {segments.map((segment) => (
              <button
                key={segment.key}
                type="button"
                className="donut__item"
                title={segment.name}
                onClick={() => open(segment.path)}
              >
                <span className="donut__dot" style={{ background: segment.color }} />
                <span className="donut__name">{segment.name}</span>
                <span className="donut__count">{segment.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="donut__insight">
        <Icon name="ai" />
        <span>
          {error
            ? error
            : loading
              ? 'Считаю правила по папкам…'
              : top
                ? `Лидер — «${top.name}»: ${top.count} из ${total} ${plural(total, RULES)}`
                : 'Папки появятся сами, когда модель разложит первые правила'}
        </span>
      </p>
    </Card>
  );
}
