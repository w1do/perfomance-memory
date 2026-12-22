import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OpenAiProvider } from '../src/ai/openai.js';
import { loadConfig } from '../src/env.js';
import { createLogger } from '../src/logger.js';

interface CapturedRequest {
  url: string;
  authorization: string;
  body: { model: string; input: string[]; dimensions?: number };
}

const baseEnv = {
  OPENAI_API_KEY: 'sk-openai',
  OPENAI_BASE_URL: 'http://127.0.0.1:1/v1',
  MCP_TOKEN: 'test-token-0123456789abcdef',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'correct horse battery',
  LOG_LEVEL: 'silent',
};

describe('OpenAiProvider embeddings client', () => {
  let server: Server;
  let embedBaseUrl: string;
  let requests: CapturedRequest[] = [];

  beforeAll(async () => {
    server = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        const body = JSON.parse(raw) as CapturedRequest['body'];
        requests.push({
          url: req.url ?? '',
          authorization: req.headers.authorization ?? '',
          body,
        });
        const dim = body.dimensions ?? 1536;
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            object: 'list',
            data: [
              {
                object: 'embedding',
                index: 0,
                embedding: Array.from({ length: dim }, () => 0.1),
              },
            ],
            model: body.model,
            usage: { prompt_tokens: 1, total_tokens: 1 },
          }),
        );
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    embedBaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  });

  beforeEach(() => {
    requests = [];
  });

  const provider = (overrides: Record<string, string>) =>
    new OpenAiProvider(
      loadConfig({
        ...baseEnv,
        EMBED_BASE_URL: embedBaseUrl,
        EMBED_API_KEY: 'ollama-key',
        EMBED_MODEL: 'qwen3-embedding:8b',
        ...overrides,
      }),
      createLogger('silent', 'test'),
    );

  it('sends qwen3-embedding requests to EMBED_BASE_URL with EMBED_API_KEY and dimensions', async () => {
    const vectors = await provider({}).embed(['проверка']);

    expect(vectors).toHaveLength(1);
    expect(vectors[0]).toHaveLength(1536);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      url: '/v1/embeddings',
      authorization: 'Bearer ollama-key',
      body: { model: 'qwen3-embedding:8b', input: ['проверка'], dimensions: 1536 },
    });
  });

  it('omits dimensions for legacy text-embedding-ada-002', async () => {
    const vectors = await provider({ EMBED_MODEL: 'text-embedding-ada-002' }).embed(['проверка']);

    expect(vectors[0]).toHaveLength(1536);
    expect(requests[0]?.body.model).toBe('text-embedding-ada-002');
    expect(requests[0]?.body).not.toHaveProperty('dimensions');
  });
});
