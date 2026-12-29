import { useState, type CSSProperties, type DragEvent } from 'react';
import { folderKey, projectBadge, sortFolders } from '../../lib/folders';
import type { FolderNode, Preference } from '../../lib/types';
import { DRAG_PREFERENCE } from '../PreferenceCard';
import { plural, RULES } from '../home/plural';
import { Icon } from '../Icon';
import { DRAG_FOLDER } from './TreeNode';

const ACCENTS = 5;

export function FolderCard({
  node,
  index,
  preview,
  previewLoading,
  previewError,
  onOpen,
  onCreate,
  onRename,
  onRemove,
  onDropFolder,
  onDropPreference,
}: {
  node: FolderNode;
  index: number;
  preview: Preference[];
  previewLoading: boolean;
  previewError: boolean;
  onOpen: (path: string) => void;
  onCreate: (parent: FolderNode) => void;
  onRename: (node: FolderNode) => void;
  onRemove: (node: FolderNode) => void;
  onDropFolder: (folderId: string, target: FolderNode) => void;
  onDropPreference: (preferenceId: string, target: FolderNode) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState(false);
  const key = folderKey(node);
  const badge = projectBadge(node);
  const children = sortFolders(node.children);

  const onDragOver = (e: DragEvent) => {
    const types = Array.from(e.dataTransfer.types);
    if (!types.includes(DRAG_FOLDER) && !types.includes(DRAG_PREFERENCE)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setOver(true);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setOver(false);
    const folderId = e.dataTransfer.getData(DRAG_FOLDER);
    const preferenceId = e.dataTransfer.getData(DRAG_PREFERENCE);
    if (folderId) onDropFolder(folderId, node);
    else if (preferenceId) onDropPreference(preferenceId, node);
  };

  return (
    <article
      className="folder-card enter"
      style={{ '--i': index } as CSSProperties}
      data-accent={index % ACCENTS}
      data-drop={over || undefined}
      data-dragging={dragging || undefined}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_FOLDER, node.id);
        e.dataTransfer.effectAllowed = 'move';
        setDragging(true);
      }}
      onDragEnd={() => {
        setDragging(false);
        setOver(false);
      }}
      onDragOver={onDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={onDrop}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button, a')) return;
        onOpen(key);
      }}
    >
      <button
        type="button"
        className="folder-card__open"
        onClick={() => onOpen(key)}
        aria-label={`Открыть папку «${node.name}»`}
      >
        <span className="folder-card__tile" aria-hidden="true">
          <Icon name="folder" />
        </span>
        <span className="folder-card__ident">
          <span className="folder-card__name-row">
            <span className="folder-card__name">{node.name}</span>
            {badge && <span className="project-badge">{badge}</span>}
          </span>
          <span className="folder-card__path">
            {node.path.length > 1 ? node.path.slice(0, -1).join(' / ') : 'Верхний уровень'}
          </span>
        </span>
        <span className="folder-card__count">
          <span className="folder-card__count-value">{node.total_count}</span>
          <span className="folder-card__count-label">{plural(node.total_count, RULES)}</span>
        </span>
      </button>

      <div className="folder-card__preview">
        {previewLoading ? (
          <>
            <span className="skeleton folder-card__skeleton" />
            <span className="skeleton folder-card__skeleton" />
          </>
        ) : previewError ? (
          <p className="folder-card__empty">Не удалось загрузить правила</p>
        ) : preview.length > 0 ? (
          preview.map((rule) => (
            <p className="folder-card__quote" key={rule.id} title={rule.statement}>
              <span
                className="folder-card__quote-dot"
                data-polarity={rule.polarity}
                aria-hidden="true"
              />
              <span>{rule.statement}</span>
            </p>
          ))
        ) : (
          <p className="folder-card__empty">Пока без правил</p>
        )}
      </div>

      {children.length > 0 && (
        <div className="folder-card__children">
          {children.slice(0, 3).map((child) => (
            <button
              key={child.id}
              type="button"
              className="folder-chip"
              onClick={() => onOpen(folderKey(child))}
            >
              <Icon name="folder" />
              <span className="folder-chip__name">{child.name}</span>
              <span className="folder-chip__count">{child.total_count}</span>
            </button>
          ))}
          {children.length > 3 && (
            <span className="folder-chip folder-chip--more">+{children.length - 3}</span>
          )}
        </div>
      )}

      <div className="folder-card__foot">
        <span className="folder-card__hint">Открыть папку</span>
        <span className="folder-card__actions">
          <button
            type="button"
            className="btn-icon"
            aria-label={`Новая подпапка в «${node.name}»`}
            title="Новая подпапка"
            onClick={() => onCreate(node)}
          >
            <Icon name="plus" />
          </button>
          <button
            type="button"
            className="btn-icon"
            aria-label={`Переименовать «${node.name}»`}
            title="Переименовать"
            onClick={() => onRename(node)}
          >
            <Icon name="pencil" />
          </button>
          <button
            type="button"
            className="btn-icon btn-icon--danger"
            aria-label={`Удалить «${node.name}»`}
            title="Удалить"
            onClick={() => onRemove(node)}
          >
            <Icon name="trash" />
          </button>
        </span>
      </div>
    </article>
  );
}
