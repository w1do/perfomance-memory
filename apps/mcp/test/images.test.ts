import { mkdtempSync, readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';
import { createCore, createLogger, type Attachment, type Core } from '@preference-memory/core';
import { FakeAi } from '../../../packages/core/test/fake-ai.js';
import { testConfig } from '../../../packages/core/test/helpers.js';
import { buildMcpServer } from '../src/server.js';

interface Block {
  type: string;
  text?: string;
  data?: string;
  mimeType?: string;
}

interface ImageBlock extends Block {
  data: string;
  mimeType: string;
}

interface Session {
  core: Core;
  ai: FakeAi;
  client: Client;
  close: () => Promise<void>;
}

const blocks = (r: unknown) => (r as { content: Block[] }).content;
const isError = (r: unknown) => (r as { isError?: boolean }).isError ?? false;
const text = (r: unknown) =>
  blocks(r)
    .filter((c) => c.type === 'text')
    .map((c) => c.text)
    .join('\n');
const labels = (r: unknown) =>
  blocks(r)
    .filter((c) => c.type === 'text')
    .slice(1)
    .map((c) => c.text);
const images = (r: unknown) => blocks(r).filter((c): c is ImageBlock => c.type === 'image');

const TASK = 'сверстай лендинг курса';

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

const gif = (width: number, height: number): Buffer => {
  const data = Buffer.alloc(26);
  data.write('GIF89a', 0, 'latin1');
  data.writeUInt16LE(width, 6);
  data.writeUInt16LE(height, 8);
  return data;
};

interface Fixture {
  data: Buffer;
  name: string;
  caption: string | null;
}

const pngFixture = (name: string, caption: string | null = null, pad = 0): Fixture => ({
  data: png(320, 240, pad),
  name,
  caption,
});

async function session(env: Record<string, string> = {}): Promise<Session> {
  const config = testConfig({ SEED_DEMO: 'false', ...env });
  const ai = new FakeAi(config.EMBED_DIM);
  const core = createCore({
    config,
    log: createLogger('silent', 't'),
    ai,
    dataDir: mkdtempSync(join(tmpdir(), 'pm-mcp-img-')),
  });
  await core.bootstrap({ owner: true });
  const server = buildMcpServer(core);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '0.0.0' });
  await Promise.all([
    server.connect(serverTransport, { client: 'bearer' }),
    client.connect(clientTransport),
  ]);
  return {
    core,
    ai,
    client,
    close: async () => {
      await client.close();
      await core.qdrant.deleteCollection(config.QDRANT_COLLECTION);
      await core.qdrant.deleteCollection(config.QDRANT_FOLDERS_COLLECTION);
    },
  };
}

async function rule(core: Core, ai: FakeAi, statement: string): Promise<string> {
  ai.script(statement, {
    statement,
    polarity: 'like',
    folder_path: ['Дизайн', 'Люблю'],
    domain: 'design',
    tags: ['референсы'],
  });
  const saved = await core.prefs.save({ text: statement, source: 'text' });
  return saved.preference?.id as string;
}

async function attach(core: Core, ruleId: string, fixtures: Fixture[]): Promise<void> {
  for (const fixture of fixtures) {
    await core.attachments.add(
      ruleId,
      [{ data: fixture.data, name: fixture.name }],
      fixture.caption,
    );
  }
}

async function bytesOf(core: Core, ruleId: string): Promise<string[]> {
  const { attachments } = await core.prefs.get(ruleId);
  return attachments.map((attachment) =>
    readFileSync(core.attachments.filePath(ruleId, attachment)).toString('base64'),
  );
}

