import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { selectImages } from '../src/attachments/images.js';
import { attachmentFsError } from '../src/attachments/paths.js';
import { AttachmentError } from '../src/attachments/schemas.js';
import type { Core } from '../src/core.js';
import { attachmentsLine } from '../src/export/markdown.js';
import { MAIN_FILE } from '../src/export/writer.js';
import { formatRule } from '../src/format/text.js';
import { asPreference } from '../src/qdrant/payloadDefaults.js';
import { PREFERENCE_INDEXES } from '../src/qdrant/schema.js';
import { LIKE_FOLDER, type Attachment, type PreferencePayload } from '../src/types.js';
import type { FakeAi } from './fake-ai.js';
import { testCore } from './helpers.js';

const png = (width: number, height: number, pad = 0): Buffer => {
  const data = Buffer.alloc(45 + pad);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(data, 0);
  data.writeUInt32BE(13, 8);
  data.write('IHDR', 12, 'latin1');
  data.writeUInt32BE(width, 16);
  data.writeUInt32BE(height, 20);
  data[24] = 8;
  data[25] = 2;
  data.write('IEND', 33, 'latin1');
  return data;
};

const jpeg = (width: number, height: number): Buffer =>
  Buffer.from([
    0xff,
    0xd8,
    0xff,
    0xe0,
    0x00,
    0x10,
    0x4a,
    0x46,
    0x49,
    0x46,
    0x00,
    0x01,
    0x01,
    0x00,
    0x00,
    0x01,
    0x00,
    0x01,
    0x00,
    0x00,
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    (height >> 8) & 0xff,
    height & 0xff,
    (width >> 8) & 0xff,
    width & 0xff,
    0x03,
    0x01,
    0x11,
    0x00,
    0x02,
    0x11,
    0x01,
    0x03,
    0x11,
    0x01,
    0xff,
    0xd9,
  ]);

const webp = (width: number, height: number): Buffer => {
  const data = Buffer.alloc(30);
  data.write('RIFF', 0, 'latin1');
  data.writeUInt32LE(22, 4);
  data.write('WEBP', 8, 'latin1');
  data.write('VP8 ', 12, 'latin1');
  data.writeUInt32LE(10, 16);
  data[23] = 0x9d;
  data[24] = 0x01;
  data[25] = 0x2a;
  data.writeUInt16LE(width, 26);
  data.writeUInt16LE(height, 28);
  return data;
};

const gif = (width: number, height: number): Buffer => {
  const data = Buffer.alloc(26);
  data.write('GIF89a', 0, 'latin1');
  data.writeUInt16LE(width, 6);
  data.writeUInt16LE(height, 8);
  return data;
};

const svg = (): Buffer =>
  Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');

const enrichment = (statement: string) => ({
  statement,
  polarity: 'like' as const,
  folder_path: ['Дизайн', 'Люблю'],
  domain: 'other',
  tags: ['референсы'],
});

const attachment = (id: string, size: number, caption: string | null = null): Attachment => ({
  id,
  mime: 'image/png',
  ext: 'png',
  size,
  width: 10,
  height: 10,
  sha256: 'a'.repeat(64),
  caption,
  original_name: 'x.png',
  created_at: '2026-01-01T00:00:00.000Z',
});

const payload = (id: string, attachments: Attachment[]): PreferencePayload => ({
  id,
  statement: 'правило',
  details: null,
  raw_text: '',
  polarity: 'like',
  domain: 'other',
  project: null,
  applies_to: [],
  tags: [],
  attachments,
  attachment_count: attachments.length,
  constraints: [],
  constraint_metrics: [],
  level: 'default',
  strength: 3,
  why: null,
  example_good: null,
  example_bad: null,
  language: 'ru',
  folder_id: '',
  folder_name: '',
  folder_path: [],
  folder_ancestors: [],
  folder_depth: 0,
  source: 'text',
  is_active: true,
  distinct_from: [],
  history: [],
  created_at: '',
  updated_at: '',
});

