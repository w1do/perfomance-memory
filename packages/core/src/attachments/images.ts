/**
 * Выбор картинок под бюджеты ответа MCP: порядок правил и вложений сохраняется, не влезшее в лимиты уходит в
 * список «не приложено». Бюджет считается по `size` из payload — файлы не читаются.
 */
import type { Config } from '../env.js';
import type { Attachment, PreferencePayload } from '../types.js';

export interface ImageBudget {
  /** MCP_MAX_IMAGES — картинок в одном ответе */
  maxImages: number;
  /** MCP_MAX_IMAGES_MB в байтах — суммарный сырой размер картинок в одном ответе */
  maxBytes: number;
}

export interface SelectedImage {
  rule_id: string;
  /** заголовок правила — для текстовой метки блока image */
  statement: string;
  attachment: Attachment;
  /** 1..total внутри правила */
  index: number;
  total: number;
}

export interface SelectedImages {
  images: SelectedImage[];
  /** правило → сколько его картинок не влезло в бюджет */
  omitted: { rule_id: string; count: number }[];
}

export function budgetFrom(
  config: Pick<Config, 'MCP_MAX_IMAGES' | 'MCP_MAX_IMAGES_MB'>,
): ImageBudget {
  return {
    maxImages: config.MCP_MAX_IMAGES,
    maxBytes: config.MCP_MAX_IMAGES_MB * 1024 * 1024,
  };
}

export function selectImages(rules: PreferencePayload[], budget: ImageBudget): SelectedImages {
  const images: SelectedImage[] = [];
  const omitted = new Map<string, number>();
  let bytes = 0;
  for (const rule of rules) {
    rule.attachments.forEach((attachment, position) => {
      const fits = images.length < budget.maxImages && bytes + attachment.size <= budget.maxBytes;
      if (!fits) {
        omitted.set(rule.id, (omitted.get(rule.id) ?? 0) + 1);
        return;
      }
      bytes += attachment.size;
      images.push({
        rule_id: rule.id,
        statement: rule.statement,
        attachment,
        index: position + 1,
        total: rule.attachments.length,
      });
    });
  }
  return {
    images,
    omitted: [...omitted].map(([rule_id, count]) => ({ rule_id, count })),
  };
}