describe('images in get_context_for_task', () => {
  it('attaches each image as a block with its label, mimeType and file bytes', async () => {
    const s = await session();
    try {
      s.ai.tasks.set(TASK, { domains: ['design'], project: null, applies_to: [] });
      const id = await rule(s.core, s.ai, 'Лендинг: тёмный фон и лаймовый акцент');
      await attach(s.core, id, [
        pngFixture('hero.png', 'hero'),
        { data: jpeg(320, 240), name: 'carousel.jpg', caption: 'карусель' },
        { data: gif(64, 48), name: 'anim.gif', caption: null },
      ]);
      const result = await s.client.callTool({
        name: 'get_context_for_task',
        arguments: { task: TASK },
      });
      const content = blocks(result);
      expect(content[0]?.type).toBe('text');
      expect(content.slice(1).map((c) => c.type)).toEqual([
        'text',
        'image',
        'text',
        'image',
        'text',
        'image',
      ]);
      const found = images(result);
      expect(found.map((c) => c.mimeType)).toEqual(['image/png', 'image/jpeg', 'image/gif']);
      expect(found.map((c) => c.data)).toEqual(await bytesOf(s.core, id));
      expect(labels(result)).toEqual([
        `Референс 1 из 3 к правилу ${id} «Лендинг: тёмный фон и лаймовый акцент»: hero`,
        `Референс 2 из 3 к правилу ${id} «Лендинг: тёмный фон и лаймовый акцент»: карусель`,
        `Референс 3 из 3 к правилу ${id} «Лендинг: тёмный фон и лаймовый акцент»: без подписи`,
      ]);
      expect(text(result)).toContain('референсы: 3');
      expect(text(result)).toContain(`get_preference_images(${id})`);
    } finally {
      await s.close();
    }
  });

  it('include_images: false leaves the text only, with the refs line', async () => {
    const s = await session();
    try {
      s.ai.tasks.set(TASK, { domains: ['design'], project: null, applies_to: [] });
      const id = await rule(s.core, s.ai, 'Лендинг: bento-сетка карточек');
      await attach(s.core, id, [pngFixture('a.png', 'hero')]);
      const result = await s.client.callTool({
        name: 'get_context_for_task',
        arguments: { task: TASK, include_images: false },
      });
      expect(images(result)).toHaveLength(0);
      expect(text(result)).toContain('референсы: 1');
    } finally {
      await s.close();
    }
  });

  it('keeps MCP_MAX_IMAGES and lists the rest as not attached', async () => {
    const s = await session({ MCP_MAX_IMAGES: '2' });
    try {
      s.ai.tasks.set(TASK, { domains: ['design'], project: null, applies_to: [] });
      const id = await rule(s.core, s.ai, 'Лендинг: крупные скруглённые углы');
      await attach(s.core, id, [
        pngFixture('a.png', 'hero'),
        pngFixture('b.png', 'карусель'),
        pngFixture('c.png', null),
      ]);
      const result = await s.client.callTool({
        name: 'get_context_for_task',
        arguments: { task: TASK },
      });
      expect(images(result)).toHaveLength(2);
      expect(labels(result)).toEqual([
        `Референс 1 из 3 к правилу ${id} «Лендинг: крупные скруглённые углы»: hero`,
        `Референс 2 из 3 к правилу ${id} «Лендинг: крупные скруглённые углы»: карусель`,
      ]);
      expect(text(result)).toContain(
        `Не приложено по лимиту: 1 — запросите get_preference_images(${id})`,
      );
    } finally {
      await s.close();
    }
  });

  it('keeps MCP_MAX_IMAGES_MB and counts raw bytes from the payload', async () => {
    const fourMb = 4 * 1024 * 1024;
    const s = await session({ MCP_MAX_IMAGES_MB: '6', ATTACH_MAX_MB: '10' });
    try {
      s.ai.tasks.set(TASK, { domains: ['design'], project: null, applies_to: [] });
      const id = await rule(s.core, s.ai, 'Лендинг: мягкие тени и воздух');
      await attach(s.core, id, [
        pngFixture('big-1.png', 'первая', fourMb),
        pngFixture('big-2.png', 'вторая', fourMb),
      ]);
      const result = await s.client.callTool({
        name: 'get_context_for_task',
        arguments: { task: TASK },
      });
      const found = images(result);
      expect(found).toHaveLength(1);
      expect(found[0]?.data).toEqual((await bytesOf(s.core, id))[0]);
      expect(text(result)).toContain(
        `Не приложено по лимиту: 1 — запросите get_preference_images(${id})`,
      );
    } finally {
      await s.close();
    }
  });

  it('attaches the images in the order the rules are ranked in the text', async () => {
    const s = await session();
    try {
      s.ai.tasks.set(TASK, { domains: ['design'], project: null, applies_to: [] });
      const first = 'Лендинг: тёмный фон и лаймовый акцент';
      const second = 'Лендинг: bento-сетка карточек';
      const firstId = await rule(s.core, s.ai, first);
      await attach(s.core, firstId, [pngFixture('first.png', 'первая')]);
      const secondId = await rule(s.core, s.ai, second);
      await attach(s.core, secondId, [pngFixture('second.png', 'вторая')]);
      const result = await s.client.callTool({
        name: 'get_context_for_task',
        arguments: { task: TASK },
      });
      const out = text(result);
      const ranked = [first, second].sort((a, b) => out.indexOf(a) - out.indexOf(b));
      const order = labels(result).map((label) => (label?.includes(first) ? first : second));
      expect(order).toEqual(ranked);
    } finally {
      await s.close();
    }
  });
});

