import type { Attachment, Constraint, Level, Polarity, Preference } from './types';

const POLARITY_LABEL: Record<Polarity, string> = { like: 'люблю', dislike: 'не люблю' };

const LEVEL_LABEL: Record<Level, string> = {
  hard: 'жёстко',
  default: 'по умолчанию',
  taste: 'вкус',
};

function constraintText(c: Constraint): string {
  return [c.metric, c.operator, String(c.value), c.unit ?? '']
    .filter((part) => part !== '')
    .join(' ');
}

function descriptionText(p: Preference): string | null {
  const details = p.details?.trim();
  if (details) return details;
  const raw = p.raw_text.trim();
  return raw && raw !== p.statement.trim() ? raw : null;
}

function tagsText(tags: string[]): string | null {
  const marks = tags
    .map((t) => t.trim())
    .filter((t) => t !== '')
    .map((t) => (t.startsWith('#') ? t : `#${t}`));
  return marks.length > 0 ? `Теги: ${marks.join(', ')}` : null;
}

function referenceLine(attachments: Attachment[]): string | null {
  if (attachments.length === 0) return null;
  const only = attachments[0]?.caption?.trim();
  if (attachments.length === 1) return `Референс: ${only || 'без подписи'}`;
  const captions = attachments.map((a, index) => a.caption?.trim() || `референс ${index + 1}`);
  return `Референсы: ${captions.length} — ${captions.join('; ')}`;
}

export function ruleMarkdown(p: Preference): string {
  const blocks: string[] = [
    `Правило: ${p.statement.trim()}`,
    `${POLARITY_LABEL[p.polarity]} · ${LEVEL_LABEL[p.level]}`,
  ];

  const description = descriptionText(p);
  if (description) blocks.push(description);

  const project = p.project?.trim() ?? '';
  const facts = [
    p.constraints.length > 0
      ? `Ограничения: ${p.constraints.map(constraintText).join('; ')}`
      : null,
    p.applies_to.length > 0 ? `Область: ${p.applies_to.join(', ')}` : null,
    tagsText(p.tags),
    project ? `Проект: ${project}` : null,
    p.folder_path.length > 0 ? `Папка: ${p.folder_path.join(' / ')}` : null,
  ].filter((line): line is string => line !== null);
  if (facts.length > 0) blocks.push(facts.join('\n'));

  const rationale: [string, string | null][] = [
    ['Почему', p.why],
    ['Так', p.example_good],
    ['Не так', p.example_bad],
  ];
  for (const [label, value] of rationale) {
    const text = value?.trim();
    if (text) blocks.push(`${label}: ${text}`);
  }

  const references = referenceLine(p.attachments ?? []);
  if (references) blocks.push(references);

  return blocks.join('\n\n');
}
