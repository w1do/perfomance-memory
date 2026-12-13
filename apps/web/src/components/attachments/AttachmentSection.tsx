/**
 * Секция «Референсы» в редакторе правила: сетка сохранённых плиток с удалением и подписью, плитки
 * состояния загрузки, кнопка «Добавить», перетаскивание и Ctrl+V на секции, Lightbox по миниатюре.
 * Удаление и подпись уходят на сервер сразу — форма правила к ним отношения не имеет.
 */
import { useId, useState } from 'react';
import { api } from '../../lib/api';
import { ATTACH_HINT, ATTACH_MAX_FILES, attachmentImages } from '../../lib/attachments';
import type { Attachment } from '../../lib/types';
import { Icon } from '../Icon';
import { useToast } from '../Toasts';
import { Lightbox } from '../ui/Lightbox';
import { AttachmentPicker, useAttachmentDrop } from './AttachmentPicker';
import { AttachmentTile } from './AttachmentTile';
import { useAttachments } from './useAttachments';

const LIMIT_HINT = `К правилу можно приложить не больше ${ATTACH_MAX_FILES} референсов`;
const STATUS_LABEL = { preparing: 'Готовлю…', uploading: 'Загружаю…', error: 'Ошибка' } as const;

export function AttachmentSection({
  preferenceId,
  ruleTitle,
  initial,
}: {
  preferenceId: string;
  ruleTitle: string;
  initial: Attachment[];
}) {
  const toast = useToast();
  const headingId = useId();
  const { items, uploads, add, remove, setCaption, dismiss } = useAttachments(
    preferenceId,
    initial,
  );
  const drop = useAttachmentDrop(add);
  const [viewer, setViewer] = useState<number | null>(null);
  const limit = items.length >= ATTACH_MAX_FILES;
  const images = attachmentImages(preferenceId, items, ruleTitle);

  const dropOne = async (attachmentId: string) => {
    try {
      await remove(attachmentId);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const renameOne = async (attachmentId: string, caption: string | null) => {
    try {
      await setCaption(attachmentId, caption);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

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
      {(items.length > 0 || uploads.length > 0) && (
        <ul className="attachment-grid">
          {items.map((a, index) => (
            <AttachmentTile
              key={a.id}
              attachment={a}
              index={index}
              src={api.attachmentUrl(preferenceId, a.id)}
              ruleTitle={ruleTitle}
              onOpen={() => setViewer(index)}
              onRemove={() => void dropOne(a.id)}
              onCaption={(caption) => void renameOne(a.id, caption)}
            />
          ))}
          {uploads.map((u) => (
            <li key={u.key} className="attachment-tile" data-status={u.status}>
              <div className="attachment-tile__frame">
                {u.preview ? (
                  <img src={u.preview} alt="" width={96} height={96} decoding="async" />
                ) : (
                  <span className="attachment-tile__icon">
                    <Icon name="image" />
                  </span>
                )}
                <span className="attachment-tile__state">{STATUS_LABEL[u.status]}</span>
                {u.status === 'error' && (
                  <button
                    type="button"
                    className="btn-icon attachment-tile__remove"
                    onClick={() => dismiss(u.key)}
                    aria-label="Убрать сообщение об ошибке"
                  >
                    <Icon name="close" />
                  </button>
                )}
              </div>
              <span className="attachment-tile__label">{u.name}</span>
              {u.error && <span className="attachment-tile__error">{u.error}</span>}
            </li>
          ))}
        </ul>
      )}
      <AttachmentPicker onFiles={add} disabled={limit} hint={limit ? LIMIT_HINT : ATTACH_HINT} />
      {viewer !== null && (
        <Lightbox
          items={images}
          index={viewer}
          onIndex={setViewer}
          onClose={() => setViewer(null)}
        />
      )}
    </section>
  );
}
