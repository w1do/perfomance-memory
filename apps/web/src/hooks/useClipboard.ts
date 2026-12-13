/**
 * Копирование в буфер: navigator.clipboard (https/localhost), иначе скрытая textarea и
 * execCommand (http по локальной сети). Итог сообщается тостом; возвращает true при успехе.
 */
import { useCallback } from 'react';
import { useToast } from '../components/Toasts';
import { copyText } from '../lib/clipboardText';

export function useClipboard(): (text: string, okMessage: string) => Promise<boolean> {
  const toast = useToast();
  return useCallback(
    async (text: string, okMessage: string) => {
      const ok = await copyText(text);
      if (ok) toast(okMessage, 'success');
      else toast('Не удалось скопировать — выделите текст и нажмите Ctrl+C', 'error');
      return ok;
    },
    [toast],
  );
}
