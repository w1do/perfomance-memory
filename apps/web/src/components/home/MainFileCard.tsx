import { useAsync } from '../../hooks/useAsync';
import { api } from '../../lib/api';
import { Icon } from '../Icon';
import { Modal } from '../Modal';

export function MainFileModal({ onClose }: { onClose: () => void }) {
  const { data, error } = useAsync(() => api.exportMd(), []);
  const empty = !data || !data.trim();

  return (
    <Modal
      title="PREFERENCES.md"
      eyebrow="Главный файл"
      size="lg"
      onClose={onClose}
      footer={
        <>
          <a
            className="btn btn-primary no-underline"
            href="/api/export.md"
            download="PREFERENCES.md"
          >
            <Icon name="download" /> Скачать
          </a>
          <button className="btn btn-ghost" onClick={onClose}>
            Закрыть
          </button>
        </>
      }
    >
      {error ? (
        <p className="m-0 text-[var(--red)]" role="status">
          {error}
        </p>
      ) : data === null ? (
        <p className="m-0 text-muted" role="status">
          Собираю файл…
        </p>
      ) : empty ? (
        <p className="m-0 text-muted">Файл соберётся после первого правила</p>
      ) : (
        <pre className="mono m-0 text-[13px] leading-relaxed whitespace-pre-wrap text-text-2">
          {data}
        </pre>
      )}
    </Modal>
  );
}
