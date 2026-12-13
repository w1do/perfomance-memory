/**
 * Точка из Qdrant → PreferencePayload. Qdrant не хранит null, записанный через set_payload, а у правил,
 * сохранённых до появления уровней, нет level / why / примеров / distinct_from — здесь они всегда присутствуют.
 * Правила, сохранённые до появления референсов, получают пустой список вложений.
 * Массивы (теги, цели, ограничения, история, путь папки) тоже приводятся к []: правка такого правила читает их
 * напрямую (`[...old.tags, …]`) и на отсутствующем ключе падала бы 500 вместо 200.
 */
import { LEVEL_STRENGTH, legacyLevel, parseLevel } from '../level.js';
import { constraintMetrics } from '../preferences/normalize.js';
import type { Constraint, HistoryEntry, PreferencePayload } from '../types.js';

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

export function asPreference(raw: unknown): PreferencePayload {
  const p = raw as PreferencePayload;
  const level = parseLevel(p.level) ?? legacyLevel(p);
  const attachments = list<PreferencePayload['attachments'][number]>(p.attachments);
  const constraints = list<Constraint>(p.constraints);
  return {
    ...p,
    level,
    strength: LEVEL_STRENGTH[level],
    why: p.why ?? null,
    example_good: p.example_good ?? null,
    example_bad: p.example_bad ?? null,
    applies_to: list<string>(p.applies_to),
    tags: list<string>(p.tags),
    constraints,
    constraint_metrics: Array.isArray(p.constraint_metrics)
      ? p.constraint_metrics
      : constraintMetrics(constraints),
    folder_path: list<string>(p.folder_path),
    folder_ancestors: list<string>(p.folder_ancestors),
    history: list<HistoryEntry>(p.history),
    distinct_from: list<string>(p.distinct_from),
    attachments,
    attachment_count: attachments.length,
  };
}
