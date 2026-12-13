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

function referenceLine(attachments: Attachment[]): string | null {
  if (attachments.length < 2) return null;
  const rest = attachments.slice(1).map((a, index) => a.caption?.trim() || `референс ${index + 2}`);
  return `Ещё референсы: ${rest.length} — ${rest.join('; ')}`;
}

export function ruleMarkdown(p: Preference): string {
  const blocks: string[] = [
    `Правило: ${p.statement.trim()}`,
    `${POLARITY_LABEL[p.polarity]} · ${LEVEL_LABEL[p.level]}`,
  ];

  const details = p.details?.trim();
  if (details) blocks.push(details);

  const project = p.project?.trim() ?? '';
  const facts = [
    p.constraints.length > 0
      ? `Ограничения: ${p.constraints.map(constraintText).join('; ')}`
      : null,
    p.applies_to.length > 0 ? `Область: ${p.applies_to.join(', ')}` : null,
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
