import { useId, useState } from 'react';
import { useCopyRule } from '../hooks/useCopyRule';
import { api } from '../lib/api';
import { attachmentImages } from '../lib/attachments';
import type { Preference } from '../lib/types';
import { AttachmentStrip } from './attachments/AttachmentStrip';
import { Badge, ConstraintList, PathLabel, Tag, formatDate } from './Badges';
import { Icon } from './Icon';
import { LEVEL_HINT, LevelBadge } from './Level';
import { PreferenceEditor } from './preference/PreferenceEditor';
import { PreferenceHistory } from './preference/PreferenceHistory';
import { RationaleView } from './preference/Rationale';
import { useToast } from './Toasts';
import { Card } from './ui/Card';
import { Lightbox } from './ui/Lightbox';
import { Tip } from './ui/Tip';

export const DRAG_PREFERENCE = 'application/x-pm-preference';

export function PreferenceCard({ p, index = 0 }: { p: Preference; index?: number }) {
  const [editing, setEditing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  const historyId = useId();
  const toast = useToast();
  const { copy, busy: copying } = useCopyRule(p);
  const attachments = p.attachments ?? [];

  const remove = async () => {
    if (!confirm(`Удалить правило «${p.statement}»?`)) return;
    try {
      await api.remove(p.id);
      toast('Правило удалено', 'info');
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  if (editing) return <PreferenceEditor p={p} onDone={() => setEditing(false)} />;

  return (
    <Card
      as="article"
      tone={p.polarity}
      className="pref-card"
      index={Math.min(index, 8)}
      reveal={index < 8}
      lift
      draggable
      data-dragging={dragging || undefined}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_PREFERENCE, p.id);
        e.dataTransfer.effectAllowed = 'move';
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
    >
      <div className="pref-card__head">
        <div className="pref-card__badges">
          <span className="pref-polarity" data-polarity={p.polarity}>
            <Icon name={p.polarity} />
            {p.polarity === 'like' ? 'люблю' : 'не люблю'}
          </span>
          <Tip content={LEVEL_HINT[p.level]}>
            {(t) => (
              <span {...t} className="pref-level">
                <LevelBadge level={p.level} />
              </span>
            )}
          </Tip>
        </div>
        <span className="pref-card__actions">
          <button
            type="button"
            className="btn-icon"
            onClick={copy}
            disabled={copying}
            aria-busy={copying}
            aria-label="Скопировать правило"
            title={
              attachments.length > 0
                ? 'Правило и первый референс — в буфер обмена'
                : 'Правило — в буфер обмена'
            }
          >
            <Icon name="copy" />
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => setEditing(true)}
            aria-label="Редактировать"
            title="Редактировать"
          >
            <Icon name="pencil" />
          </button>
          <button
            type="button"
            className="btn-icon btn-icon--danger"
            onClick={remove}
            aria-label="Удалить"
            title="Удалить"
          >
            <Icon name="trash" />
          </button>
        </span>
      </div>

      <h3 className="pref-card__statement">{p.statement}</h3>
      {p.details ? (
        <p className="pref-card__details">{p.details}</p>
      ) : (
        p.raw_text.trim() !== p.statement.trim() && (
          <p className="pref-card__raw" title="Пояснения нет — показана исходная фраза">
            «{p.raw_text}»
          </p>
        )
      )}

      <AttachmentStrip
        preferenceId={p.id}
        attachments={attachments}
        ruleTitle={p.statement}
        onOpen={setViewer}
      />
      <RationaleView r={p} />
      <ConstraintList items={p.constraints} />

      {(p.applies_to.length > 0 || p.tags.length > 0) && (
        <div className="pref-card__tags">
          {p.applies_to.map((value) => (
            <Badge key={`a-${value}`} role="ai" mono>
              {value}
            </Badge>
          ))}
          {p.tags.map((tag) => (
            <Tag key={`t-${tag}`}>#{tag}</Tag>
          ))}
        </div>
      )}

      <div className="pref-card__foot">
        <PathLabel path={p.folder_path} className="pref-card__path" />
        {attachments.length > 0 && (
          <button
            type="button"
            className="pref-card__attachments"
            onClick={() => setViewer(0)}
            aria-label={`Референсы: ${attachments.length}. Открыть просмотр`}
          >
            <Icon name="image" /> {attachments.length}
          </button>
        )}
        {p.history.length > 0 && (
          <button
            type="button"
            className="pref-card__history"
            onClick={() => setShowHistory((value) => !value)}
            aria-expanded={showHistory}
            aria-controls={historyId}
          >
            <Icon name="clock" /> {p.history.length}
          </button>
        )}
        <span className="pref-card__date">{formatDate(p.updated_at)}</span>
      </div>

      {p.history.length > 0 && (
        <PreferenceHistory id={historyId} open={showHistory} items={p.history} />
      )}
      {viewer !== null && (
        <Lightbox
          items={attachmentImages(p.id, attachments, p.statement)}
          index={viewer}
          onIndex={setViewer}
          onClose={() => setViewer(null)}
        />
      )}
    </Card>
  );
}
