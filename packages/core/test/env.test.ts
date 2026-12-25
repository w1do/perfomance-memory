import { describe, expect, it } from 'vitest';
import { EnvError, loadConfig } from '../src/env.js';

const base = {
  OPENAI_API_KEY: 'sk-test',
  MCP_TOKEN: 'a-long-enough-token-123',
  ADMIN_EMAIL: 'admin@example.com',
  ADMIN_PASSWORD: 'secret-pass',
};

describe('env validation', () => {
  it('applies defaults for optional variables', () => {
    const c = loadConfig(base);
    expect(c.OPENAI_LLM_MODEL).toBe('gpt-5.5');
    expect(c.EMBED_DIM).toBe(1536);
    expect(c.MCP_ALLOW_WRITE).toBe(true);
    expect(c.SEED_DEMO).toBe(false);
    expect(c.CONFLICT_SCORE).toBe(0.8);
    expect(c.PUBLIC_URL).toBe('http://localhost:3000');
  });

  it('embedding provider falls back to OPENAI_* and can be overridden', () => {
    const fallback = loadConfig({
      ...base,
      OPENAI_BASE_URL: 'https://polza.ai/api/v1',
      OPENAI_EMBED_MODEL: 'openai/text-embedding-3-small',
    });
    expect(fallback.EMBED_BASE_URL).toBe('https://polza.ai/api/v1');
    expect(fallback.EMBED_API_KEY).toBe('sk-test');
    expect(fallback.EMBED_MODEL).toBe('openai/text-embedding-3-small');

    const custom = loadConfig({
      ...base,
      OPENAI_BASE_URL: 'https://polza.ai/api/v1',
      OPENAI_EMBED_MODEL: 'openai/text-embedding-3-small',
      EMBED_BASE_URL: 'http://host.docker.internal:11434/v1',
      EMBED_API_KEY: 'ollama',
      EMBED_MODEL: 'qwen3-embedding:8b',
    });
    expect(custom).toMatchObject({
      EMBED_BASE_URL: 'http://host.docker.internal:11434/v1',
      EMBED_API_KEY: 'ollama',
      EMBED_MODEL: 'qwen3-embedding:8b',
      OPENAI_BASE_URL: 'https://polza.ai/api/v1',
      OPENAI_EMBED_MODEL: 'openai/text-embedding-3-small',
    });
  });

  it('rejects an invalid EMBED_BASE_URL', () => {
    expect(() => loadConfig({ ...base, EMBED_BASE_URL: 'not a url' })).toThrow(
      /EMBED_BASE_URL — должно быть адресом/,
    );
  });

  it('llm provider falls back to OPENAI_* and can be overridden', () => {
    const fallback = loadConfig({
      ...base,
      OPENAI_BASE_URL: 'https://polza.ai/api/v1',
      OPENAI_LLM_MODEL: 'openai/gpt-4o-mini-2024-07-18',
    });
    expect(fallback.LLM_BASE_URL).toBe('https://polza.ai/api/v1');
    expect(fallback.LLM_API_KEY).toBe('sk-test');
    expect(fallback.LLM_MODEL).toBe('openai/gpt-4o-mini-2024-07-18');

    const custom = loadConfig({
      ...base,
      OPENAI_BASE_URL: 'https://polza.ai/api/v1',
      LLM_BASE_URL: 'http://host.docker.internal:18500/v1',
      LLM_API_KEY: 'strata-key',
      LLM_MODEL: 'qwen4-35b-a3b-gsq-rco-iq3_xxs-abliterated',
    });
    expect(custom).toMatchObject({
      LLM_BASE_URL: 'http://host.docker.internal:18500/v1',
      LLM_API_KEY: 'strata-key',
      LLM_MODEL: 'qwen4-35b-a3b-gsq-rco-iq3_xxs-abliterated',
      OPENAI_BASE_URL: 'https://polza.ai/api/v1',
    });
  });

  it('custom LLM_BASE_URL never receives the OPENAI_API_KEY', () => {
    const c = loadConfig({
      ...base,
      OPENAI_BASE_URL: 'https://polza.ai/api/v1',
      LLM_BASE_URL: 'https://strata.example.com/v1',
    });
    expect(c.LLM_API_KEY).not.toBe('sk-test');
    expect(c.LLM_API_KEY.length).toBeGreaterThan(0);
    // STT and embeddings keep the OpenAI key on their own endpoints
    expect(c.OPENAI_API_KEY).toBe('sk-test');
    expect(c.EMBED_API_KEY).toBe('sk-test');
  });

  it('rejects an invalid LLM_BASE_URL', () => {
    expect(() => loadConfig({ ...base, LLM_BASE_URL: 'not a url' })).toThrow(
      /LLM_BASE_URL — должно быть адресом/,
    );
  });

  it('empty OPENAI_API_KEY → clear one-line error naming the variable', () => {
    expect(() => loadConfig({ ...base, OPENAI_API_KEY: '' })).toThrow(EnvError);
    try {
      loadConfig({ ...base, OPENAI_API_KEY: '   ' });
    } catch (e) {
      const err = e as EnvError;
      expect(err.variables).toEqual(['OPENAI_API_KEY']);
      expect(err.message).toContain('OPENAI_API_KEY');
      expect(err.message).toContain('заполните');
      expect(err.message.split('\n')).toHaveLength(1);
    }
  });

  it('empty MCP_TOKEN → error naming MCP_TOKEN', () => {
    try {
      loadConfig({ ...base, MCP_TOKEN: '' });
      expect.fail('should throw');
    } catch (e) {
      expect((e as EnvError).variables).toEqual(['MCP_TOKEN']);
      expect((e as EnvError).message).toContain('MCP_TOKEN');
    }
  });

  it('compose keeps "KEY=   # comment" as "# comment" — treated as empty', () => {
    try {
      loadConfig({ ...base, MCP_TOKEN: '# обязательно; Bearer-токен' });
      expect.fail('should throw');
    } catch (e) {
      expect((e as EnvError).variables).toEqual(['MCP_TOKEN']);
    }
  });

  it('missing both required → both named', () => {
    try {
      loadConfig({});
      expect.fail('should throw');
    } catch (e) {
      expect((e as EnvError).variables.sort()).toEqual([
        'ADMIN_EMAIL',
        'ADMIN_PASSWORD',
        'MCP_TOKEN',
        'OPENAI_API_KEY',
      ]);
    }
  });

  it('rejects invalid numbers and urls without echoing secrets', () => {
    try {
      loadConfig({ ...base, EMBED_DIM: 'abc', QDRANT_URL: 'not a url', CONFLICT_SCORE: '2' });
      expect.fail('should throw');
    } catch (e) {
      const err = e as EnvError;
      expect(err.variables.sort()).toEqual(['CONFLICT_SCORE', 'EMBED_DIM', 'QDRANT_URL']);
      expect(err.message).not.toContain('sk-test');
    }
  });

  it('admin login is required: empty, invalid email or short password → clear errors', () => {
    try {
      loadConfig({ ...base, ADMIN_EMAIL: '', ADMIN_PASSWORD: '' });
      expect.fail('should throw');
    } catch (e) {
      expect((e as EnvError).variables.sort()).toEqual(['ADMIN_EMAIL', 'ADMIN_PASSWORD']);
      expect((e as EnvError).message).toContain('email для входа');
    }
    expect(() => loadConfig({ ...base, ADMIN_EMAIL: 'admin' })).toThrow(
      /ADMIN_EMAIL — должно быть email/,
    );
    expect(() => loadConfig({ ...base, ADMIN_PASSWORD: 'short' })).toThrow(
      /ADMIN_PASSWORD — слишком короткий/,
    );
  });

  it('optional public links: empty is allowed, garbage is rejected', () => {
    expect(loadConfig(base).TELEGRAM_URL).toBe('');
    expect(loadConfig({ ...base, CONTACT_URL: 'https://t.me/x' }).CONTACT_URL).toBe(
      'https://t.me/x',
    );
    expect(() => loadConfig({ ...base, STUDIO_URL: 'w1do' })).toThrow(/STUDIO_URL/);
  });

  it('parses booleans and trims values', () => {
    const c = loadConfig({
      ...base,
      MCP_ALLOW_WRITE: 'false',
      SEED_DEMO: ' true ',
      PUBLIC_URL: 'https://x.ru/',
    });
    expect(c.MCP_ALLOW_WRITE).toBe(false);
    expect(c.SEED_DEMO).toBe(true);
    expect(c.PUBLIC_URL).toBe('https://x.ru');
  });

  it('attachment limits come from .env with defaults 8/5/true/6/6', () => {
    const c = loadConfig(base);
    expect(c.ATTACH_MAX_PER_RULE).toBe(8);
    expect(c.ATTACH_MAX_MB).toBe(5);
    expect(c.MCP_IMAGES_ENABLED).toBe(true);
    expect(c.MCP_MAX_IMAGES).toBe(6);
    expect(c.MCP_MAX_IMAGES_MB).toBe(6);
    const custom = loadConfig({
      ...base,
      ATTACH_MAX_PER_RULE: '3',
      ATTACH_MAX_MB: '2',
      MCP_IMAGES_ENABLED: 'false',
      MCP_MAX_IMAGES: '4',
      MCP_MAX_IMAGES_MB: '8',
    });
    expect(custom).toMatchObject({
      ATTACH_MAX_PER_RULE: 3,
      ATTACH_MAX_MB: 2,
      MCP_IMAGES_ENABLED: false,
      MCP_MAX_IMAGES: 4,
      MCP_MAX_IMAGES_MB: 8,
    });
  });

  it('rejects ATTACH_MAX_PER_RULE=0, ATTACH_MAX_MB=51 and MCP_MAX_IMAGES=0', () => {
    expect(() => loadConfig({ ...base, ATTACH_MAX_PER_RULE: '0' })).toThrow(
      /ATTACH_MAX_PER_RULE — должно быть не меньше 1/,
    );
    expect(() => loadConfig({ ...base, ATTACH_MAX_MB: '51' })).toThrow(
      /ATTACH_MAX_MB — должно быть не больше 50/,
    );
    try {
      loadConfig({ ...base, MCP_MAX_IMAGES: '0', MCP_MAX_IMAGES_MB: '0' });
      expect.fail('should throw');
    } catch (e) {
      expect((e as EnvError).variables.sort()).toEqual(['MCP_MAX_IMAGES', 'MCP_MAX_IMAGES_MB']);
    }
    expect(() => loadConfig({ ...base, MCP_IMAGES_ENABLED: 'maybe' })).toThrow(
      /MCP_IMAGES_ENABLED — одно из: true, false, 1, 0, yes, no/,
    );
  });
});
