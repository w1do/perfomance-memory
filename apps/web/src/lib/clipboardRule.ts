import { api } from './api';
import { copyText } from './clipboardText';
import { ruleMarkdown } from './formatRuleForClipboard';
import { pngBlobFromImage } from './imagePrep';
import type { Preference } from './types';

export type CopyRuleOutcome = 'rule-with-image' | 'rule-only' | 'text-only' | 'failed';

export interface ClipboardPorts {
  fetchImage: (url: string) => Promise<Blob>;
  toPng: (blob: Blob, mime: string) => Promise<Blob>;
  writeItems: (text: string | null, image: Promise<Blob> | null) => Promise<void>;
  writeText: (text: string) => Promise<void>;
}

export function browserClipboardPorts(): ClipboardPorts {
  return {
    fetchImage: async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Референс не загрузился: ${response.status}`);
      return response.blob();
    },
    toPng: pngBlobFromImage,
    writeItems: async (text, image) => {
      const data: Record<string, Blob | Promise<Blob>> = {};
      if (text !== null) data['text/plain'] = new Blob([text], { type: 'text/plain' });
      if (image) data['image/png'] = image;
      await navigator.clipboard.write([new ClipboardItem(data)]);
    },
    writeText: async (text) => {
      if (!(await copyText(text))) throw new Error('Буфер обмена недоступен');
    },
  };
}

function pngFrom(ports: ClipboardPorts, url: string): Promise<Blob> {
  const image = (async () => {
    const blob = await ports.fetchImage(url);
    return ports.toPng(blob, blob.type);
  })();
  image.catch(() => undefined);
  return image;
}

async function writeText(ports: ClipboardPorts, text: string): Promise<boolean> {
  try {
    await ports.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function copyRule(
  p: Preference,
  ports: ClipboardPorts = browserClipboardPorts(),
): Promise<CopyRuleOutcome> {
  const text = ruleMarkdown(p);
  const first = (p.attachments ?? [])[0];
  if (!first) return (await writeText(ports, text)) ? 'rule-only' : 'failed';

  const image = pngFrom(ports, api.attachmentUrl(p.id, first.id));
  try {
    await ports.writeItems(text, image);
    return 'rule-with-image';
  } catch {
    return (await writeText(ports, text)) ? 'text-only' : 'failed';
  }
}

export async function copyImage(
  url: string,
  ports: ClipboardPorts = browserClipboardPorts(),
): Promise<boolean> {
  try {
    await ports.writeItems(null, pngFrom(ports, url));
    return true;
  } catch {
    return false;
  }
}