describe('images in get_preferences and get_folder', () => {
  it('get_preferences has no images by default and attaches them with include_images', async () => {
    const s = await session();
    try {
      const id = await rule(s.core, s.ai, 'Лендинг: контрастные акценты');
      await attach(s.core, id, [pngFixture('accent.png', 'акцент')]);
      const plain = await s.client.callTool({
        name: 'get_preferences',
        arguments: { query: 'лендинг' },
      });
      expect(images(plain)).toHaveLength(0);
      expect(text(plain)).toContain('референсы: 1');
      const full = await s.client.callTool({
        name: 'get_preferences',
        arguments: { query: 'лендинг', include_images: true },
      });
      expect(images(full)).toHaveLength(1);
      expect(images(full)[0]?.data).toEqual((await bytesOf(s.core, id))[0]);
    } finally {
      await s.close();
    }
  });

  it('get_folder has no images by default and attaches them with include_images', async () => {
    const s = await session();
    try {
      const id = await rule(s.core, s.ai, 'Лендинг: широкие поля');
      await attach(s.core, id, [pngFixture('margins.png', 'поля')]);
      const plain = await s.client.callTool({
        name: 'get_folder',
        arguments: { path: 'Дизайн' },
      });
      expect(images(plain)).toHaveLength(0);
      expect(text(plain)).toContain('референсы: 1');
      const full = await s.client.callTool({
        name: 'get_folder',
        arguments: { path: 'Дизайн', include_images: true },
      });
      expect(images(full)).toHaveLength(1);
      expect(images(full)[0]?.data).toEqual((await bytesOf(s.core, id))[0]);
    } finally {
      await s.close();
    }
  });
});

