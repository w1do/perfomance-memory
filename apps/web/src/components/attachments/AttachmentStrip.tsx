/**
 * Полоса миниатюр на карточке правила: не больше четырёх картинок и плитка «+N» при большем числе.
 * Клик по миниатюре или по «+N» открывает Lightbox на нужной картинке — состояние держит карточка.
 */
import { api } from '../../lib/api';
import { attachmentAlt } from '../../lib/attachments';
import type { Attachment } from '../../lib/types';

const VISIBLE = 4;

export function AttachmentStrip({
  preferenceId,
  attachments,
  ruleTitle,
  onOpen,
}: {
  preferenceId: string;
  attachments: Attachment[];
  ruleTitle: string;
  onOpen: (index: number) => void;
}) {
  if (attachments.length === 0) return null;
  const shown = attachments.slice(0, VISIBLE);
  const extra = attachments.length - shown.length;

  return (
    <div className="attachment-strip">
      {shown.map((a, index) => (
        <button
          key={a.id}
          type="button"
          className="attachment-strip__cell"
          onClick={() => onOpen(index)}
          aria-label={`Открыть референс ${index + 1} целиком`}
        >
          <img
            src={api.attachmentUrl(preferenceId, a.id)}
            alt={attachmentAlt(a, index, ruleTitle)}
            width={a.width}
            height={a.height}
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        </button>
      ))}
      {extra > 0 && (
        <button
          type="button"
          className="attachment-strip__cell attachment-strip__more"
          onClick={() => onOpen(VISIBLE)}
          aria-label={`Открыть референс ${VISIBLE + 1} целиком, ещё ${extra}`}
        >
          +{extra}
        </button>
      )}
    </div>
  );
}
