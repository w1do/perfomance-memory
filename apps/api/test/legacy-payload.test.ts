/**
 * Правило с неполным payload (точка, записанная частично, или старая без части полей) читается, правится и
 * попадает в PREFERENCES.md, а не отдаёт 502 «Внутренняя ошибка сервиса»; сбой каталога вложений — 507 с текстом.
 */
import { chmodSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import { ATTACHMENTS_DIR, type Core } from '@preference-memory/core';
import { login, makeApp } from './setup.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const ARRAY_KEYS = [
  'tags',
  'applies_to',
  'constraints',
  'constraint_metrics',
  'history',
  'folder_path',
  'folder_ancestors',
];

function multipart(files: Buffer[], boundary = '----pmlegacy') {
  const chunks: Buffer[] = [];
  files.forEach((data, i) => {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="files"; filename="r-${i}.png"\r\n` +
          'Content-Type: image/png\r\n\r\n',
      ),
      data,
      Buffer.from('\r\n'),
    );
  });
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return {
    payload: Buffer.concat(chunks),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

async function ready() {
  const made = await makeApp();
  const app: FastifyInstance = made.app;
  const core: Core = made.core;
  const cookie = await login(app);
  made.ai.script('правило без массивов', {
    statement: 'Правило без массивов',
    polarity: 'dislike',
    folder_path: ['ChatGPT', 'Не люблю'],
    domain: 'ai_assistants',
    applies_to: ['chatgpt'],
    tags: ['тон'],
  });
  const saved = await core.prefs.save({ text: 'правило без массивов', source: 'text' });
  const id = saved.preference?.id as string;
  await core.qdrant.deletePayload(core.config.QDRANT_COLLECTION, {
    wait: true,
    points: [id],
    keys: ARRAY_KEYS,
  });
  const call = (
    method: 'GET' | 'POST' | 'PATCH',
    url: string,
    extra: { payload?: unknown; headers?: Record<string, string> } = {},
  ) =>
    app.inject({
      method,
      url,
      payload: extra.payload as object,
      headers: { ...extra.headers, cookie },
    } as never);
  return { made, core, call, id };
}

describe('сохранение правила с неполным payload', () => {
  it('правит правило без tags/applies_to/constraints/history/folder_path и отвечает 200', async () => {
    const { call, core, id } = await ready();

    const read = await call('GET', `/api/preferences/${id}`);
    expect(read.statusCode).toBe(200);
    expect(read.json()).toMatchObject({
      tags: [],
      applies_to: [],
      constraints: [],
      history: [],
      folder_path: [],
      attachments: [],
      attachment_count: 0,
    });

    const patched = await call('PATCH', `/api/preferences/${id}`, {
      payload: {
        statement: 'Правка правила без массивов',
        details: 'уточнил',
        polarity: 'dislike',
        tags: ['тон'],
        applies_to: ['chatgpt'],
        constraints: [],
        level: 'default',
        why: null,
        example_good: null,
        example_bad: null,
      },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json()).toMatchObject({ statement: 'Правка правила без массивов' });
    expect(patched.json().history).toHaveLength(1);
    expect(patched.json().folder_path).toEqual(['Не люблю']);

    const stored = await core.prefs.get(id);
    expect(stored.attachments).toEqual([]);
    expect(stored.attachment_count).toBe(0);
    expect(await core.prefs.all({})).toHaveLength(1);
  });

  it('собирает PREFERENCES.md с таким правилом', async () => {
    const { call, core, id } = await ready();
    const md = await call('GET', '/api/export.md');
    expect(md.statusCode).toBe(200);
    expect(md.body).toContain('Правило без массивов');
    expect(md.body).not.toContain('референсы');

    const patched = await call('PATCH', `/api/preferences/${id}`, {
      payload: { statement: 'Правка правила без массивов' },
    });
    expect(patched.statusCode).toBe(200);
    expect(await core.exportMarkdown()).toContain('Правка правила без массивов');
  });

  it.skipIf(process.getuid?.() === 0)(
    'отвечает 507 и понятным текстом, если каталог вложений недоступен',
    async () => {
      const { made, core, call, id } = await ready();
      const root = join(String(core.dataDir), ATTACHMENTS_DIR);
      mkdirSync(root, { recursive: true });
      chmodSync(root, 0o555);
      try {
        const upload = multipart([PNG]);
        const res = await call('POST', `/api/preferences/${id}/attachments`, upload);
        expect(res.statusCode).toBe(507);
        expect(res.json().error).toContain('нет прав на запись');
        expect(res.json().error).toContain('том data');
        expect(res.json().error).not.toContain('API');
        expect(res.json().error).not.toContain('Внутренняя ошибка');
        expect((await core.prefs.get(id)).attachment_count).toBe(0);
        expect(made.ai).toBeDefined();
      } finally {
        chmodSync(root, 0o755);
      }
    },
  );
});
