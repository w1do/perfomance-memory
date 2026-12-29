import { useRef } from 'react';
import { useAsync } from '../hooks/useAsync';
import { api } from '../lib/api';
import { emit, FILL_CAPTURE_EVENT, HELP_OPEN_EVENT, useWindowEvent } from '../lib/events';
import { MicButton } from './capture/MicButton';
import { PipelineSteps } from './capture/PipelineSteps';
import { mmss, useCapture } from './capture/useCapture';
import { PreviewModal } from './PreviewModal';
import { Card } from './ui/Card';
import { Icon } from './Icon';
import { plural, RULES } from './home/plural';

export function CaptureCard({ className = '', index = 4 }: { className?: string; index?: number }) {
  const c = useCapture();
  const { data: stats } = useAsync(api.stats, []);
  const first = stats?.total === 0;
  const inputRef = useRef<HTMLInputElement>(null);

  useWindowEvent(FILL_CAPTURE_EVENT, (e) => {
    const text = (e as CustomEvent<{ text?: string }>).detail?.text;
    if (typeof text !== 'string') return;
    c.setText(text);
    inputRef.current?.focus();
  });
  const total = stats?.total ?? 0;
  const like = stats?.like ?? 0;
  const dislike = stats?.dislike ?? 0;
  const folders = stats?.folders ?? 0;
  const projects = stats?.projects ?? 0;

  const summary =
    total === 0
      ? 'Пока пусто. Скажите первое правило голосом или текстом.'
      : `${total} ${plural(total, RULES)}: люблю ${like}, не люблю ${dislike}. Скажите новое — голосом или текстом.`;

  const status = c.recording ? `${mmss(c.rec.seconds)} · ${c.hint}` : c.hint;

  return (
    <Card
      className={`assist ${className}`}
      index={index}
      data-recording={c.recording || undefined}
      aria-labelledby="capture-title"
    >
      <div className="assist__head">
        <h2 id="capture-title" className="assist__title">
          <Icon name="ai" className="assist__mark" />
          Как я могу помочь?
        </h2>
        <button
          type="button"
          className="round-btn"
          aria-label="Подсказки"
          title="Подсказки"
          onClick={() => emit(HELP_OPEN_EVENT)}
        >
          <Icon name="ai" />
        </button>
      </div>

      <p className="assist__summary" title={summary}>
        {summary}
      </p>

      <div className="assist__stats">
        <div className="mini-stat">
          <span className="mini-stat__label">Правил</span>
          <span className="mini-stat__row">
            <span className="mini-stat__value">{stats ? total : '—'}</span>
            {stats && (
              <span className="mini-stat__chip mini-stat__chip--green" title={`Люблю: ${like}`}>
                люблю
              </span>
            )}
          </span>
        </div>
        <div className="mini-stat">
          <span className="mini-stat__label">Папок</span>
          <span className="mini-stat__row">
            <span className="mini-stat__value">{stats ? folders : '—'}</span>
            {stats && (
              <span className="mini-stat__chip mini-stat__chip--blue">проекты {projects}</span>
            )}
          </span>
        </div>
      </div>

      <form
        className="assist__form"
        onSubmit={(e) => {
          e.preventDefault();
          c.submitText();
        }}
      >
        <input
          ref={inputRef}
          className="assist__input"
          value={c.text}
          onChange={(e) => c.setText(e.target.value)}
          placeholder="Новое правило…"
          aria-label="Фраза правилом"
        />
        <button
          type="submit"
          className="assist__send"
          disabled={!c.text.trim() || c.busy}
          aria-label="Разобрать"
          title="Разобрать"
        >
          <Icon name="upload" />
        </button>
        <MicButton capture={c} first={first} />
      </form>

      <div className="assist__meta" aria-live="polite">
        <span className="assist__status">{status}</span>
        {c.activeStep !== null && <PipelineSteps active={c.activeStep} />}
      </div>

      {c.preview && (
        <PreviewModal
          preview={c.preview.p}
          folders={c.preview.folders}
          source={c.preview.source}
          onClose={c.closePreview}
        />
      )}
    </Card>
  );
}
