import { useCallback, type DragEvent } from 'react';
import { api } from '../lib/api';
import { canMoveFolder, findFolderById, isProjectsRoot } from '../lib/folders';
import type { FolderNode } from '../lib/types';
import { DRAG_PREFERENCE } from './PreferenceCard';
import { SchemaActions } from './schema/SchemaActions';
import { DRAG_FOLDER, TreeNode, type TreeActions } from './folders/TreeNode';
import { useFolderActions } from '../hooks/useFolderActions';
import { Icon } from './Icon';

interface Props {
  tree: FolderNode[];
  selected: string | null;
  onSelect: (path: string | null) => void;
  onOpenMainFile: () => void;
}

export function FolderTree({ tree, selected, onSelect, onOpenMainFile }: Props) {
  const { act, create, rename, remove } = useFolderActions();
  const projects = tree.find(isProjectsRoot) ?? null;
  const topics = tree.filter((node) => node !== projects);

  const dropTo = useCallback(
    async (e: DragEvent, target: FolderNode | null) => {
      e.preventDefault();
      const folderId = e.dataTransfer.getData(DRAG_FOLDER);
      const prefId = e.dataTransfer.getData(DRAG_PREFERENCE);
      if (folderId) {
        const source = findFolderById(tree, folderId);
        if (target && source && !canMoveFolder(source, target)) return;
        await act(
          () => api.updateFolder(folderId, { parent_id: target?.id ?? null }),
          'Папка перенесена',
        );
      } else if (prefId && target) {
        await act(
          () => api.update(prefId, { folder_path: target.path }),
          `Правило перенесено в «${target.path.join(' › ')}»`,
        );
      }
    },
    [act, tree],
  );

  const actions: TreeActions = {
    selected,
    onSelect,
    onDrop: dropTo,
    onCreate: create,
    onRename: rename,
    onRemove: remove,
  };

  const list = (nodes: FolderNode[]) => (
    <ul className="tree-list">
      {nodes.map((node) => (
        <TreeNode key={node.id} n={node} {...actions} />
      ))}
    </ul>
  );

  return (
    <nav aria-label="Папки" className="folders-tree">
      <div className="tree-block">
        <div
          className="tree-row"
          aria-current={selected === null ? 'true' : undefined}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => void dropTo(e, null)}
        >
          <button type="button" className="tree-row__label" onClick={() => onSelect(null)}>
            <Icon name="folder-open" className="tree-row__icon text-accent" />
            <span className="tree-row__name">Все правила</span>
          </button>
          <span className="tree-row__actions">
            <button
              type="button"
              className="btn-icon tree-row__action"
              aria-label="Новая папка"
              title="Новая папка"
              onClick={() => create(null)}
            >
              <Icon name="plus" />
            </button>
          </span>
        </div>
        <button type="button" className="tree-link" onClick={onOpenMainFile}>
          <Icon name="file" className="text-accent" />
          <span className="mono">PREFERENCES.md</span>
          <span className="tree-link__hint">открыть</span>
        </button>
        <SchemaActions tree={tree} />
      </div>

      <div className="tree-block">
        {list(topics)}
        {projects && (
          <div className="tree-projects">
            <span className="tree-section">Проекты</span>
            {projects.children.length > 0 ? (
              list(projects.children)
            ) : (
              <p className="tree-empty">Проектов пока нет</p>
            )}
          </div>
        )}
      </div>

      <p className="tree-hint">
        Перетащите правило на папку, чтобы перенести его. Папку можно перетащить на другую папку.
      </p>
    </nav>
  );
}
