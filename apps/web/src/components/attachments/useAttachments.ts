/**
 * Референсы правила в редакторе: загрузка пачкой (по файлу в запросе, три параллельных, одно событие
 * CHANGE_EVENT в конце), удаление и подпись — сразу, без сохранения формы правила. Каждый файл получает
 * свою плитку с состоянием: подготовка, загрузка, ошибка (формат, лимит, отказ сервера).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ATTACH_FORMAT_ERROR, ATTACH_MAX_FILES, isImageFile } from '../../lib/attachments';
import { api } from '../../lib/api';
import type { Attachment } from '../../lib/types';
import { uploadAttachments } from '../../lib/uploadAttachments';

export type UploadStatus = 'preparing' | 'uploading' | 'error';

export interface AttachmentUpload {
  key: string;
  name: string;
  status: UploadStatus;
  preview: string | null;
  error: string | null;
}

const limitError = `К правилу можно приложить не больше ${ATTACH_MAX_FILES} референсов`;

export function useAttachments(preferenceId: string, initial: Attachment[]) {
  const [items, setItems] = useState<Attachment[]>(initial);
  const [uploads, setUploads] = useState<AttachmentUpload[]>([]);
  const seq = useRef(0);
  const previews = useRef(new Map<string, string>());

  useEffect(() => {
    const urls = previews.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const patch = useCallback((key: string, next: Partial<AttachmentUpload>) => {
    setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...next } : u)));
  }, []);

  const forgetPreview = useCallback((key: string) => {
    const url = previews.current.get(key);
    if (!url) return;
    URL.revokeObjectURL(url);
    previews.current.delete(key);
  }, []);

  const dismiss = useCallback(
    (key: string) => {
      forgetPreview(key);
      setUploads((list) => list.filter((u) => u.key !== key));
    },
    [forgetPreview],
  );

  const add = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      const pending = uploads.filter((u) => u.status !== 'error').length;
      const room = Math.max(0, ATTACH_MAX_FILES - items.length - pending);
      const tiles: AttachmentUpload[] = [];
      const entries: { key: string; file: File }[] = [];

      files.forEach((file, index) => {
        seq.current += 1;
        const key = `upload-${seq.current}`;
        if (index >= room) {
          tiles.push({ key, name: file.name, status: 'error', preview: null, error: limitError });
          return;
        }
        if (!isImageFile(file)) {
          tiles.push({
            key,
            name: file.name,
            status: 'error',
            preview: null,
            error: ATTACH_FORMAT_ERROR,
          });
          return;
        }
        const preview = URL.createObjectURL(file);
        previews.current.set(key, preview);
        tiles.push({ key, name: file.name, status: 'preparing', preview, error: null });
        entries.push({ key, file });
      });

      setUploads((list) => [...list, ...tiles]);
      if (entries.length === 0) return;

      void uploadAttachments(preferenceId, entries, {
        onStart: (key) => patch(key, { status: 'uploading' }),
        onSettled: (key, error) => {
          forgetPreview(key);
          if (error) patch(key, { status: 'error', error: error.message, preview: null });
          else setUploads((list) => list.filter((u) => u.key !== key));
        },
      }).then((result) => {
        if (result.attachments.length > 0) setItems(result.attachments);
      });
    },
    [forgetPreview, items.length, patch, preferenceId, uploads],
  );

  const remove = useCallback(
    async (attachmentId: string) => {
      const list = await api.removeAttachment(preferenceId, attachmentId);
      setItems(list.attachments);
    },
    [preferenceId],
  );

  const setCaption = useCallback(
    async (attachmentId: string, caption: string | null) => {
      const list = await api.updateAttachment(preferenceId, attachmentId, caption);
      setItems(list.attachments);
    },
    [preferenceId],
  );

  return { items, uploads, add, remove, setCaption, dismiss };
}
