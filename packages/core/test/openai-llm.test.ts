import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OpenAiProvider } from '../src/ai/openai.js';
import type { EnrichInput } from '../src/ai/provider.js';
import { loadConfig } from '../src/env.js';
import { createLogger } from '../src/logger.js';
import { EnrichmentError, normalizeEnrichment } from '../src/preferences/normalize.js';

interface CapturedRequest {
  url: string;
  authorization: string;
  body: {
    model: string;
    messages: { role: string; content: string }[];
    response_format?: { type: string };
  };
}

const baseEnv = {
  OPENAI_API_KEY: 'sk-openai',
  OPENAI_BASE_URL: 'http://127.0.0.1:1/v1',
  OPENAI_LLM_MODEL: 'openai/gpt-4o-mini-2024-07-18',
  MCP_TOKEN: 'test-token-0123456789abcdef',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'correct horse battery',
  LOG_LEVEL: 'silent',
};

const enrichInput: EnrichInput = {
  text: 'люблю короткие ответы',
  folderTree: [],
  similarFolders: [],
  knownDomains: ['communication'],
  projects: [],
  knownTargets: [],
};

const enrichment = {
  kind: 'preference',
  statement: 'Короткие ответы',
  details: null,
  polarity: 'like',
  folder_path: ['Общение', 'Люблю'],
  domain: 'communication',
  project: null,
  applies_to: [],
  tags: ['ответы'],
  conditions: [],
  level: 'default',
  why: null,
  example_good: null,
  example_bad: null,
  language: 'ru',
};

describe('OpenAiProvider LLM client', () => {
  let server: Server;
  let llmBaseUrl: string;
  let requests: CapturedRequest[] = [];
  let replyStatus = 200;
  let replyContent = '';

  beforeAll(async () => {
    server = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
      });
      req.on('end', () => {
        requests.push({
          url: req.url ?? '',
          authorization: req.headers.authorization ?? '',
          body: JSON.parse(raw) as CapturedRequest['body'],
        });
        res.writeHead(replyStatus, { 'content-type': 'application/json' });
        if (replyStatus !== 200) {
          res.end(
            JSON.stringify({ error: { message: 'invalid key', type: 'invalid_request_error' } }),
          );
          return;
        }
        res.end(
          JSON.stringify({
            id: 'chatcmpl-test',
            object: 'chat.completion',
            created: 0,
            model: 'test',
            choices: [
              {
                index: 0,
                message: { role: 'assistant', content: replyContent },
                finish_reason: 'stop',
              },
            ],
            usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
          }),
        );
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    llmBaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  });

  beforeEach(() => {
    requests = [];
    replyStatus = 200;
    replyContent = JSON.stringify(enrichment);
  });

  const provider = (overrides: Record<string, string>) =>
    new OpenAiProvider(
      loadConfig({
        ...baseEnv,
        LLM_BASE_URL: llmBaseUrl,
        LLM_API_KEY: 'strata-key',
        LLM_MODEL: 'qwen4-35b-a3b-gsq-rco-iq3_xxs-abliterated',
        ...overrides,
      }),
      createLogger('silent', 'test'),
    );

  it('sends chat requests to LLM_BASE_URL with LLM_API_KEY, never the OpenAI key', async () => {
    const raw = await provider({}).enrich(enrichInput);

    expect(raw).toEqual(enrichment);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      url: '/v1/chat/completions',
      authorization: 'Bearer strata-key',
      body: { model: 'qwen4-35b-a3b-gsq-rco-iq3_xxs-abliterated' },
    });
    expect(requests[0]?.authorization).not.toBe('Bearer sk-openai');
    expect(requests[0]?.body.response_format?.type).toBe('json_schema');
  });

  it('empty LLM_* keeps the OpenAI endpoint, key and model', async () => {
    const raw = await provider({
      OPENAI_BASE_URL: llmBaseUrl,
      LLM_BASE_URL: '',
      LLM_API_KEY: '',
      LLM_MODEL: '',
    }).enrich(enrichInput);

    expect(raw).toEqual(enrichment);
    expect(requests[0]).toMatchObject({
      url: '/v1/chat/completions',
      authorization: 'Bearer sk-openai',
      body: { model: 'openai/gpt-4o-mini-2024-07-18' },
    });
  });

  it('parses a dirty answer: think blocks and markdown fences, then zod validation passes', async () => {
    replyContent = `…\nВот JSON:\n\`\`\`json\n${JSON.stringify(enrichment)}\n\`\`\``;
    const raw = await provider({}).enrich(enrichInput);

    expect(raw).toEqual(enrichment);
    const normalized = normalizeEnrichment(raw);
    expect(normalized.statement).toBe('Короткие ответы');
    expect(normalized.folder_path).toEqual(['Общение', 'Люблю']);
  });

  it('parses a dirty conflict decision too', async () => {
    replyContent = `\`\`\`\n{"decision":"new","target_id":null,"reason":"похожих нет"}\n\`\`\``;
    const decision = await provider({}).decideConflict(
      {
        statement: 'Короткие ответы',
        details: null,
        polarity: 'like',
        constraints: [],
        raw_text: 'люблю короткие ответы',
      },
      [],
    );
    expect(decision).toEqual({ decision: 'new', target_id: null, reason: 'похожих нет' });
  });

  it('invalid JSON → clear EnrichmentError, no silent fallback', async () => {
    replyContent = '…не дописал';
    await expect(provider({}).enrich(enrichInput)).rejects.toThrow(EnrichmentError);
    await expect(provider({}).enrich(enrichInput)).rejects.toThrow(/невалидный JSON \(enrich\)/);
  });

  it('unreachable server → clear EnrichmentError naming LLM_BASE_URL', async () => {
    const p = provider({ LLM_BASE_URL: 'http://127.0.0.1:1/v1' });
    await expect(p.enrich(enrichInput)).rejects.toThrow(/LLM-сервер недоступен \(enrich\)/);
  });

  it('rejected key → clear EnrichmentError about LLM_API_KEY', async () => {
    replyStatus = 401;
    await expect(provider({}).enrich(enrichInput)).rejects.toThrow(/отклонил API-ключ \(enrich\)/);
  });
});
