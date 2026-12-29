import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Icon';

const FOCUSABLE =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
const EXIT_MS = 220;

function trapFocus(event: KeyboardEvent, root: HTMLElement | null) {
  if (!root) return;
  const nodes = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (!first || !last) {
    event.preventDefault();
    root.focus();
    return;
  }
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === root)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

export function FolderDrawer({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (!mounted) return;
    setShown(false);
    const timer = window.setTimeout(() => setMounted(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open, mounted]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => setShown(true));
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.drawer = 'open';
    const focusTimer = window.setTimeout(() => panel.current?.focus({ preventScroll: true }), 0);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
      if (event.key === 'Tab') trapFocus(event, panel.current);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      delete document.documentElement.dataset.drawer;
      previous?.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!mounted) return null;

  const host = document.querySelector('.app-window') ?? document.body;

  return createPortal(
    <div className="drawer" data-open={shown || undefined}>
      <button
        type="button"
        className="drawer__veil"
        aria-label="Закрыть дерево папок"
        onClick={onClose}
      />
      <aside
        className="drawer__panel"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Дерево папок"
        tabIndex={-1}
      >
        <div className="drawer__head">
          <div>
            <span className="eyebrow">Навигация</span>
            <h2 className="drawer__title">Дерево папок</h2>
          </div>
          <button type="button" className="btn-icon" aria-label="Закрыть" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <div className="drawer__body">{children}</div>
      </aside>
    </div>,
    host,
  );
}
