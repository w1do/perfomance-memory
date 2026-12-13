import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Core } from '../src/core.js';
import type { FakeAi } from './fake-ai.js';
import { testCore } from './helpers.js';
import { dropCollections } from './transfer-fixtures.js';

const EXPORT_ALL = { all: true, folder_ids: [], name: 'Тест', author: null, description: null };

/** Минимальный PNG: валидный заголовок, дальше содержимое не проверяется. */
const png = (): Buffer => {
  const data = Buffer.alloc(45);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(data, 0);
  data.writeUInt32BE(13, 8);
  data.write('IHDR', 12, 'latin1');
  data.writeUInt32BE(10, 16);
  data.writeUInt32BE(10, 20);
  data[24] = 8;
  data[25] = 2;
  data.write('IEND', 33, 'latin1');
  return data;
};

const script = (folder_path: string[]) => ({
  statement: `правило ${folder_path.join(' ')}`,
  polarity: 'like' as const,
  folder_path,
  domain: 'other',
  tags: ['референсы'],
});

interface Env {
  core: Core;
  ai: FakeAi;
}

describe('schema export: референсы в пакет не входят', () => {
  const WITH_IMAGE = 'люблю тёмную тему с картинкой';
  const PLAIN = 'люблю минимальный UI';
  let env: Env;
  let withImageId: string;
  let plainFolderId: string;

  beforeAll(async () => {
    env = await testCore();
    env.ai.script(WITH_IMAGE, script(['Проекты', 'Семейный чат', 'Люблю']));
    env.ai.script(PLAIN, script(['Дизайн', 'Люблю']));
    const withImage = await env.core.prefs.save({ text: WITH_IMAGE, source: 'text' });
    await env.core.prefs.save({ text: PLAIN, source: 'text' });
    withImageId = withImage.preference?.id as string;
    await env.core.attachments.add(withImageId, [{ data: png(), name: 'hero.png' }]);
    plainFolderId = (await env.core.folders.list()).find((f) => f.name === 'Дизайн')?.id as string;
  });

  afterAll(async () => {
    await dropCollections(env.core);
  });

  it('считает правило с картинкой в папке пакета и предупреждает', async () => {
    const result = await env.core.transfer.export(EXPORT_ALL);
    expect(result.package.format).toBe('preference-memory/schema');
    expect(result.attachments.rules).toBe(1);
    expect(result.warning).toBe('1 правило содержит референсы, картинки в пакет не входят');
    expect(JSON.stringify(result.package)).not.toContain('"attachments"');
  });

  it('не считает правило с картинкой вне выбранных папок', async () => {
    const result = await env.core.transfer.export({
      ...EXPORT_ALL,
      all: false,
      folder_ids: [plainFolderId],
    });
    expect(result.package.preferences).toHaveLength(1);
    expect(result.attachments.rules).toBe(0);
    expect(result.warning).toBeNull();
  });

  it('без картинок отдаёт ноль и null', async () => {
    const rule = await env.core.prefs.get(withImageId);
    await env.core.attachments.remove(withImageId, rule.attachments[0]?.id as string);
    const result = await env.core.transfer.export(EXPORT_ALL);
    expect(result.attachments.rules).toBe(0);
    expect(result.warning).toBeNull();
  });
});