describe('get_preference_images', () => {
  const ruleWithThree = async (s: Session) => {
    const id = await rule(s.core, s.ai, 'Лендинг: тёмный фон и лаймовый акцент');
    await attach(s.core, id, [
      pngFixture('hero.png', 'hero'),
      { data: jpeg(320, 240), name: 'carousel.jpg', caption: null },
      { data: gif(64, 48), name: 'anim.gif', caption: 'анимация' },
    ]);
    return id;
  };

  it('returns every image of the rule in attachment order', async () => {
    const s = await session();
    try {
      const id = await ruleWithThree(s);
      const result = await s.client.callTool({
        name: 'get_preference_images',
        arguments: { rule_id: id },
      });
      const found = images(result);
      expect(found.map((c) => c.mimeType)).toEqual(['image/png', 'image/jpeg', 'image/gif']);
      expect(found.map((c) => c.data)).toEqual(await bytesOf(s.core, id));
      expect(labels(result)).toEqual([
        `Референс 1 из 3 к правилу ${id} «Лендинг: тёмный фон и лаймовый акцент»: hero`,
        `Референс 2 из 3 к правилу ${id} «Лендинг: тёмный фон и лаймовый акцент»: без подписи`,
        `Референс 3 из 3 к правилу ${id} «Лендинг: тёмный фон и лаймовый акцент»: анимация`,
      ]);
      expect(text(result)).toContain(`Правило «Лендинг: тёмный фон и лаймовый акцент» · id: ${id}`);
      expect(text(result)).toContain('референсы: 3');
    } finally {
      await s.close();
    }
  });

  it('image_ids narrows the selection and renumbers the label', async () => {
    const s = await session();
    try {
      const id = await ruleWithThree(s);
      const { attachments } = await s.core.prefs.get(id);
      const second = attachments[1] as Attachment;
      const result = await s.client.callTool({
        name: 'get_preference_images',
        arguments: { rule_id: id, image_ids: [second.id] },
      });
      expect(images(result)).toHaveLength(1);
      expect(labels(result)[0]).toContain('Референс 1 из 1');
      expect(images(result)[0]?.data).toEqual((await bytesOf(s.core, id))[1]);
    } finally {
      await s.close();
    }
  });

  it('max_images caps the number of blocks', async () => {
    const s = await session();
    try {
      const id = await ruleWithThree(s);
      const result = await s.client.callTool({
        name: 'get_preference_images',
        arguments: { rule_id: id, max_images: 2 },
      });
      expect(images(result)).toHaveLength(2);
    } finally {
      await s.close();
    }
  });

  it('answers with text for an unknown rule and for a rule without references', async () => {
    const s = await session();
    try {
      const unknown = '00000000-0000-4000-8000-000000000000';
      const missing = await s.client.callTool({
        name: 'get_preference_images',
        arguments: { rule_id: unknown },
      });
      expect(text(missing)).toBe(`Правило ${unknown} не найдено`);
      expect(images(missing)).toHaveLength(0);
      expect(isError(missing)).toBe(false);
      const bare = await rule(s.core, s.ai, 'Лендинг: без картинок вообще');
      const empty = await s.client.callTool({
        name: 'get_preference_images',
        arguments: { rule_id: bare },
      });
      expect(text(empty)).toBe('У правила нет референсов');
      expect(images(empty)).toHaveLength(0);
      expect(isError(empty)).toBe(false);
    } finally {
      await s.close();
    }
  });

  it('marks a missing file in the text and still returns the other images', async () => {
    const s = await session();
    try {
      const id = await ruleWithThree(s);
      const { attachments } = await s.core.prefs.get(id);
      const second = attachments[1] as Attachment;
      await rm(s.core.attachments.filePath(id, second), { force: true });
      const result = await s.client.callTool({
        name: 'get_preference_images',
        arguments: { rule_id: id },
      });
      expect(images(result)).toHaveLength(2);
      expect(text(result)).toContain(`картинка недоступна: ${second.id}`);
      expect(isError(result)).toBe(false);
    } finally {
      await s.close();
    }
  });

  it('is available with MCP_ALLOW_WRITE=false', async () => {
    const s = await session({ MCP_ALLOW_WRITE: 'false' });
    try {
      const id = await ruleWithThree(s);
      const { tools } = await s.client.listTools();
      const names = tools.map((tool) => tool.name);
      expect(names).toContain('get_preference_images');
      expect(names).not.toContain('add_preference');
      const result = await s.client.callTool({
        name: 'get_preference_images',
        arguments: { rule_id: id },
      });
      expect(images(result)).toHaveLength(3);
    } finally {
      await s.close();
    }
  });
});

describe('MCP_IMAGES_ENABLED=false', () => {
  it('sends no image blocks and explains the switch in get_preference_images', async () => {
    const s = await session({ MCP_IMAGES_ENABLED: 'false' });
    try {
      s.ai.tasks.set(TASK, { domains: ['design'], project: null, applies_to: [] });
      const id = await rule(s.core, s.ai, 'Лендинг: тёмный фон и лаймовый акцент');
      await attach(s.core, id, [pngFixture('a.png', 'hero'), pngFixture('b.png', 'карусель')]);
      const context = await s.client.callTool({
        name: 'get_context_for_task',
        arguments: { task: TASK },
      });
      expect(images(context)).toHaveLength(0);
      expect(text(context)).toContain('референсы: 2');
      const direct = await s.client.callTool({
        name: 'get_preference_images',
        arguments: { rule_id: id },
      });
      expect(images(direct)).toHaveLength(0);
      expect(text(direct)).toContain('Выдача картинок выключена (MCP_IMAGES_ENABLED=false)');
      expect(isError(direct)).toBe(false);
    } finally {
      await s.close();
    }
  });
});
