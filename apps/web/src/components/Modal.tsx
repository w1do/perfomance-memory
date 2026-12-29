import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Tone } from '../lib/roles';
import { Icon } from './Icon';
import { Card } from './ui/Card';

const WIDTH = { md: 'max-w-modal', lg: 'md:max-w-[min(880px,100%_-_36px)]' } as const;

export function Modal({
  title,
  eyebrow,
  onClose,
  children,
  footer,
  size = 'md',
  tone,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'lg';
  tone?: Tone;
}) {
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    root.dataset.modal = 'open';
    panel.current?.focus({ preventScroll: true });
    return () => {
      delete root.dataset.modal;
      prev?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-3">
      <div
        className="veil-in absolute inset-0 bg-[var(--backdrop)]"
        aria-hidden="true"
        onMouseDown={onClose}
      />
      <Card
        as="div"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        tone={tone}
        reveal={false}
        lift={false}
        className={`modal-panel flex max-h-[calc(100dvh-2*var(--space-md))] w-full flex-col outline-none ${WIDTH[size]}`}
      >
        <div className="card-head mb-4 flex shrink-0 items-start gap-4">
          <div className="min-w-0 flex-1">
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            <h2 id={titleId} className="mt-1 text-[18px] font-medium break-words">
              {title}
            </h2>
          </div>
          <button className="btn-icon -mt-1 -mr-2 shrink-0" onClick={onClose} aria-label="Закрыть">
            <Icon name="close" />
          </button>
        </div>
        <div className="-mx-5 min-h-0 flex-1 overflow-y-auto px-5 pb-1">{children}</div>
        {footer && (
          <div className="mt-5 flex shrink-0 flex-wrap gap-2 border-t border-border pt-5">
            {footer}
          </div>
        )}
      </Card>
    </div>,
    document.body,
  );
}
