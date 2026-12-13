import { useCallback, useRef, useState } from 'react';
import { useToast } from '../components/Toasts';
import { browserClipboardPorts, copyRule, type CopyRuleOutcome } from '../lib/clipboardRule';
import type { Preference } from '../lib/types';

const MESSAGES: Record<CopyRuleOutcome, [string, 'success' | 'error' | 'info']> = {
  'rule-with-image': ['Правило и референс скопированы', 'success'],
  'rule-only': ['Правило скопировано', 'success'],
  'text-only': ['Не удалось скопировать картинку — скопирован текст', 'info'],
  failed: ['Не удалось скопировать — выделите текст и нажмите Ctrl+C', 'error'],
};

export function useCopyRule(p: Preference): { copy: () => Promise<void>; busy: boolean } {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const copying = useRef(false);

  const copy = useCallback(async () => {
    if (copying.current) return;
    copying.current = true;
    setBusy(true);
    try {
      const outcome = await copyRule(p, browserClipboardPorts());
      const [text, kind] = MESSAGES[outcome];
      toast(text, kind);
    } finally {
      copying.current = false;
      setBusy(false);
    }
  }, [p, toast]);

  return { copy, busy };
}
