import { useAsync } from '../../hooks/useAsync';
import { useHints } from '../../hooks/useHints';
import { api } from '../../lib/api';
import { emit, FILL_CAPTURE_EVENT, FOCUS_MIC_EVENT, MCP_OPEN_EVENT } from '../../lib/events';
import { usePref } from '../../lib/prefs';
import { ExampleChips } from '../capture/ExampleChips';
import { Icon } from '../Icon';
import { Modal } from '../Modal';

type Step = { text: string; done: boolean; action?: { label: string; run: () => void } };

export function HelpModal({ onClose }: { onClose: () => void }) {
  const { data: stats } = useAsync(api.stats, []);
  const visited = usePref('pm.visited.folders') === '1';
  const copied = usePref('pm.mcp.copied') === '1';
  const { hidden, hide, show } = useHints();

  const steps: Step[] = [
    {
      text: 'Нажмите микрофон и скажите одну мысль — или напишите её',
      done: (stats?.total ?? 0) > 0,
      action: {
        label: 'К микрофону',
        run: () => {
          onClose();
          window.setTimeout(() => emit(FOCUS_MIC_EVENT), 0);
        },
      },
    },
    { text: 'Откройте «Папки» — правила разложены по темам', done: visited },
    {
      text: 'Скопируйте адрес MCP и подключите агента',
      done: copied,
      action: {
        label: 'К подключению',
        run: () => {
          onClose();
          window.setTimeout(() => emit(MCP_OPEN_EVENT), 0);
        },
      },
    },
  ];
  const allDone = steps.every((s) => s.done);

  return (
    <Modal title="Как пользоваться" eyebrow="Подсказки" onClose={onClose}>
      {hidden ? (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0 text-text-2">Подсказки скрыты — их можно вернуть в любой момент.</p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={show}>
            Показать подсказки
          </button>
        </div>
      ) : allDone ? (
        <div className="flex flex-col gap-3">
          <p className="m-0 flex items-center gap-2 text-text-2">
            <Icon name="check" className="text-service-ink" />
            Всё готово: память наполняется, агент подключён
          </p>
          <button type="button" className="btn btn-ghost btn-sm self-start" onClick={hide}>
            Скрыть подсказки
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {steps.map((s, i) => (
              <li key={s.text} className="flex items-start gap-3">
                <span
                  className="mono flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-caption text-text-2"
                  aria-hidden="true"
                >
                  {s.done ? <Icon name="check" className="text-service-ink" /> : i + 1}
                </span>
                <span className="flex min-w-0 flex-col items-start gap-1">
                  <span className={s.done ? 'text-muted line-through' : 'text-text'}>{s.text}</span>
                  {s.action && !s.done && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={s.action.run}>
                      {s.action.label}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-ghost btn-sm self-start" onClick={hide}>
            Скрыть подсказки
          </button>
        </div>
      )}
      {!hidden && (
        <div className="mt-4 flex flex-col gap-2 border-t border-border pt-3">
          <span className="eyebrow">Примеры фраз</span>
          <ExampleChips
            onPick={(t) => {
              onClose();
              window.setTimeout(() => emit(FILL_CAPTURE_EVENT, { text: t }), 0);
            }}
          />
        </div>
      )}
    </Modal>
  );
}