describe('attachments: disk, payload and lifecycle', () => {
  let core: Core;
  let ai: FakeAi;
  let dataDir: string;

  beforeAll(async () => {
    ({ core, ai } = await testCore({ ATTACH_MAX_PER_RULE: '3', ATTACH_MAX_MB: '1' }));
    dataDir = core.dataDir as string;
  });

  afterAll(async () => {
    await core.qdrant.deleteCollection(core.config.QDRANT_COLLECTION);
    await core.qdrant.deleteCollection(core.config.QDRANT_FOLDERS_COLLECTION);
  });

  const fresh = async (text: string): Promise<string> => {
    ai.script(text, enrichment(`правило ${text}`));
    const result = await core.prefs.save({ text, source: 'text' });
    return result.preference?.id as string;
  };

  const ruleDir = (id: string): string => join(dataDir, 'attachments', id);

  it('keeps metadata in payload and bytes in the rule directory', async () => {
    const id = await fresh('refs meta');
    const list = await core.attachments.add(
      id,
      [{ data: png(800, 600), name: '../../etc/passwd.png' }],
      'hero',
    );
    expect(list.attachment_count).toBe(1);
    const [saved] = list.attachments;
    expect(saved).toMatchObject({
      mime: 'image/png',
      ext: 'png',
      size: 45,
      width: 800,
      height: 600,
      caption: 'hero',
      original_name: 'passwd.png',
    });
    expect(saved?.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(readdirSync(ruleDir(id))).toEqual([`${saved?.id}.png`]);
    expect(existsSync(join(dataDir, 'attachments', 'etc'))).toBe(false);
    expect((await core.prefs.get(id)).attachments).toHaveLength(1);
  });

  it('stores PNG, JPEG, WebP and GIF with mime and dimensions from content', async () => {
    const id = await fresh('refs batch');
    const list = await core.attachments.add(id, [
      { data: png(320, 240), name: 'a.png' },
      { data: jpeg(320, 240), name: 'b.jpg' },
      { data: webp(400, 300), name: 'c.webp' },
    ]);
    expect(list.attachments.map((a) => [a.mime, a.ext, a.width, a.height])).toEqual([
      ['image/png', 'png', 320, 240],
      ['image/jpeg', 'jpg', 320, 240],
      ['image/webp', 'webp', 400, 300],
    ]);
    expect(readdirSync(ruleDir(id))).toHaveLength(3);
    const { attachment, path } = await core.attachments.get(id, list.attachments[0]?.id as string);
    expect(attachment.mime).toBe('image/png');
    expect(existsSync(path)).toBe(true);

    const gifRule = await fresh('refs gif');
    const gifList = await core.attachments.add(gifRule, [{ data: gif(64, 48), name: 'd.gif' }]);
    expect(gifList.attachments[0]).toMatchObject({ mime: 'image/gif', ext: 'gif', width: 64 });
  });

  it('rejects the file over the limit and the fourth image without touching the rule', async () => {
    const id = await fresh('refs limit');
    await core.attachments.add(id, [
      { data: png(10, 10), name: 'a.png' },
      { data: png(10, 10), name: 'b.png' },
    ]);
    await expect(
      core.attachments.add(id, [{ data: png(10, 10, 1024 * 1024), name: 'big.png' }]),
    ).rejects.toMatchObject({ status: 413 });
    await expect(
      core.attachments.add(id, [
        { data: png(10, 10), name: 'c.png' },
        { data: png(10, 10), name: 'd.png' },
      ]),
    ).rejects.toMatchObject({ status: 422 });
    const rule = await core.prefs.get(id);
    expect(rule.attachment_count).toBe(2);
    expect(rule.attachments).toHaveLength(2);
    expect(readdirSync(ruleDir(id))).toHaveLength(2);
    expect(readdirSync(ruleDir(id)).some((f) => f.startsWith('.tmp-'))).toBe(false);
  });

  it('rejects SVG and broken files, and takes the format from magic bytes', async () => {
    const id = await fresh('refs formats');
    await expect(
      core.attachments.add(id, [{ data: svg(), name: 'logo.svg' }]),
    ).rejects.toMatchObject({ status: 415 });
    await expect(
      core.attachments.add(id, [{ data: svg(), name: 'logo.png' }]),
    ).rejects.toMatchObject({ status: 415 });
    await expect(
      core.attachments.add(id, [{ data: png(10, 10).subarray(0, 8), name: 'broken.png' }]),
    ).rejects.toMatchObject({ status: 415 });
    expect((await core.prefs.get(id)).attachment_count).toBe(0);

    const renamed = await core.attachments.add(id, [{ data: png(12, 8), name: 'fake.gif' }]);
    expect(renamed.attachments[0]).toMatchObject({
      mime: 'image/png',
      ext: 'png',
      width: 12,
      height: 8,
      caption: null,
    });
  });

  it('updates the caption without an embedding, then removes the link before the file', async () => {
    const id = await fresh('refs caption');
    const added = await core.attachments.add(id, [{ data: png(10, 10), name: 'a.png' }]);
    const target = added.attachments[0] as Attachment;
    const rule = await core.prefs.get(id);
    const embed = vi.spyOn(ai, 'embed');
    const updated = await core.attachments.updateCaption(
      id,
      target.id,
      'карусель, крупные карточки',
    );
    expect(embed).not.toHaveBeenCalled();
    embed.mockRestore();
    expect(updated.attachments[0]?.caption).toBe('карусель, крупные карточки');
    expect((await core.prefs.get(id)).updated_at).toBe(rule.updated_at);
    await expect(
      core.attachments.updateCaption(id, target.id, 'x'.repeat(201)),
    ).rejects.toMatchObject({ status: 400 });

    const path = core.attachments.filePath(id, target);
    await core.attachments.remove(id, target.id);
    expect((await core.prefs.get(id)).attachment_count).toBe(0);
    expect(existsSync(path)).toBe(false);
    await expect(core.attachments.remove(id, target.id)).rejects.toMatchObject({ status: 404 });
    await expect(core.attachments.get(id, target.id)).rejects.toBeInstanceOf(AttachmentError);
  });

  it('removes the rule directory together with the rule', async () => {
    const id = await fresh('refs delete');
    await core.attachments.add(id, [{ data: png(10, 10), name: 'a.png' }]);
    expect(existsSync(ruleDir(id))).toBe(true);
    await core.prefs.remove(id);
    expect(existsSync(ruleDir(id))).toBe(false);
  });

  it('reports and cleans orphan files and broken links', async () => {
    const id = await fresh('refs hygiene');
    const list = await core.attachments.add(id, [
      { data: png(10, 10), name: 'a.png' },
      { data: png(10, 10), name: 'b.png' },
    ]);
    await writeFile(join(ruleDir(id), 'orphan.png'), png(10, 10));
    await writeFile(join(ruleDir(id), '.tmp-stale'), png(10, 10));
    await rm(core.attachments.filePath(id, list.attachments[1] as Attachment));

    const before = await core.hygiene.attachments();
    expect(before.orphans.sort()).toEqual([`${id}/.tmp-stale`, `${id}/orphan.png`]);
    expect(before.broken).toEqual([{ rule_id: id, attachment_id: list.attachments[1]?.id }]);
    expect(before.total_files).toBeGreaterThanOrEqual(3);
    expect((await core.prefs.get(id)).attachment_count).toBe(2);

    expect(await core.hygiene.cleanAttachments()).toEqual({
      removed_files: 2,
      broken_removed: 1,
    });
    const after = await core.hygiene.attachments();
    expect(after.orphans).toEqual([]);
    expect(after.broken).toEqual([]);
    expect(after.total_files).toBe(before.total_files - 2);
    expect((await core.prefs.get(id)).attachment_count).toBe(1);
    expect(existsSync(join(ruleDir(id), 'orphan.png'))).toBe(false);
  });

  it('gives a point without attachment fields empty defaults and filters by attachment_count', async () => {
    const legacy = await fresh('refs legacy');
    const stored = await core.prefs.get(legacy);
    const read = asPreference({ ...stored, attachments: undefined }) as PreferencePayload;
    expect(read.attachments).toEqual([]);
    expect(read.attachment_count).toBe(0);

    await core.attachments.add(legacy, [{ data: png(10, 10), name: 'a.png' }]);
    const withImages = await core.prefs.all({ with_attachments: true });
    expect(withImages.map((p) => p.id)).toContain(legacy);
    expect(withImages.every((p) => p.attachment_count >= 1)).toBe(true);
    expect((await core.prefs.all({})).length).toBeGreaterThan(withImages.length);
    expect(PREFERENCE_INDEXES).toContainEqual({ field: 'attachment_count', schema: 'integer' });
    const info = await core.qdrant.getCollection(core.config.QDRANT_COLLECTION);
    const schema = info.payload_schema as Record<string, { data_type: string }>;
    expect(schema.attachment_count?.data_type).toBe('integer');
    expect(core.attachments).toBeDefined();
  });

  it('reads, edits and rebuilds a rule stored without attachment fields', async () => {
    const id = await fresh('refs old point');
    await core.qdrant.deletePayload(core.config.QDRANT_COLLECTION, {
      wait: true,
      points: [id],
      keys: ['attachments', 'attachment_count'],
    });
    const [point] = await core.qdrant.retrieve(core.config.QDRANT_COLLECTION, {
      ids: [id],
      with_payload: true,
    });
    expect(point?.payload).not.toHaveProperty('attachments');
    expect(point?.payload).not.toHaveProperty('attachment_count');

    const stored = await core.prefs.get(id);
    expect(stored.attachments).toEqual([]);
    expect(stored.attachment_count).toBe(0);
    expect(formatRule(stored)).not.toContain('референсы');
    expect(attachmentsLine(stored)).toBeNull();

    const edited = await core.prefs.update(id, { details: 'уточнил формулировку' });
    expect(edited.details).toBe('уточнил формулировку');
    expect(edited.attachments).toEqual([]);
    expect(edited.attachment_count).toBe(0);

    await core.rebuildMainFile();
    expect(readFileSync(join(dataDir, MAIN_FILE), 'utf8')).toContain(edited.statement);
  });

  it('reads and edits a rule whose payload has no arrays (tags, applies_to, constraints, history, path)', async () => {
    const id = await fresh('refs no arrays');
    await core.qdrant.deletePayload(core.config.QDRANT_COLLECTION, {
      wait: true,
      points: [id],
      keys: [
        'tags',
        'applies_to',
        'constraints',
        'constraint_metrics',
        'history',
        'folder_path',
        'folder_ancestors',
      ],
    });

    const stored = await core.prefs.get(id);
    expect(stored.tags).toEqual([]);
    expect(stored.applies_to).toEqual([]);
    expect(stored.constraints).toEqual([]);
    expect(stored.constraint_metrics).toEqual([]);
    expect(stored.history).toEqual([]);
    expect(stored.folder_path).toEqual([]);

    // до дефолтов asPreference здесь был TypeError и 502 на PATCH: [...old.tags], old.history, path.length
    const edited = await core.prefs.update(id, { statement: 'Правка правила без массивов' });
    expect(edited.statement).toBe('Правка правила без массивов');
    expect(edited.tags).toEqual([]);
    expect(edited.applies_to).toEqual([]);
    expect(edited.folder_path).toEqual([LIKE_FOLDER]);
    expect(edited.history).toHaveLength(1);
    expect(edited.history[0]?.statement).toBe('Правило refs no arrays');
  });

  it('explains a filesystem failure of the attachments dir instead of a bare 500', () => {
    const denied = attachmentFsError(Object.assign(new Error('EACCES'), { code: 'EACCES' }));
    expect(denied).toBeInstanceOf(AttachmentError);
    expect(denied?.status).toBe(507);
    expect(denied?.message).toContain('нет прав на запись');
    expect(denied?.message).not.toContain('/');
    expect(attachmentFsError(Object.assign(new Error('x'), { code: 'ENOSPC' }))?.message).toContain(
      'кончилось место',
    );
    expect(attachmentFsError(Object.assign(new Error('x'), { code: 'EROFS' }))?.status).toBe(507);
    expect(attachmentFsError(Object.assign(new Error('x'), { code: 'ENOENT' }))?.status).toBe(507);
    expect(attachmentFsError(new Error('вложение не найдено'))).toBeNull();
    expect(attachmentFsError(null)).toBeNull();
  });

  it('selects images under the count and size budgets', () => {
    const many = payload(
      'r1',
      Array.from({ length: 7 }, (_, i) => attachment(`attachment-${i}`, 1000)),
    );
    const byCount = selectImages([many], { maxImages: 6, maxBytes: 6 * 1024 * 1024 });
    expect(byCount.images).toHaveLength(6);
    expect(byCount.images.map((i) => i.index)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(byCount.omitted).toEqual([{ rule_id: 'r1', count: 1 }]);

    const heavy = payload('r2', [
      attachment('a1', 4 * 1024 * 1024, 'hero'),
      attachment('a2', 4 * 1024 * 1024),
    ]);
    const bySize = selectImages([many, heavy], { maxImages: 10, maxBytes: 6 * 1024 * 1024 });
    expect(bySize.images.filter((i) => i.rule_id === 'r2')).toHaveLength(1);
    expect(bySize.omitted).toContainEqual({ rule_id: 'r2', count: 1 });
  });

  it('puts the references line into the rule text only when there are images', () => {
    const withImages = payload('2f1c8a4e-0000-4000-8000-000000000000', [
      attachment('9ab012cd-0000-4000-8000-000000000000', 10, 'hero'),
      attachment('1f2c3d4e-0000-4000-8000-000000000000', 10),
    ]);
    expect(attachmentsLine(withImages)).toBe(
      'референсы: 2 — 9ab012cd-0000-4000-8000-000000000000(«hero»), ' +
        '1f2c3d4e-0000-4000-8000-000000000000(без подписи) — ' +
        'картинки: get_preference_images(2f1c8a4e-0000-4000-8000-000000000000)',
    );
    expect(formatRule(withImages)).toContain('  референсы: 2');
    const empty = payload('r3', []);
    expect(attachmentsLine(empty)).toBeNull();
    expect(formatRule(empty)).not.toContain('референсы');
  });
});
