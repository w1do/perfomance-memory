import { pathCrumbs, projectBadge } from '../../lib/folders';
import type { FolderNode } from '../../lib/types';
import { Badge } from '../Badges';
import { plural, RULES } from '../home/plural';
import { Icon } from '../Icon';
import { SchemaActions } from '../schema/SchemaActions';

export function FolderHeaderCard({
  path,
  node,
  tree,
  counts,
  onSelect,
  onOpenTree,
  onCreate,
  onRename,
  onRemove,
}: {
  path: string;
  node: FolderNode | null;
  tree: FolderNode[];
  counts: { like: number; dislike: number };
  onSelect: (path: string | null) => void;
  onOpenTree: () => void;
  onCreate: () => void;
  onRename: () => void;
  onRemove: () => void;
}) {
  const crumbs = pathCrumbs(path);
  const badge = node ? projectBadge(node) : null;
  const loaded = counts.like + counts.dislike;

  return (
    <header className="folder-hero" data-accent={path.length % 5}>
      <nav aria-label="Путь к папке" className="crumbs">
        <button type="button" className="crumbs__link" onClick={() => onSelect(null)}>
          Все папки
        </button>
        {crumbs.map((crumb, index) => (
          <span className="crumbs__item" key={crumb.path}>
            <Icon name="chevron-right" className="crumbs__sep icon--plain" />
            {index === crumbs.length - 1 ? (
              <span className="crumbs__current" aria-current="page">
                {crumb.label}
              </span>
            ) : (
              <button type="button" className="crumbs__link" onClick={() => onSelect(crumb.path)}>
                {crumb.label}
              </button>
            )}
          </span>
        ))}
      </nav>

      <div className="folder-hero__main">
        <span className="folder-hero__tile" aria-hidden="true">
          <Icon name="folder-open" />
        </span>
        <div className="folder-hero__text">
          <div className="folder-hero__title-row">
            <h2 className="folder-hero__name">{crumbs.at(-1)?.label ?? path}</h2>
            {badge && <span className="project-badge">{badge}</span>}
          </div>
          <div className="folder-hero__meta">
            <Badge role="like">люблю · {counts.like}</Badge>
            <Badge role="dislike">не люблю · {counts.dislike}</Badge>
            <span className="folder-hero__total">
              {node
                ? `${node.total_count} ${plural(node.total_count, RULES)} в папке`
                : `${loaded} ${plural(loaded, RULES)}`}
            </span>
          </div>
        </div>
        <div className="folder-hero__actions">
          <button type="button" className="btn btn-ghost" onClick={onOpenTree}>
            <Icon name="folder-open" />
            Дерево папок
          </button>
          <SchemaActions tree={tree} />
          <button type="button" className="btn btn-ghost" disabled={!node} onClick={onCreate}>
            <Icon name="plus" />
            Новая подпапка
          </button>
          <button
            type="button"
            className="btn btn-ghost btn--icon-only"
            disabled={!node}
            aria-label="Переименовать папку"
            title="Переименовать папку"
            onClick={onRename}
          >
            <Icon name="pencil" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn--icon-only btn--danger"
            disabled={!node}
            aria-label="Удалить папку"
            title="Удалить папку"
            onClick={onRemove}
          >
            <Icon name="trash" />
          </button>
        </div>
      </div>
    </header>
  );
}
