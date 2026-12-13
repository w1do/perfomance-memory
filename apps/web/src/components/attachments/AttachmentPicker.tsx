/**
 * Добавление референсов: кнопка «Добавить» с `input type="file"`, `accept` только картинки.
 * Рядом — `useAttachmentDrop` для перетаскивания файлов и вставки из буфера: обработчики вешаются
 * на секцию, `document` не перехватываем.
 */
import { useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { ATTACH_ACCEPT } from '../../lib/attachments';
import { Icon } from '../Icon';

export function AttachmentPicker({
  onFiles,
  hint,
  disabled = false,
}: {
  onFiles: (files: File[]) => void;
  hint: string;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="attachment-picker">
      <input
        ref={input}
        type="file"
        accept={ATTACH_ACCEPT}
        multiple
        hidden
        disabled={disabled}
        aria-label="Выбрать картинки-референсы"
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => input.current?.click()}
        disabled={disabled}
      >
        <Icon name="plus" /> Добавить
      </button>
      <p className="attachment-picker__hint">{hint}</p>
    </div>
  );
}

export function useAttachmentDrop(add: (files: File[]) => void) {
  const [active, setActive] = useState(false);
  const handlers = {
    onDragOver: (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      setActive(true);
    },
    onDragLeave: (e: DragEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setActive(false);
    },
    onDrop: (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      setActive(false);
      if (e.dataTransfer.files.length > 0) add(Array.from(e.dataTransfer.files));
    },
    onPaste: (e: ClipboardEvent<HTMLElement>) => {
      const files = Array.from(e.clipboardData.files);
      if (files.length === 0) return;
      e.preventDefault();
      add(files);
    },
  };
  return { active, handlers };
}
