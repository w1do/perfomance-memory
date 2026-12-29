import { api } from '../lib/api';
import { folderKey } from '../lib/folders';
import type { FolderNode, Preference } from '../lib/types';
import { useAsync } from './useAsync';

type FolderPreview = { items: Preference[]; error: boolean };

export function useFolderPreviews(nodes: FolderNode[]) {
  const keys = nodes.map(folderKey);
  return useAsync<Record<string, FolderPreview>>(async () => {
    const entries = await Promise.all(
      keys.map(async (key) => {
        try {
          const page = await api.list({ folder: key, limit: 2 });
          return [key, { items: page.items.map((item) => item.preference), error: false }] as const;
        } catch {
          return [key, { items: [], error: true }] as const;
        }
      }),
    );
    return Object.fromEntries(entries);
  }, [keys.join('\n')]);
}
