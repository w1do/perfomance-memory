import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readManifest } from '../src/backup/retention.js';
import { createBackup, type BackupManifest } from '../src/backup/snapshot.js';
import { createLogger } from '../src/logger.js';
import { testCore } from './helpers.js';

const log = createLogger('silent', 't');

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

describe('backup copies the attachments directory', () => {
  it('puts files into <stamp>/attachments and counts them in the manifest', async () => {
    const { core, ai, config, dataDir } = await testCore();
    ai.script('референс в копию', {
      statement: 'Референс в копию',
      polarity: 'like',
      folder_path: ['Дизайн', 'Люблю'],
      domain: 'other',
      tags: [],
    });
    const saved = await core.prefs.save({ text: 'референс в копию', source: 'text' });
    const ruleId = saved.preference?.id as string;
    const image = png(82, 1080);
    const list = await core.attachments.add(ruleId, [{ data: image, name: 'hero.png' }]);
    const attachment = list.attachments[0];

    const root = mkdtempSync(join(tmpdir(), 'pm-backup-attach-'));
    const { dir, manifest } = await createBackup({
      qdrant: core.qdrant,
      config,
      log,
      root,
      dataDir,
    });

    const copied = join(dir, 'attachments', ruleId, `${attachment?.id}.png`);
    expect(existsSync(copied)).toBe(true);
    expect(readFileSync(copied)).toEqual(image);
    expect(manifest.attachments).toEqual({ files: 1, bytes: image.length });
    expect(readdirSync(join(dir, 'attachments'))).toEqual([ruleId]);
  }, 180_000);

  it('reads a manifest without the attachments block as zero files', async () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'pm-backup-old-')), 'copy');
    mkdirSync(dir, { recursive: true });
    const manifest: BackupManifest = {
      created_at: new Date().toISOString(),
      embed_model: 'text-embedding-3-small',
      embed_dim: 64,
      schema_version: 1,
      collections: [],
      preferences_md: false,
    };
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
    const read = await readManifest(dir);
    expect(read.attachments).toBeUndefined();
    expect(read.attachments?.files ?? 0).toBe(0);
  });
});
