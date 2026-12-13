/**
 * Просмотр референса: портал в body (--z-lightbox), картинка целиком, счётчик «2 / 5», подпись,
 * стрелки ←/→, Esc, кнопки с aria-label, фокус-ловушка и возврат фокуса на миниатюру.
 * Внутри модального окна превью не открывается — вложенных модалок нет (D12).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { LightboxImage } from '../../lib/attachments';
import { copyImage } from '../../lib/clipboardRule';
import { Icon } from '../Icon';
import { useToast } from '../Toasts';

const FOCUSABLE = 'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

function trapFocus(e: KeyboardEvent, root: HTMLElement | null) {
  if (!root) return;
  const nodes = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (!first || !last) {
    e.preventDefault();
    root.focus();
    return;
  }
  const active = document.activeElement;
  if (e.shiftKey && (active === first || active === root)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}

export function Lightbox({
  items,
  index,
  onIndex,
  onClose,
}: {
  items: LightboxImage[];
  index: number;
  onIndex: (next: number) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const total = items.length;
  const current = items[index] ?? items[0];
  const toast = useToast();
  const [copying, setCopying] = useState(false);

  const copyPicture = useCallback(async () => {
    if (!current || copying) return;
    setCopying(true);
    try {
      const ok = await copyImage(current.src);
      toast(
        ok ? 'Изображение скопировано' : 'Не удалось скопировать изображение',
        ok ? 'success' : 'error',
      );
    } finally {
      setCopying(false);
    }
  }, [copying, current, toast]);

  const step = useCallback(
    (delta: number) => {
      if (total < 2) return;
      onIndex((index + delta + total) % total);
    },
    [index, onIndex, total],
  );

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus({ preventScroll: true });
    return () => previous?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        step(-1);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        step(1);
        return;
      }
      if (e.key === 'Tab') trapFocus(e, panel.current);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, step]);

  if (!current) return null;

  return createPortal(
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Референс ${index + 1} из ${total}`}
      onMouseDown={onClose}
    >
      <div
        className="lightbox__panel"
        ref={panel}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="lightbox__bar">
          <span className="lightbox__count" aria-live="polite">
            {index + 1} / {total}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="btn-icon"
              onClick={copyPicture}
              disabled={copying}
              aria-busy={copying}
              aria-label="Скопировать это изображение"
              title="Скопировать это изображение"
            >
              <Icon name="copy" />
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              aria-label="Закрыть просмотр"
            >
              <Icon name="close" />
            </button>
          </div>
        </div>
        <div className="lightbox__stage">
          {total > 1 && (
            <button
              type="button"
              className="btn-icon lightbox__nav"
              onClick={() => step(-1)}
              aria-label="Предыдущий референс"
            >
              <Icon name="chevron-right" className="lightbox__arrow lightbox__arrow--back" />
            </button>
          )}
          <img
            className="lightbox__image"
            src={current.src}
            alt={current.alt}
            width={current.width}
            height={current.height}
            decoding="async"
          />
          {total > 1 && (
            <button
              type="button"
              className="btn-icon lightbox__nav"
              onClick={() => step(1)}
              aria-label="Следующий референс"
            >
              <Icon name="chevron-right" className="lightbox__arrow" />
            </button>
          )}
        </div>
        {current.caption && <p className="lightbox__caption">{current.caption}</p>}
      </div>
    </div>,
    document.body,
  );
}
