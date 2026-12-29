import { useCallback } from 'react';
import { api } from '../lib/api';
import type { FolderNode } from '../lib/types';
import { useToast } from '../components/Toasts';

export function useFolderActions() {
  const toast = useToast();

  const act = useCallback(
    async (fn: () => Promise<unknown>, ok: string) => {
      try {
        await fn();
        toast(ok, 'info');
      } catch (error) {
        toast((error as Error).message, 'error');
      }
    },
    [toast],
  );

  const create = useCallback(
    (parent: FolderNode | null) => {
      const name = prompt(
        parent ? `Новая папка внутри «${parent.name}»` : 'Новая папка верхнего уровня',
      );
      if (name?.trim())
        void act(() => api.createFolder(name.trim(), parent?.id ?? null), 'Папка создана');
    },
    [act],
  );

  const rename = useCallback(
    (node: FolderNode) => {
      const name = prompt('Новое имя папки', node.name);
      if (name?.trim() && name.trim() !== node.name)
        void act(() => api.updateFolder(node.id, { name: name.trim() }), 'Папка переименована');
    },
    [act],
  );

  const remove = useCallback(
    (node: FolderNode) => {
      const nonEmpty = node.total_count > 0 || node.children.length > 0;
      const ok = confirm(
        nonEmpty
          ? `Удалить «${node.name}» вместе с вложенными папками и ${node.total_count} правилами?`
          : `Удалить пустую папку «${node.name}»?`,
      );
      if (ok) void act(() => api.removeFolder(node.id, nonEmpty), 'Папка удалена');
    },
    [act],
  );

  return { act, create, rename, remove };
}
