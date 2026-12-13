import { describe, expect, it } from 'vitest';
import { ruleMarkdown } from './formatRuleForClipboard';
import type { Attachment, Preference } from './types';

const attachment = (id: string, caption: string | null): Attachment => ({
  id,
  mime: 'image/png',
  ext: 'png',
  size: 2048,
  width: 800,
  height: 600,
  sha256: `${id}0`.padEnd(64, 'a'),
  caption,
  original_name: `${id}.png`,
  created_at: '2026-12-01T10:00:00.000Z',
});

const rule: Preference = {
  id: 'p1',
  statement: 'Длинные файлы читать тяжело',
  details: 'Файл длиннее сотни строк уже не удержать в голове целиком.',
  raw_text: 'терпеть не могу длинные файлы',
  polarity: 'dislike',
  domain: 'programming',
  project: 'preference-memory',
  applies_to: ['code', 'react'],
  tags: ['files'],
  attachments: [],
  attachment_count: 0,
  constraints: [{ metric: 'lines', operator: '<=', value: 100, unit: 'строк' }],
  constraint_metrics: ['lines'],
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
  why: 'Навигация по длинному файлу съедает время на каждой правке.',
  example_good: 'Модуль на 80 строк с одной ответственностью.',
  example_bad: 'Файл на 900 строк, где всё сразу.',
};

const minimal: Preference = {
  ...rule,
  statement: 'Короткие ответы',
  details: null,
  polarity: 'like',
  level: 'default',
  project: null,
  applies_to: [],
  constraints: [],
  constraint_metrics: [],
  folder_path: [],
  why: null,
  example_good: null,
  example_bad: null,
};

describe('ruleMarkdown: текст правила для буфера обмена', () => {
  it('собирает все заполненные поля в компактный markdown', () => {
    expect(ruleMarkdown(rule)).toBe(
      [
        'Правило: Длинные файлы читать тяжело',
        'не люблю · жёстко',
        'Файл длиннее сотни строк уже не удержать в голове целиком.',
        'Ограничения: lines <= 100 строк\nОбласть: code, react\nПроект: preference-memory\nПапка: Программирование / Код',
        'Почему: Навигация по длинному файлу съедает время на каждой правке.',
        'Так: Модуль на 80 строк с одной ответственностью.',
        'Не так: Файл на 900 строк, где всё сразу.',
      ].join('\n\n'),
    );
  });

  it('оставляет только правило и полярность, если остальные поля пустые', () => {
    expect(ruleMarkdown(minimal)).toBe('Правило: Короткие ответы\n\nлюблю · по умолчанию');
  });

  it('перечисляет подписи остальных референсов последней строкой', () => {
    const withImages: Preference = {
      ...rule,
      attachments: [
        attachment('a1', 'карусель с крупными карточками'),
        attachment('a2', null),
        attachment('a3', 'таблица с зеброй'),
      ],
      attachment_count: 3,
    };
    expect(ruleMarkdown(withImages).split('\n\n').at(-1)).toBe(
      'Ещё референсы: 2 — референс 2; таблица с зеброй',
    );
  });

  it('выводит только «Почему», если примеров нет', () => {
    const whyOnly: Preference = { ...rule, example_good: null, example_bad: null };
    const blocks = ruleMarkdown(whyOnly).split('\n\n');
    expect(blocks.at(-1)).toBe(
      'Почему: Навигация по длинному файлу съедает время на каждой правке.',
    );
    expect(ruleMarkdown(whyOnly)).not.toContain('Так:');
    expect(ruleMarkdown(whyOnly)).not.toContain('Не так:');
  });

  it('не выводит блоки rationale, если поля пустые', () => {
    const bare: Preference = { ...minimal, why: '  ', example_good: '', example_bad: null };
    const text = ruleMarkdown(bare);
    expect(text).not.toContain('Почему:');
    expect(text).not.toContain('Так:');
    expect(text).not.toContain('Не так:');
    expect(text).not.toContain('\n\n\n');
    expect(text.split('\n')).toHaveLength(3);
  });

  it('не выводит пустые поля и не оставляет пустых строк подряд', () => {
    const sparse: Preference = {
      ...minimal,
      details: '   ',
      project: '  ',
      constraints: [],
      applies_to: [],
      folder_path: [],
      attachments: [],
    };
    const text = ruleMarkdown(sparse);
    expect(text).not.toContain('\n\n\n');
    expect(text).not.toContain('Ограничения:');
    expect(text).not.toContain('Область:');
    expect(text).not.toContain('Проект:');
    expect(text).not.toContain('Папка:');
    expect(text.split('\n')).toHaveLength(3);
  });
});
