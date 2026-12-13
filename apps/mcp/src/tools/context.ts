/**
 * get_context_for_task — главный инструмент. Ответ: жёсткие ограничения, ВСЕ правила названного проекта и ВСЕ общие
 * правила, которые он наследует (по меткам, темам и областям),
 * правила работы ассистента (в каждой задаче), правила по задаче (top_k), прочие жёсткие правила (уровень или ограничения) и строка «ещё N не показано», если что-то отрезано.
 * Референсы правил по умолчанию идут блоками image после текста — в порядке ранжирования и в пределах бюджетов MCP.
 */
import { z } from 'zod';
import {
  formatByFolder,
  formatConstraint,
  rulesCount,
  LEVEL_LABEL,
  LEVEL_MEANING,
  LEVELS,
  type Core,
  type PreferencePayload,
} from '@preference-memory/core';
import { csvList, logged, topK, type Server } from './common.js';
import { ruleImages } from './images.js';

function inheritedBy(scope: { targets: string[]; topics: string[] }): string {
  const parts = [
    scope.targets.length ? `меткам (${scope.targets.join(', ')})` : '',
    scope.topics.length ? `темам (${scope.topics.join(', ')})` : '',
    'областям проекта',
  ].filter(Boolean);
  return `Наследуются по ${parts.join(', ')}.`;
}

function hardConstraintsBlock(prefs: PreferencePayload[]): string {
  const lines = prefs.flatMap((p) =>
    p.constraints.map(
      (c) => `- \`${formatConstraint(c)}\` — ${p.statement} (${p.folder_path.join(' › ')})`,
    ),
  );
  return lines.length ? `# Жёсткие ограничения\n${lines.join('\n')}` : '';
}

export function registerContextTool(server: Server, core: Core): void {
  server.addTool({
    name: 'get_context_for_task',
    description:
      "Call this at the start of any task to load the user's likes, dislikes and hard constraints. " +
      'Detects the relevant domain/project from the task description (name the project in the task to get ALL its rules ' +
      'and ALL general rules it inherits by its labels, topics and domains), ' +
      'always adds the rules on how the assistant itself should work, ' +
      'filters by metadata and returns the rules grouped by folder, with all constraints and every hard rule. Each rule has a level: ' +
      'hard (violation = defect), default (deviate only with a stated reason), taste (mild). Reports how many matching rules were not shown. ' +
      'Reference images of the rules follow the text as image blocks, so you can see the style they describe.',
    parameters: z.object({
      task: z
        .string()
        .min(1)
        .max(4000)
        .describe('What you are about to do, in any language; include the project name'),
      applies_to: csvList
        .optional()
        .describe('Optional: only rules for these targets, e.g. ["php", "claude"]'),
      top_k: topK.describe('Max ranked rules outside the project (default SEARCH_TOP_K)'),
      include_images: z
        .boolean()
        .optional()
        .describe(
          'Attach the reference images of the returned rules as image blocks, so you can see them (default true)',
        ),
    }),
    annotations: { readOnlyHint: true, title: 'Load preferences for a task' },
    execute: logged(core, 'get_context_for_task', async (args) => {
      const res = await core.contextForTask(args);
      const ranked = res.preferences.map((p) => p.preference);
      const ordered = [
        ...new Map(
          [
            ...res.project_rules,
            ...res.inherited,
            ...res.assistant,
            ...ranked,
            ...res.hard_constraints,
          ].map((p) => [p.id, p] as const),
        ).values(),
      ];
      const scope = [
        res.context.domains.length ? `domains: ${res.context.domains.join(', ')}` : null,
        res.context.project ? `project: ${res.context.project}` : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const parts = [
        `Контекст задачи — ${scope || 'все области'}`,
        `Уровни: ${LEVELS.map((l) => `«${LEVEL_LABEL[l]}» — ${LEVEL_MEANING[l]}`).join('; ')}.`,
        hardConstraintsBlock(ordered),
        res.project_rules.length
          ? `# Проект ${res.context.project} — все правила (${res.project_rules.length})\n${formatByFolder(res.project_rules)}`
          : '',
        res.inherited.length
          ? `# Общие правила, которые наследует проект (${res.inherited.length})\n${inheritedBy(res.scope)}\n${formatByFolder(res.inherited)}`
          : '',
        res.assistant.length
          ? `# Как работать агенту — для любой задачи (${res.assistant.length})\n${formatByFolder(res.assistant)}`
          : '',
        ranked.length ? `# Правила по задаче\n${formatByFolder(ranked)}` : '',
        res.hard_constraints.length
          ? `# Прочие жёсткие правила\n${formatByFolder(res.hard_constraints)}`
          : '',
        res.omitted
          ? `Ещё ${rulesCount(res.omitted)} в этих областях не ${res.omitted % 10 === 1 && res.omitted % 100 !== 11 ? 'показано' : 'показаны'} — get_preferences с запросом или get_folder вернут их.`
          : '',
      ];
      const count =
        res.project_rules.length +
        res.inherited.length +
        res.assistant.length +
        ranked.length +
        res.hard_constraints.length;
      const text = count ? parts.filter(Boolean).join('\n\n') : `${parts[0]}\n\nПравил не найдено.`;
      const { images, omitted } =
        args.include_images === false ? { images: [], omitted: '' } : ruleImages(core, ordered);
      return { text: omitted ? `${text}\n\n${omitted}` : text, count, images };
    }),
  });
}
