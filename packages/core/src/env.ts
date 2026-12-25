import { z } from 'zod';
import {
  bool,
  int,
  num,
  optionalString,
  optionalUrl,
  required,
  trimmed,
  url,
} from './envFields.js';

const envObject = z.object({
  OPENAI_API_KEY: required('ключ OpenAI API'),
  OPENAI_BASE_URL: url('https://api.openai.com/v1'),
  OPENAI_STT_MODEL: optionalString('whisper-1'),
  OPENAI_LLM_MODEL: optionalString('gpt-5.5'),
  OPENAI_EMBED_MODEL: optionalString('text-embedding-3-small'),
  EMBED_BASE_URL: optionalString('')
    .pipe(z.union([z.literal(''), z.url({ error: 'должно быть адресом вида http(s)://…' })]))
    .describe('OpenAI-compatible embeddings endpoint; empty falls back to OPENAI_BASE_URL'),
  EMBED_API_KEY: optionalString('').describe(
    'API key for the embeddings endpoint; empty falls back to OPENAI_API_KEY',
  ),
  EMBED_MODEL: optionalString('').describe(
    'Embeddings model; empty falls back to OPENAI_EMBED_MODEL',
  ),
  EMBED_DIM: int(1536, 8, 8192),
  STT_LANGUAGE: optionalString('ru'),
  LLM_BASE_URL: optionalString('')
    .pipe(z.union([z.literal(''), z.url({ error: 'должно быть адресом вида http(s)://…' })]))
    .describe('OpenAI-compatible chat completions endpoint; empty falls back to OPENAI_BASE_URL'),
  LLM_API_KEY: optionalString('').describe(
    'API key for the LLM endpoint; with a custom LLM_BASE_URL the OPENAI_API_KEY is never sent there',
  ),
  LLM_MODEL: optionalString('').describe('Chat model; empty falls back to OPENAI_LLM_MODEL'),

  MCP_TOKEN: trimmed(
    z
      .string({ error: 'заполните (Bearer-токен для агентов)' })
      .min(1, 'заполните (Bearer-токен для агентов)')
      .min(16, 'слишком короткий: нужно не меньше 16 символов'),
  ),
  MCP_ALLOW_WRITE: bool(true),

  ADMIN_EMAIL: trimmed(
    z
      .string({ error: 'заполните (email для входа в веб-интерфейс)' })
      .min(1, 'заполните (email для входа в веб-интерфейс)')
      .pipe(z.email({ error: 'должно быть email-адресом' })),
  ),
  ADMIN_PASSWORD: trimmed(
    z
      .string({ error: 'заполните (пароль для входа в веб-интерфейс)' })
      .min(1, 'заполните (пароль для входа в веб-интерфейс)')
      .min(8, 'слишком короткий: нужно не меньше 8 символов'),
  ),
  PUBLIC_URL: url('http://localhost:3000').transform((v) => v.replace(/\/+$/, '')),
  WEB_PORT: int(3000, 1, 65535),

  QDRANT_URL: url('http://qdrant:6333'),
  QDRANT_API_KEY: optionalString(''),
  QDRANT_COLLECTION: optionalString('preferences').pipe(
    z.string().regex(/^[A-Za-z0-9_-]+$/, 'только латиница, цифры, _ и -'),
  ),
  QDRANT_FOLDERS_COLLECTION: optionalString('folders').pipe(
    z.string().regex(/^[A-Za-z0-9_-]+$/, 'только латиница, цифры, _ и -'),
  ),

  CONFLICT_SCORE: num(0.8, 0, 1),
  DUPLICATE_SCORE: num(0.6, 0, 1),
  SEARCH_TOP_K: int(10, 1, 100),
  MAX_AUDIO_MB: int(25, 1, 200),
  ATTACH_MAX_PER_RULE: int(8, 1, 20),
  ATTACH_MAX_MB: int(5, 1, 50),
  MCP_IMAGES_ENABLED: bool(true),
  MCP_MAX_IMAGES: int(6, 1, 20),
  MCP_MAX_IMAGES_MB: int(6, 1, 40),
  SEED_DEMO: bool(false),
  TELEGRAM_URL: optionalUrl(),
  CONTACT_URL: optionalUrl(),
  STUDIO_URL: optionalUrl(),
  YOUTUBE_URL: optionalUrl(),
  STUDIO_NAME: optionalString(''),
  BACKUP_INTERVAL_HOURS: int(24, 1, 168),
  BACKUP_KEEP: int(14, 1, 365),
  LOG_LEVEL: optionalString('info').pipe(
    z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'], {
      error: 'одно из: fatal, error, warn, info, debug, trace, silent',
    }),
  ),
});

/** Resolves the LLM and embedding providers: LLM_* and EMBED_* win, otherwise the OpenAI settings apply. */
export const envSchema = envObject.transform((c) => ({
  ...c,
  LLM_BASE_URL: c.LLM_BASE_URL || c.OPENAI_BASE_URL,
  // A custom LLM endpoint must never receive the OpenAI key: only LLM_API_KEY or a harmless placeholder.
  LLM_API_KEY: c.LLM_API_KEY || (c.LLM_BASE_URL ? 'local-llm' : c.OPENAI_API_KEY),
  LLM_MODEL: c.LLM_MODEL || c.OPENAI_LLM_MODEL,
  EMBED_BASE_URL: c.EMBED_BASE_URL || c.OPENAI_BASE_URL,
  EMBED_API_KEY: c.EMBED_API_KEY || c.OPENAI_API_KEY,
  EMBED_MODEL: c.EMBED_MODEL || c.OPENAI_EMBED_MODEL,
}));

export type Config = z.infer<typeof envSchema>;

export class EnvError extends Error {
  constructor(
    message: string,
    readonly variables: string[],
  ) {
    super(message);
    this.name = 'EnvError';
  }
}

/** Parses process env. Throws EnvError with a single human-readable line. Never echoes values. */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const result = envSchema.safeParse(env);
  if (result.success) return result.data;
  const problems = new Map<string, string>();
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? '?');
    if (!problems.has(key)) problems.set(key, issue.message);
  }
  const parts = [...problems].map(([key, msg]) => `${key} — ${msg}`);
  throw new EnvError(
    `Ошибка конфигурации .env: ${parts.join('; ')}. Исправьте файл .env и перезапустите: docker compose up -d`,
    [...problems.keys()],
  );
}

/** Loads config or prints the one-line error and exits the process. */
export function loadConfigOrExit(env: Record<string, string | undefined> = process.env): Config {
  try {
    return loadConfig(env);
  } catch (err) {
    if (err instanceof EnvError) {
      console.error(err.message);
      process.exit(1);
    }
    throw err;
  }
}
