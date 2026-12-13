import { describe, expect, it } from 'vitest';
import { copyImage, copyRule, type ClipboardPorts } from './clipboardRule';
import type { Attachment, Preference } from './types';

const png = () => new Blob(['png'], { type: 'image/png' });

const attachment: Attachment = {
  id: 'a1',
  mime: 'image/jpeg',
  ext: 'jpg',
  size: 2048,
  width: 800,
  height: 600,
  sha256: 'a'.repeat(64),
  caption: 'карусель с крупными карточками',
  original_name: 'reference.jpg',
  created_at: '2026-12-01T10:00:00.000Z',
};

const rule: Preference = {
  id: 'p1',
  statement: 'Длинные файлы читать тяжело',
  details: null,
  raw_text: 'терпеть не могу длинные файлы',
  polarity: 'dislike',
  domain: 'programming',
  project: null,
  applies_to: [],
  tags: [],
  attachments: [attachment],
  attachment_count: 1,
  constraints: [],
  constraint_metrics: [],
  level: 'hard',
  strength: 5,
  language: 'ru',
  folder_id: 'f1',
  folder_name: 'Код',
  folder_path: ['Программирование', 'Код'],
  folder_ancestors: ['Программирование'],
  folder_depth: 2,
  source: 'text',
  is_active: true,
  distinct_from: [],
  history: [],
  created_at: '2026-12-01T10:00:00.000Z',
  updated_at: '2026-12-01T10:00:00.000Z',
  why: null,
  example_good: null,
  example_bad: null,
};

function ports(overrides: Partial<ClipboardPorts> = {}): ClipboardPorts {
  return {
    fetchImage: async () => new Blob(['jpeg'], { type: 'image/jpeg' }),
    toPng: async () => png(),
    writeItems: async () => undefined,
    writeText: async () => undefined,
    ...overrides,
  };
}

describe('copyRule: правило с референсом в буфер обмена', () => {
  it('кладёт текст правила и первую картинку как image/png', async () => {
    const urls: string[] = [];
    const texts: (string | null)[] = [];
    const images: Blob[] = [];

    const outcome = await copyRule(
      rule,
      ports({
        fetchImage: async (url) => {
          urls.push(url);
          return new Blob(['jpeg'], { type: 'image/jpeg' });
        },
        writeItems: async (text, image) => {
          texts.push(text);
          if (image) images.push(await image);
        },
      }),
    );

    expect(outcome).toBe('rule-with-image');
    expect(urls).toEqual(['/api/preferences/p1/attachments/a1']);
    expect(texts[0]).toContain('Правило: Длинные файлы читать тяжело');
    expect(images[0]?.type).toBe('image/png');
  });

  it('без вложений пишет только текст и не трогает картинки', async () => {
    const written: string[] = [];
    let items = 0;

    const outcome = await copyRule(
      { ...rule, attachments: [], attachment_count: 0 },
      ports({
        writeText: async (text) => {
          written.push(text);
        },
        writeItems: async () => {
          items += 1;
        },
      }),
    );

    expect(outcome).toBe('rule-only');
    expect(items).toBe(0);
    expect(written).toHaveLength(1);
    expect(written[0]).toBe(
      'Правило: Длинные файлы читать тяжело\n\nне люблю · жёстко\n\nтерпеть не могу длинные файлы\n\nПапка: Программирование / Код',
    );
  });

  it('при сбое картинки отдаёт текст через writeText', async () => {
    const written: string[] = [];

    const outcome = await copyRule(
      rule,
      ports({
        fetchImage: async () => {
          throw new Error('network');
        },
        writeItems: async (_text, image) => {
          await image;
        },
        writeText: async (text) => {
          written.push(text);
        },
      }),
    );

    expect(outcome).toBe('text-only');
    expect(written[0]).toContain('Правило: Длинные файлы читать тяжело');
  });

  it('при отказе обеих записей сообщает о провале', async () => {
    const outcome = await copyRule(
      rule,
      ports({
        writeItems: async () => {
          throw new Error('ClipboardItem is not supported');
        },
        writeText: async () => {
          throw new Error('буфер недоступен');
        },
      }),
    );

    expect(outcome).toBe('failed');
  });

  it('при отказе записи набора отдаёт текст, если textarea-фолбэк сработал', async () => {
    const written: string[] = [];

    const outcome = await copyRule(
      rule,
      ports({
        writeItems: async () => {
          throw new Error('ClipboardItem is not supported');
        },
        writeText: async (text) => {
          written.push(text);
        },
      }),
    );

    expect(outcome).toBe('text-only');
    expect(written).toHaveLength(1);
  });
});

describe('copyImage: одна картинка из Lightbox', () => {
  it('пишет только изображение, без текста', async () => {
    const texts: (string | null)[] = [];
    const images: Blob[] = [];

    const ok = await copyImage(
      '/api/preferences/p1/attachments/a1',
      ports({
        writeItems: async (text, image) => {
          texts.push(text);
          if (image) images.push(await image);
        },
      }),
    );

    expect(ok).toBe(true);
    expect(texts).toEqual([null]);
    expect(images[0]?.type).toBe('image/png');
  });

  it('возвращает false, когда запись в буфер не удалась', async () => {
    const ok = await copyImage(
      '/api/preferences/p1/attachments/a1',
      ports({
        writeItems: async () => {
          throw new Error('буфер недоступен');
        },
      }),
    );

    expect(ok).toBe(false);
  });
});
