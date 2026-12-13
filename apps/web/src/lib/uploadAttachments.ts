/**
 * Пакетная загрузка референсов: по файлу в запросе, не больше трёх одновременно,
 * одно событие CHANGE_EVENT на весь пакет (D13) — список правил не перезапрашивается на картинку.
 */
import { api, notifyChange } from './api';
import { prepareImage } from './imagePrep';
import type { Attachment } from './types';

const CONCURRENCY = 3;

export interface UploadEntry {
  key: string;
  file: File;
}

export interface UploadHooks {
  onStart?: (key: string) => void;
  onSettled?: (key: string, error: Error | null) => void;
}

export interface UploadResult {
  attachments: Attachment[];
  uploaded: number;
  failed: number;
}

const longest = (lists: Attachment[][]): Attachment[] =>
  lists.reduce<Attachment[]>((best, list) => (list.length > best.length ? list : best), []);

export async function uploadAttachments(
  preferenceId: string,
  entries: UploadEntry[],
  hooks: UploadHooks = {},
): Promise<UploadResult> {
  if (entries.length === 0) return { attachments: [], uploaded: 0, failed: 0 };

  let cursor = 0;
  let failed = 0;
  const lists: Attachment[][] = [];

  const upload = async (entry: UploadEntry) => {
    try {
      const prepared = await prepareImage(entry.file);
      hooks.onStart?.(entry.key);
      const list = await api.uploadAttachments(preferenceId, [prepared], undefined, {
        silent: true,
      });
      lists.push(list.attachments);
      hooks.onSettled?.(entry.key, null);
    } catch (e) {
      failed += 1;
      hooks.onSettled?.(entry.key, e instanceof Error ? e : new Error(String(e)));
    }
  };

  const worker = async () => {
    while (cursor < entries.length) {
      const entry = entries[cursor];
      cursor += 1;
      if (entry) await upload(entry);
    }
  };

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, entries.length) }, worker));
  notifyChange();
  return { attachments: longest(lists), uploaded: entries.length - failed, failed };
}
