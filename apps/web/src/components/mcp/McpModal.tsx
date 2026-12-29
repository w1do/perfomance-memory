import { useEffect, useRef, useState } from 'react';
import { useClipboard } from '../../hooks/useClipboard';
import { useStatus } from '../../hooks/useStatus';
import { writePref } from '../../lib/prefs';
import { Icon } from '../Icon';
import { Modal } from '../Modal';
import { McpClientPanel } from './McpClientPanel';

export function McpModal({ onClose }: { onClose: () => void }) {
  const { data } = useStatus();
  const copy = useClipboard();
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const url = data?.mcp.url ?? '';

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copyWithMark = async (text: string, message: string) => {
    const ok = await copy(text, message);
    if (ok) writePref('pm.mcp.copied', '1');
    return ok;
  };

  const copyAddress = async () => {
    if (!url) return;
    if (await copyWithMark(url, 'Адрес MCP скопирован')) setCopied(true);
    else inputRef.current?.select();
  };

  return (
    <Modal title="Подключение MCP" eyebrow="Агенты" size="lg" onClose={onClose}>
      <div className="mcp-modal">
        <div className="mcp-address">
          <input
            ref={inputRef}
            className="input mono min-w-0 flex-1"
            readOnly
            aria-label="Адрес MCP-сервера"
            value={url || 'загрузка…'}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            type="button"
            className="btn btn-primary shrink-0"
            onClick={copyAddress}
            disabled={!url}
          >
            {copied ? <Icon name="check" /> : null}
            {copied ? 'Скопировано' : 'Копировать адрес'}
          </button>
        </div>
        <p className="m-0 text-caption text-text-2">
          Скажите агенту «учти мои предпочтения» — он вызовет{' '}
          <code className="mono">get_context_for_task</code>
        </p>
        <McpClientPanel url={url || '<PUBLIC_URL>/mcp'} status={data} copy={copyWithMark} />
      </div>
    </Modal>
  );
}
