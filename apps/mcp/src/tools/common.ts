/** Общее для инструментов MCP: тип сервера, журнал вызова (имя, длительность, число результатов — без аргументов и секретов), схемы, блоки image. */
import { imageContent, type Content, type ContentResult, type FastMCP } from 'fastmcp';
import { z } from 'zod';
import type { Core } from '@preference-memory/core';
import type { McpAuth } from '../auth.js';

export type Server = FastMCP<McpAuth>;

export const csvList = z.array(z.string().min(1).max(60)).max(20);
export const topK = z.number().int().min(1).max(100).optional();

export interface ToolImage {
  /** текстовая метка перед блоком image */
  label: string;
  /** путь файла на общем томе data */
  path: string;
  /** что написать вместо блока, если файл не читается */
  unavailable: string;
}

export interface ToolOutput {
  text: string;
  count: number;
  images?: ToolImage[];
}

async function imageBlock(image: ToolImage): Promise<Content> {
  try {
    return await imageContent({ path: image.path });
  } catch {
    return { type: 'text', text: image.unavailable };
  }
}

export function logged<A>(core: Core, tool: string, fn: (args: A) => Promise<ToolOutput>) {
  return async (args: A): Promise<ContentResult> => {
    const started = Date.now();
    try {
      const { text, count, images = [] } = await fn(args);
      const content: Content[] = [{ type: 'text', text }];
      let attached = 0;
      for (const image of images) {
        content.push({ type: 'text', text: image.label });
        const block = await imageBlock(image);
        if (block.type === 'image') attached += 1;
        content.push(block);
      }
      core.log.info(
        { tool, ms: Date.now() - started, results: count, images: attached },
        'mcp tool call',
      );
      return { content };
    } catch (err) {
      core.log.warn(
        { tool, ms: Date.now() - started, error: (err as Error).message },
        'mcp tool failed',
      );
      throw err;
    }
  };
}
