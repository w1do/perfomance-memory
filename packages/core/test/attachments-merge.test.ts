import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Core } from '../src/core.js';
import type { FakeAi } from './fake-ai.js';
import { testCore } from './helpers.js';

const png = (width: number, height: number): Buffer => {
  const data = Buffer.alloc(45);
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

describe('attachments lifecycle: merge and folder removal', () => {
  let core: Core;
  let ai: FakeAi;
  let dataDir: string;

  beforeAll(async () => {
    ({ core, ai } = await testCore({ ATTACH_MAX_PER_RULE: '3' }));
    dataDir = core.dataDir as string;
  });

  afterAll(async () => {
    await core.qdrant.deleteCollection(core.config.QDRANT_COLLECTION);
    await core.qdrant.deleteCollection(core.config.QDRANT_FOLDERS_COLLECTION);
  });

  const fresh = async (text: string, folder: string[]): Promise<string> => {
    ai.script(text, {
      statement: `правило ${text}`,
      polarity: 'like',
      folder_path: folder,
      domain: 'other',
      tags: [],
    });
    const result = await core.prefs.save({ text, source: 'text' });
    return result.preference?.id as string;
  };

  const ruleDir = (id: string): string => join(dataDir, 'attachments', id);

  it('moves attachments of merged rules, trims them to the limit and records dropped ones', async () => {
    const keep = await fresh('мерж оставить', ['Дизайн', 'Люблю']);
    const other = await fresh('мерж убрать', ['Дизайн', 'Люблю']);
    const kept = await core.attachments.add(keep, [
      { data: png(10, 10), name: 'a.png' },
      { data: png(10, 10), name: 'b.png' },
    ]);
    const added = await core.attachments.add(other, [
      { data: png(20, 20), name: 'c.png' },
      { data: png(30, 30), name: 'd.png' },
    ]);

    const rule = await core.hygiene.merge(keep, [other]);
    expect(rule.attachment_count).toBe(3);
    expect(rule.attachments.map((a) => a.id)).toEqual([
      kept.attachments[0]?.id,
      kept.attachments[1]?.id,
      added.attachments[0]?.id,
    ]);
    expect(readdirSync(ruleDir(keep)).sort()).toEqual(
      rule.attachments.map((a) => `${a.id}.png`).sort(),
    );
    expect(existsSync(ruleDir(other))).toBe(false);
    expect(rule.history.some((h) => h.reason?.includes('не перенесено: 1'))).toBe(true);

    const moved = await core.attachments.get(keep, rule.attachments[2]?.id as string);
    expect(moved.attachment.width).toBe(20);
    const stored = await core.prefs.get(keep);
    expect(stored.attachment_count).toBe(3);
    await expect(core.prefs.get(other)).rejects.toMatchObject({ status: 404 });
  });

  it('removes attachment directories when a folder with rules is deleted', async () => {
    const id = await fresh('папка удалить', ['Удаляемое', 'Люблю']);
    await core.attachments.add(id, [{ data: png(10, 10), name: 'a.png' }]);
    const folderId = (await core.prefs.get(id)).folder_id;
    expect(existsSync(ruleDir(id))).toBe(true);

    const removed = await core.folders.remove(folderId, true);
    expect(removed.preferences).toBe(1);
    expect(existsSync(ruleDir(id))).toBe(false);
    const report = await core.hygiene.attachments();
    expect(report.broken.filter((b) => b.rule_id === id)).toEqual([]);
  });
});
