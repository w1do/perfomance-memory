/**
 * Референсы до сохранения правила (окно превью): файлы держатся локально, показываются своими
 * object URL и освобождаются при закрытии; загрузка пойдёт после `api.save` на вернувшийся id.
 * Lightbox здесь не открывается — вложенных модалок нет (D12).
 */
import { useEffect, useId, useMemo } from 'react';
import { ATTACH_HINT, ATTACH_MAX_FILES } from '../../lib/attachments';
import { Icon } from '../Icon';
import { useToast } from '../Toasts';
import { AttachmentPicker, useAttachmentDrop } from './AttachmentPicker';

const LIMIT_HINT = `К правилу можно приложить не больше ${ATTACH_MAX_FILES} референсов`;

export function AttachmentDraftSection({
  files,
  onChange,
  progress,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  progress: { done: number; total: number } | null;
}) {
  const toast = useToast();
  const headingId = useId();
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  const limit = files.length >= ATTACH_MAX_FILES;

  const addFiles = (incoming: File[]) => {
    const next = [...files, ...incoming];
    if (next.length > ATTACH_MAX_FILES) toast(LIMIT_HINT, 'error');
    onChange(next.slice(0, ATTACH_MAX_FILES));
  };
  const drop = useAttachmentDrop(addFiles);

  useEffect(
    () => () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
    },
    [previews],
  );

  return (
    <section
      className="attachment-section"
      aria-labelledby={headingId}
      data-drop={drop.active || undefined}
      {...drop.handlers}
    >
      <span className="eyebrow" id={headingId}>
        Референсы
      </span>
      {files.length > 0 && (
        <ul className="attachment-grid">
          {files.map((file, index) => (
            <li key={`${file.name}-${file.lastModified}-${index}`} className="attachment-tile">
              <div className="attachment-tile__frame">
                {previews[index] && (
                  <img
                    src={previews[index]}
                    alt=""
                    width={96}
                    height={96}
                    loading="lazy"
                    decoding="async"
                  />
                )}
                <button
                  type="button"
                  className="btn-icon attachment-tile__remove"
                  onClick={() => onChange(files.filter((_, i) => i !== index))}
                  aria-label="Убрать референс"
                >
                  <Icon name="close" />
                </button>
              </div>
              <span className="attachment-tile__label">{file.name}</span>
            </li>
          ))}
        </ul>
      )}
      {progress && (
        <p className="m-0 text-caption text-text-2">
          Загружаю картинки: {progress.done} из {progress.total}
        </p>
      )}
      <AttachmentPicker
        onFiles={addFiles}
        disabled={limit}
        hint={limit ? LIMIT_HINT : ATTACH_HINT}
      />
    </section>
  );
}
