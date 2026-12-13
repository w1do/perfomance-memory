/** Референсы правил в ответах MCP: выбор картинок под бюджеты core.selectImages, метки блоков image и инструмент get_preference_images. */
import { z } from 'zod';
import {
  attachmentsLine,
  budgetFrom,
  selectImages,
  type Core,
  type PreferencePayload,
  type SelectedImage,
} from '@preference-memory/core';
import { logged, type Server, type ToolImage } from './common.js';

export const IMAGES_DISABLED = 'Выдача картинок выключена (MCP_IMAGES_ENABLED=false)';

export interface RuleImages {
  images: ToolImage[];
  /** «Не приложено по лимиту» по правилам; пустая строка, если всё влезло */
  omitted: string;
}

function label(image: SelectedImage): string {
  const caption = image.attachment.caption ?? 'без подписи';
  return `Референс ${image.index} из ${image.total} к правилу ${image.rule_id} «${image.statement}»: ${caption}`;
}

function toToolImage(core: Core, image: SelectedImage): ToolImage {
  return {
    label: label(image),
    path: core.attachments.filePath(image.rule_id, image.attachment),
    unavailable: `картинка недоступна: ${image.attachment.id}`,
  };
}

/** Картинки правил в их порядке под MCP_MAX_IMAGES и MCP_MAX_IMAGES_MB; выключенная выдача даёт пустой ответ. */
export function ruleImages(core: Core, rules: PreferencePayload[], maxImages?: number): RuleImages {
  if (!core.config.MCP_IMAGES_ENABLED) return { images: [], omitted: '' };
  const budget = budgetFrom(core.config);
  const selected = selectImages(rules, {
    maxImages: Math.min(maxImages ?? budget.maxImages, budget.maxImages),
    maxBytes: budget.maxBytes,
  });
  return {
    images: selected.images.map((image) => toToolImage(core, image)),
    omitted: selected.omitted
      .map(
        (item) =>
          `Не приложено по лимиту: ${item.count} — запросите get_preference_images(${item.rule_id})`,
      )
      .join('\n'),
  };
}

export function registerImagesTool(server: Server, core: Core): void {
  server.addTool({
    name: 'get_preference_images',
    description:
      'Return the reference images of one rule as image blocks, so you can see how the described style looks. ' +
      'Read-only and always available. Call it when a rule line shows "референсы: N" but the pictures were not ' +
      'attached to the previous answer or were left out by the image budget.',
    parameters: z.object({
      rule_id: z
        .string()
        .min(1)
        .max(64)
        .describe(
          'Rule id from a preference line, e.g. "id: 3f2a1c8e-4b7d-4c1a-9f2e-8d6c5b4a3f21"',
        ),
      image_ids: z
        .array(z.string().min(1).max(64))
        .max(20)
        .optional()
        .describe('Only these attachments of the rule, still in attachment order'),
      max_images: z
        .number()
        .int()
        .min(1)
        .max(20)
        .optional()
        .describe('How many images to attach; never more than MCP_MAX_IMAGES'),
    }),
    annotations: { readOnlyHint: true, title: 'Get rule images' },
    execute: logged(core, 'get_preference_images', async (a) => {
      if (!core.config.MCP_IMAGES_ENABLED) return { text: IMAGES_DISABLED, count: 0 };
      const rule = await core.store.getPreference(a.rule_id);
      if (!rule) return { text: `Правило ${a.rule_id} не найдено`, count: 0 };
      if (!rule.attachments.length) return { text: 'У правила нет референсов', count: 0 };
      const ids = a.image_ids;
      const chosen = ids?.length
        ? rule.attachments.filter((attachment) => ids.includes(attachment.id))
        : rule.attachments;
      if (!chosen.length) {
        return {
          text: `У правила ${rule.id} нет картинок с указанными image_ids — доступны: ${rule.attachments.map((attachment) => attachment.id).join(', ')}`,
          count: 0,
        };
      }
      const { images, omitted } = ruleImages(
        core,
        [{ ...rule, attachments: chosen }],
        a.max_images,
      );
      const text = [`Правило «${rule.statement}» · id: ${rule.id}`, attachmentsLine(rule), omitted]
        .filter(Boolean)
        .join('\n\n');
      return { text, count: images.length, images };
    }),
  });
}
