/**
 * Плитка сохранённого референса в редакторе: миниатюра (клик открывает Lightbox), кнопка удаления,
 * поле подписи — применяется сразу на blur или Enter, Esc возвращает прежнюю подпись.
 */
import { useState } from 'react';
import { attachmentAlt } from '../../lib/attachments';
import type { Attachment } from '../../lib/types';
import { Icon } from '../Icon';

export function AttachmentTile({
  attachment,
  index,
  src,
  ruleTitle,
  onOpen,
  onRemove,
  onCaption,
}: {
  attachment: Attachment;
  index: number;
  src: string;
  ruleTitle: string;
  onOpen: () => void;
  onRemove: () => void;
  onCaption: (caption: string | null) => void;
}) {
  const [caption, setCaption] = useState(attachment.caption ?? '');
  const saved = attachment.caption ?? '';

  const commit = () => {
    const next = caption.trim();
    if (next !== saved) onCaption(next ? next : null);
  };

  return (
    <li className="attachment-tile">
      <div className="attachment-tile__frame">
        <button
          type="button"
          className="attachment-tile__open"
          onClick={onOpen}
          aria-label={`Открыть референс ${index + 1} целиком`}
        >
          <img
            src={src}
            alt={attachmentAlt(attachment, index, ruleTitle)}
            width={attachment.width}
            height={attachment.height}
            loading="lazy"
            decoding="async"
          />
        </button>
        <button
          type="button"
          className="btn-icon attachment-tile__remove"
          onClick={onRemove}
          aria-label="Удалить референс"
        >
          <Icon name="trash" />
        </button>
      </div>
      <input
        className="input attachment-tile__caption"
        value={caption}
        maxLength={200}
        placeholder="Подпись"
        aria-label={`Подпись референса ${index + 1}`}
        onChange={(e) => setCaption(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setCaption(saved);
            e.currentTarget.blur();
          }
        }}
      />
    </li>
  );
}
