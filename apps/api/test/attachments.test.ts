import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { beforeAll, describe, expect, it } from 'vitest';
import { ATTACHMENTS_DIR, type Core } from '@preference-memory/core';
import { login, makeApp } from './setup.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"></svg>');

interface Part {
  name: string;
  filename?: string;
  type?: string;
  data: Buffer | string;
}

function multipart(parts: Part[], boundary = '----pmattach') {
  const chunks: Buffer[] = [];
  for (const part of parts) {
    const filename = part.filename ? `; filename="${part.filename}"` : '';
    const type = part.type ? `Content-Type: ${part.type}\r\n` : '';
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${part.name}"${filename}\r\n${type}\r\n`,
      ),
      Buffer.isBuffer(part.data) ? part.data : Buffer.from(part.data),
      Buffer.from('\r\n'),
    );
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return {
    payload: Buffer.concat(chunks),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

const imageParts = (files: Buffer[]) =>
  files.map((data, i) => ({
    name: 'files',
    filename: `ref-${i}.png`,
    type: 'image/png',
    data,
  }));

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

describe('REST attachments: загрузка, отдача, подпись, удаление', () => {
  let app: FastifyInstance;
  let core: Core;
  let dataDir: string;
  let cookie: string;
  let newRule: () => Promise<string>;

  const dir = (id: string) => join(dataDir, ATTACHMENTS_DIR, id);
  const stored = (id: string) => readdir(dir(id)).catch(() => [] as string[]);

  const call = (
    method: Method,
    url: string,
    extra: { payload?: unknown; headers?: Record<string, string> } = {},
  ) =>
    app.inject({
      method,
      url,
      payload: extra.payload as object,
      headers: { ...extra.headers, cookie },
    });

  const upload = (id: string, files: Buffer[], caption?: string) =>
    call('POST', `/api/preferences/${id}/attachments`, {
      ...multipart([
        ...imageParts(files),
        ...(caption === undefined ? [] : [{ name: 'caption', data: caption }]),
      ]),
    });

  beforeAll(async () => {
    const made = await makeApp();
    app = made.app;
    core = made.core;
    dataDir = String(core.dataDir);
    cookie = await login(app);
    let seq = 0;
    newRule = async () => {
      seq += 1;
      const text = `правило номер ${seq}`;
      made.ai.script(text, {
        statement: `Проверка референсов ${seq}`,
        polarity: 'dislike',
        folder_path: ['ChatGPT', 'Не люблю'],
        domain: 'ai_assistants',
        applies_to: ['chatgpt'],
        tags: ['референсы'],
      });
      const saved = await core.prefs.save({ text, source: 'text' });
      if (!saved.preference) throw new Error('правило не сохранено');
      return saved.preference.id;
    };
  });

  it('принимает несколько файлов с подписью и кладёт их в каталог правила', async () => {
    const id = await newRule();
    const res = await upload(id, [PNG, GIF, PNG], 'hero');
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.attachment_count).toBe(3);
    expect(body.attachments.map((a: { mime: string }) => a.mime)).toEqual([
      'image/png',
      'image/gif',
      'image/png',
    ]);
    expect(body.attachments[0]).toMatchObject({
      mime: 'image/png',
      ext: 'png',
      width: 1,
      height: 1,
      caption: 'hero',
      original_name: 'ref-0.png',
    });
    expect(body.attachments[0].sha256).toMatch(/^[0-9a-f]{64}$/);
    expect((await stored(id)).sort()).toEqual(
      (body.attachments as { id: string; ext: string }[]).map((a) => `${a.id}.${a.ext}`).sort(),
    );
    expect((await core.prefs.get(id)).attachments).toHaveLength(3);
  });

  it('отдаёт файл с сохранённым mime и защитными заголовками', async () => {
    const id = await newRule();
    const list = (await upload(id, [PNG])).json();
    const att = list.attachments[0];
    const res = await call('GET', `/api/preferences/${id}/attachments/${att.id}`);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['content-length']).toBe(String(PNG.length));
    expect(res.headers['content-disposition']).toBe(`inline; filename="${att.id}.png"`);
    expect(res.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBe("default-src 'none'; sandbox");
    expect(Buffer.compare(res.rawPayload, PNG)).toBe(0);
  });

  it('меняет подпись и очищает её через null', async () => {
    const id = await newRule();
    const attId = (await upload(id, [PNG])).json().attachments[0].id;
    const url = `/api/preferences/${id}/attachments/${attId}`;
    const patched = await call('PATCH', url, { payload: { caption: 'hero, тёмный фон' } });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().attachments[0].caption).toBe('hero, тёмный фон');
    expect(patched.json().attachment_count).toBe(1);
    const cleared = await call('PATCH', url, { payload: { caption: null } });
    expect(cleared.statusCode).toBe(200);
    expect(cleared.json().attachments[0].caption).toBeNull();
    expect((await call('PATCH', url, { payload: { caption: 'x'.repeat(201) } })).statusCode).toBe(
      400,
    );
  });

  it('удаляет вложение и отвечает полным списком', async () => {
    const id = await newRule();
    const list = (await upload(id, [PNG, GIF])).json();
    const url = `/api/preferences/${id}/attachments/${list.attachments[0].id}`;
    const res = await call('DELETE', url);
    expect(res.statusCode).toBe(200);
    expect(res.json().attachment_count).toBe(1);
    expect(res.json().attachments[0].id).toBe(list.attachments[1].id);
    expect((await stored(id)).sort()).toEqual([`${list.attachments[1].id}.gif`]);
    expect((await call('GET', url)).statusCode).toBe(404);
  });

  it('закрыт без сессии на всех маршрутах', async () => {
    const id = await newRule();
    const routes: [Method, string][] = [
      ['POST', `/api/preferences/${id}/attachments`],
      ['GET', `/api/preferences/${id}/attachments/${id}`],
      ['PATCH', `/api/preferences/${id}/attachments/${id}`],
      ['DELETE', `/api/preferences/${id}/attachments/${id}`],
    ];
    for (const [method, url] of routes) {
      const res = await app.inject({ method, url, payload: method === 'POST' ? {} : undefined });
      expect(res.statusCode).toBe(401);
    }
  });

  it('отвечает 404 на чужое правило и чужое вложение', async () => {
    const mine = await newRule();
    const other = await newRule();
    const att = (await upload(mine, [PNG])).json().attachments[0];
    expect((await upload(randomUUID(), [PNG])).statusCode).toBe(404);
    expect(
      (await call('GET', `/api/preferences/${mine}/attachments/${randomUUID()}`)).statusCode,
    ).toBe(404);
    expect((await call('GET', `/api/preferences/${other}/attachments/${att.id}`)).statusCode).toBe(
      404,
    );
    expect(
      (
        await call('PATCH', `/api/preferences/${other}/attachments/${att.id}`, {
          payload: { caption: 'чужое' },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (await call('DELETE', `/api/preferences/${other}/attachments/${att.id}`)).statusCode,
    ).toBe(404);
    expect((await core.prefs.get(mine)).attachment_count).toBe(1);
  });

  it('отклоняет файл больше ATTACH_MAX_MB ответом 413', async () => {
    const id = await newRule();
    const big = Buffer.concat([PNG, Buffer.alloc(6 * 1024 * 1024)]);
    const res = await upload(id, [big]);
    expect(res.statusCode).toBe(413);
    expect(res.json().error).toContain('МБ');
    expect(existsSync(dir(id))).toBe(false);
    expect((await core.prefs.get(id)).attachment_count).toBe(0);
  });

  it('отклоняет SVG, подменённый Content-Type и битый PNG ответом 415', async () => {
    const id = await newRule();
    const svg = await call('POST', `/api/preferences/${id}/attachments`, {
      ...multipart([{ name: 'files', filename: 'logo.svg', type: 'image/png', data: SVG }]),
    });
    expect(svg.statusCode).toBe(415);
    const fake = await call('POST', `/api/preferences/${id}/attachments`, {
      ...multipart([
        { name: 'files', filename: 'ref.png', type: 'image/png', data: Buffer.from('не картинка') },
      ]),
    });
    expect(fake.statusCode).toBe(415);
    const broken = await call('POST', `/api/preferences/${id}/attachments`, {
      ...multipart([
        { name: 'files', filename: 'ref.png', type: 'image/png', data: PNG.subarray(0, 8) },
      ]),
    });
    expect(broken.statusCode).toBe(415);
    expect((await core.prefs.get(id)).attachment_count).toBe(0);
    expect(existsSync(dir(id))).toBe(false);
  });

  it('отклоняет больше ATTACH_MAX_PER_RULE файлов ответом 422', async () => {
    const id = await newRule();
    const before = await stored(id);
    const over = await upload(
      id,
      Array.from({ length: 9 }, () => PNG),
    );
    expect(over.statusCode).toBe(422);
    expect(over.json().error).toContain('8');
    const tooMany = await upload(
      id,
      Array.from({ length: 10 }, () => PNG),
    );
    expect(tooMany.statusCode).toBe(422);
    expect((await core.prefs.get(id)).attachment_count).toBe(0);
    expect(await stored(id)).toEqual(before);
    expect((await upload(id, [])).statusCode).toBe(400);
  });

  it('сохраняет все вложения при параллельных загрузках', async () => {
    const id = await newRule();
    const results = await Promise.all([upload(id, [PNG]), upload(id, [GIF]), upload(id, [PNG])]);
    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    const pref = await core.prefs.get(id);
    expect(pref.attachment_count).toBe(3);
    expect(pref.attachments).toHaveLength(3);
    expect(await stored(id)).toHaveLength(3);
  });

  it('обычный PATCH правила не стирает вложения и не принимает поле attachments', async () => {
    const id = await newRule();
    const att = (await upload(id, [PNG])).json().attachments[0];
    const patched = await call('PATCH', `/api/preferences/${id}`, {
      payload: { details: 'уточнил формулировку' },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().attachment_count).toBe(1);
    expect(patched.json().attachments[0].id).toBe(att.id);
    const rejected = await call('PATCH', `/api/preferences/${id}`, {
      payload: { attachments: [] },
    });
    expect(rejected.statusCode).toBe(400);
    expect(rejected.json().error).toContain('attachments');
    expect((await core.prefs.get(id)).attachments[0]?.id).toBe(att.id);
  });

  it('читает и правит правило, сохранённое до появления вложений', async () => {
    const id = await newRule();
    await core.qdrant.deletePayload(core.config.QDRANT_COLLECTION, {
      wait: true,
      points: [id],
      keys: ['attachments', 'attachment_count'],
    });

    const read = await call('GET', `/api/preferences/${id}`);
    expect(read.statusCode).toBe(200);
    expect(read.json().attachments).toEqual([]);
    expect(read.json().attachment_count).toBe(0);

    const patched = await call('PATCH', `/api/preferences/${id}`, {
      payload: { details: 'уточнил формулировку' },
    });
    expect(patched.statusCode).toBe(200);
    expect(patched.json().details).toBe('уточнил формулировку');
    expect(patched.json().attachments).toEqual([]);
    expect(patched.json().attachment_count).toBe(0);

    const withImages = await call('GET', '/api/preferences?with_attachments=1');
    const ids = withImages.json().items.map((i: { preference: { id: string } }) => i.preference.id);
    expect(ids).not.toContain(id);
    expect((await upload(id, [PNG])).statusCode).toBe(200);
  });

  it('удаляет каталог вложений вместе с правилом', async () => {
    const id = await newRule();
    await upload(id, [PNG]);
    expect(existsSync(dir(id))).toBe(true);
    expect((await call('DELETE', `/api/preferences/${id}`)).statusCode).toBe(200);
    expect(existsSync(dir(id))).toBe(false);
  });

  it('фильтрует список по with_attachments=1', async () => {
    const withImage = await newRule();
    await upload(withImage, [PNG]);
    const plain = await newRule();
    const res = await call('GET', '/api/preferences?with_attachments=1');
    expect(res.statusCode).toBe(200);
    const ids = res.json().items.map((item: { preference: { id: string } }) => item.preference.id);
    expect(ids).toContain(withImage);
    expect(ids).not.toContain(plain);
    const all = await call('GET', '/api/preferences?limit=500');
    expect(all.json().items.map((i: { preference: { id: string } }) => i.preference.id)).toContain(
      plain,
    );
  });

  it('экспорт схемы предупреждает, что картинки в пакет не входят', async () => {
    const id = await newRule();
    await upload(id, [PNG]);
    const attached = (await call('GET', '/api/preferences?with_attachments=1')).json().items.length;
    const res = await call('POST', '/api/export/schema', {
      payload: { all: true, name: 'Тест референсов' },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.package.format).toBe('preference-memory/schema');
    expect(body.attachments.rules).toBe(attached);
    expect(body.warning).toContain('картинки в пакет не входят');
    expect(body.package.preferences[0]).not.toHaveProperty('attachments');
  });
});

describe('REST hygiene: вложения-сироты и битые ссылки', () => {
  let app: FastifyInstance;
  let core: Core;
  let dataDir: string;
  let cookie: string;

  const call = (method: Method, url: string) => app.inject({ method, url, headers: { cookie } });

  beforeAll(async () => {
    const made = await makeApp();
    app = made.app;
    core = made.core;
    dataDir = String(core.dataDir);
    cookie = await login(app);
  });

  it('находит сироту и битую ссылку, затем чистит их', async () => {
    const saved = await core.prefs.save({
      text: 'не люблю, когда ChatGPT отвечает грубо',
      source: 'text',
    });
    const id = String(saved.preference?.id);
    const dir = join(dataDir, ATTACHMENTS_DIR, id);
    const form = multipart([{ name: 'files', filename: 'ref.png', type: 'image/png', data: PNG }]);
    const uploaded = await app.inject({
      method: 'POST',
      url: `/api/preferences/${id}/attachments`,
      payload: form.payload,
      headers: { ...form.headers, cookie },
    });
    const att = uploaded.json().attachments[0];
    await writeFile(join(dir, 'orphan.png'), PNG);
    await rm(join(dir, `${att.id}.png`));

    const report = await call('GET', '/api/hygiene/attachments');
    expect(report.statusCode).toBe(200);
    expect(report.json().orphans).toContain(`${id}/orphan.png`);
    expect(report.json().broken).toEqual([{ rule_id: id, attachment_id: att.id }]);
    expect(report.json().total_files).toBe(1);
    expect((await core.prefs.get(id)).attachment_count).toBe(1);

    const cleaned = await call('POST', '/api/hygiene/attachments/clean');
    expect(cleaned.statusCode).toBe(200);
    expect(cleaned.json()).toEqual({ removed_files: 1, broken_removed: 1 });
    expect((await core.prefs.get(id)).attachment_count).toBe(0);
    expect(await readdir(dir).catch(() => [] as string[])).toEqual([]);
    const after = await call('GET', '/api/hygiene/attachments');
    expect(after.json().orphans).toEqual([]);
    expect(after.json().broken).toEqual([]);
  });

  it('закрыт без сессии', async () => {
    for (const [method, url] of [
      ['GET', '/api/hygiene/attachments'],
      ['POST', '/api/hygiene/attachments/clean'],
    ] as [Method, string][]) {
      expect((await app.inject({ method, url })).statusCode).toBe(401);
    }
  });
});
