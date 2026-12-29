import { useState, type DragEvent } from 'react';
import type { FolderNode } from '../../lib/types';
import { Icon } from '../Icon';

export const DRAG_FOLDER = 'application/x-pm-folder';

export type TreeActions = {
  selected: string | null;
  onSelect: (path: string) => void;
  onDrop: (e: DragEvent, target: FolderNode) => void;
  onCreate: (parent: FolderNode) => void;
  onRename: (node: FolderNode) => void;
  onRemove: (node: FolderNode) => void;
};

const tint = (name: string) =>
  name === 'Люблю' ? 'text-like-ink' : name === 'Не люблю' ? 'text-dislike-ink' : '';

export function TreeNode({ n, ...a }: TreeActions & { n: FolderNode }) {
  const { selected, onSelect, onDrop, onCreate, onRename, onRemove } = a;
  const key = n.path.join('/');
  const inSelected = selected !== null && (selected === key || selected.startsWith(`${key}/`));
  const [open, setOpen] = useState(n.depth === 1 || inSelected);
  const [over, setOver] = useState(false);
  const isSelected = selected === key;

  return (
    <li>
      <div
        className="tree-row group"
        aria-current={isSelected ? 'true' : undefined}
        data-drop={over || undefined}
        style={{ paddingInlineStart: `${(n.depth - 1) * 16 + 4}px` }}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(DRAG_FOLDER, n.id);
          e.stopPropagation();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(e) => {
          setOver(false);
          e.stopPropagation();
          onDrop(e, n);
        }}
      >
        <button
          type="button"
          className="btn-icon tree-row__toggle"
          aria-label={open ? 'Свернуть' : 'Развернуть'}
          aria-expanded={open}
          disabled={!n.children.length}
          onClick={() => setOpen((value) => !value)}
        >
          {n.children.length > 0 && (
            <Icon name={open ? 'chevron-down' : 'chevron-right'} className="tree-chevron" />
          )}
        </button>
        <button type="button" className="tree-row__label" onClick={() => onSelect(key)}>
          <Icon
            name={isSelected ? 'folder-open' : 'folder'}
            className={`tree-row__icon ${isSelected ? 'text-accent' : tint(n.name)}`}
          />
          <span className={`tree-row__name ${isSelected ? 'font-semibold' : ''}`}>{n.name}</span>
          <span className="tree-row__count">{n.total_count}</span>
        </button>
        <span className="tree-row__actions">
          <button
            type="button"
            className="btn-icon tree-row__action"
            aria-label="Подпапка"
            title="Новая подпапка"
            onClick={() => onCreate(n)}
          >
            <Icon name="plus" />
          </button>
          <button
            type="button"
            className="btn-icon tree-row__action"
            aria-label="Переименовать"
            title="Переименовать"
            onClick={() => onRename(n)}
          >
            <Icon name="pencil" />
          </button>
          <button
            type="button"
            className="btn-icon tree-row__action"
            aria-label="Удалить папку"
            title="Удалить папку"
            onClick={() => onRemove(n)}
          >
            <Icon name="trash" />
          </button>
        </span>
      </div>
      {open && n.children.length > 0 && (
        <ul className="m-0 list-none p-0">
          {n.children.map((child) => (
            <TreeNode key={child.id} n={child} {...a} />
          ))}
        </ul>
      )}
    </li>
  );
}
