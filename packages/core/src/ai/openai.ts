import OpenAI, { toFile } from 'openai';
import type { Config } from '../env.js';
import type { Logger } from '../logger.js';
import { EnrichmentError } from '../preferences/normalize.js';
import {
  CONFLICT_SYSTEM,
  ENRICH_SYSTEM,
  TASK_SYSTEM,
  conflictUserMessage,
  enrichUserMessage,
  taskUserMessage,
} from './prompts.js';
import type {
  AiProvider,
  ConflictCandidate,
  ConflictDecision,
  ConflictInput,
  DuplicateCandidate,
  DuplicateGroups,
  EnrichInput,
  TaskContext,
} from './provider.js';
import { DUPLICATES_SYSTEM, duplicatesJsonSchema, duplicatesUserMessage } from './duplicates.js';
import { conflictJsonSchema, enrichmentJsonSchema, taskContextJsonSchema } from './schemas.js';

interface JsonSchemaFormat {
  name: string;
  strict: boolean;
  schema: Record<string, unknown>;
}

export class OpenAiProvider implements AiProvider {
  private readonly client: OpenAI;
  private readonly llmClient: OpenAI;
  private readonly embedClient: OpenAI;

  constructor(
    private readonly config: Config,
    private readonly log: Logger,
  ) {
    this.client = new OpenAI({
      apiKey: config.OPENAI_API_KEY,
      baseURL: config.OPENAI_BASE_URL,
      maxRetries: 2,
      timeout: 120_000,
    });
    // LLM may live on another provider (e.g. local Strata) while STT stays on OPENAI_BASE_URL.
    // A local reasoning model can think for minutes, so its timeout is longer than STT/embeddings.
    this.llmClient = new OpenAI({
      apiKey: config.LLM_API_KEY,
      baseURL: config.LLM_BASE_URL,
      maxRetries: 2,
      timeout: 300_000,
    });
    // Embeddings may live on another provider (e.g. local Ollama) while STT stays on OpenAI.
    this.embedClient = new OpenAI({
      apiKey: config.EMBED_API_KEY,
      baseURL: config.EMBED_BASE_URL,
      maxRetries: 2,
      timeout: 120_000,
    });
  }

  async transcribe(
    audio: Buffer,
    filename: string,
    mimeType: string,
    prompt?: string,
  ): Promise<string> {
    const started = Date.now();
    const file = await toFile(audio, filename, { type: mimeType });
    const res = await this.client.audio.transcriptions.create({
      file,
      model: this.config.OPENAI_STT_MODEL,
      language: this.config.STT_LANGUAGE,
      ...(prompt ? { prompt } : {}),
    });
    this.log.info({ op: 'stt', ms: Date.now() - started, bytes: audio.length }, 'transcribed');
    return res.text.trim();
  }

  private async json(
    op: string,
    system: string,
    user: string,
    format: JsonSchemaFormat,
  ): Promise<unknown> {
    const started = Date.now();
    const res = await this.llmClient.chat.completions
      .create({
        model: this.config.LLM_MODEL,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_schema', json_schema: format },
      })
      .catch((err: unknown) => {
        if (err instanceof OpenAI.APIConnectionError) {
          throw new EnrichmentError(
            `LLM-сервер недоступен (${op}): ${this.config.LLM_BASE_URL}. Проверьте LLM_BASE_URL в .env и что сервер запущен.`,
          );
        }
        if (err instanceof OpenAI.AuthenticationError) {
          throw new EnrichmentError(
            `LLM-сервер отклонил API-ключ (${op}). Заполните LLM_API_KEY в .env (если LLM_BASE_URL пуст — OPENAI_API_KEY).`,
          );
        }
        throw err;
      });
    const msg = res.choices[0]?.message;
    if (!msg?.content) {
      throw new EnrichmentError(
        `LLM не вернула ответ (${op})${msg?.refusal ? `: ${msg.refusal}` : ''}`,
      );
    }
    this.log.info({ op, ms: Date.now() - started, model: this.config.LLM_MODEL }, 'llm call');
    try {
      return JSON.parse(stripLlmWrappers(msg.content)) as unknown;
    } catch {
      throw new EnrichmentError(
        `LLM вернула невалидный JSON (${op}). Проверьте модель LLM_MODEL и её поддержку json_schema.`,
      );
    }
  }

  enrich(input: EnrichInput): Promise<unknown> {
    return this.json(
      'enrich',
      ENRICH_SYSTEM,
      enrichUserMessage(input),
      enrichmentJsonSchema as unknown as JsonSchemaFormat,
    );
  }

  async decideConflict(
    input: ConflictInput,
    candidates: ConflictCandidate[],
  ): Promise<ConflictDecision> {
    const raw = (await this.json(
      'conflict',
      CONFLICT_SYSTEM,
      conflictUserMessage(input, candidates),
      conflictJsonSchema as unknown as JsonSchemaFormat,
    )) as ConflictDecision;
    return raw;
  }

  async groupDuplicates(rules: DuplicateCandidate[]): Promise<DuplicateGroups> {
    return (await this.json(
      'duplicates',
      DUPLICATES_SYSTEM,
      duplicatesUserMessage(rules),
      duplicatesJsonSchema as unknown as JsonSchemaFormat,
    )) as DuplicateGroups;
  }

  async classifyTask(task: string, domains: string[], projects: string[]): Promise<TaskContext> {
    return (await this.json(
      'task_context',
      TASK_SYSTEM,
      taskUserMessage(task, domains, projects),
      taskContextJsonSchema as unknown as JsonSchemaFormat,
    )) as TaskContext;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const started = Date.now();
    const model = this.config.EMBED_MODEL;
    const res = await this.embedClient.embeddings.create({
      model,
      input: texts,
      // text-embedding-3 and Qwen3-Embedding (MRL) accept an output size; Qwen truncates 4096 → EMBED_DIM.
      // Legacy ada-002 has a fixed size and rejects the parameter.
      ...(supportsDimensions(model) ? { dimensions: this.config.EMBED_DIM } : {}),
    });
    const vectors = [...res.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
    const dim = vectors[0]?.length ?? 0;
    if (dim !== this.config.EMBED_DIM) {
      throw new Error(
        `Модель ${model} вернула вектор размерности ${dim}, а EMBED_DIM=${this.config.EMBED_DIM}. Исправьте EMBED_DIM в .env.`,
      );
    }
    this.log.debug({ op: 'embed', ms: Date.now() - started, n: texts.length }, 'embedded');
    return vectors;
  }
}

function supportsDimensions(model: string): boolean {
  return model.includes('text-embedding-3') || /qwen/i.test(model);
}

/** Local reasoning models may wrap the JSON in … blocks or markdown fences; strip before parsing. */
function stripLlmWrappers(content: string): string {
  let s = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) s = fenced[1].trim();
  return s;
}
