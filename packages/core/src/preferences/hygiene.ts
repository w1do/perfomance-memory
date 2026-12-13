/**
 * Гигиена памяти: поиск и слияние дублей, пометка «не дубли», приведение applies_to к словарю,
 * «Распределить» — общие правила заново по папкам (placement.ts).
 * Записи идут через write() сервиса правил — под тем же замком, со счётчиками папок и пересборкой PREFERENCES.md.
 */
import { rm } from 'node:fs/promises';
import {
  attachmentsReport,
  cleanAttachmentHygiene,
  type AttachmentCleanResult,
  type AttachmentHygieneReport,
} from '../attachments/hygiene.js';
import { adoptAttachmentFiles, type AttachmentDirs } from '../attachments/paths.js';
import { buildPreferenceFilter } from '../qdrant/filters.js';
import { bm25Document } from '../text/bm25.js';
import type { PreferencePayload } from '../types.js';
import { upsertWithVectors, type PrefDeps } from './deps.js';
import { findDuplicates } from './duplicates.js';
import { cleanTags, splitTargets } from './guards.js';
import { mergeRules } from './merge.js';
import {
  applyPlacements,
  planPlacements,
  type PlacementMove,
  type PlaceResult,
} from './placement.js';
import { embeddingText } from './payload.js';
import { PreferenceError } from './schemas.js';

type Write = <T>(fn: () => Promise<T>) => Promise<T>;

export class HygieneService {
  constructor(
    private readonly deps: PrefDeps,
    private readonly write: Write,
    private readonly dirs: AttachmentDirs | null = null,
  ) {}

  duplicates = () => findDuplicates(this.deps);

  /** План «Распределить»: общие правила, которым конвейер сохранения выбрал бы другую папку или область. */
  placements = () => planPlacements(this.deps);

  /** Переносит выбранные правила и удаляет опустевшие папки, откуда они уехали. */
  place(moves: PlacementMove[]): Promise<PlaceResult> {
    if (!moves.length) throw new PreferenceError('Нечего переносить', 400);
    return this.write(() => applyPlacements(this.deps, moves));
  }

  private async load(ids: string[]): Promise<PreferencePayload[]> {
    const found = await Promise.all(ids.map((id) => this.deps.store.getPreference(id)));
    if (found.some((p) => !p)) throw new PreferenceError('Правило не найдено', 404);
    return found as PreferencePayload[];
  }

  /** Оставляет keep, остальные сливает в него и удаляет. */
  merge(keep: string, remove: string[]): Promise<PreferencePayload> {
    return this.write(async () => {
      const ids = [...new Set(remove)].filter((id) => id !== keep);
      if (!ids.length) throw new PreferenceError('Нечего сливать', 400);
      const [target, ...others] = await this.load([keep, ...ids]);
      const merged = mergeRules(
        target as PreferencePayload,
        others,
        new Date().toISOString(),
        this.deps.config.ATTACH_MAX_PER_RULE,
      );
      const kept = new Set(merged.attachments.map((a) => a.id));
      const dropped = [target as PreferencePayload, ...others]
        .flatMap((p) => p.attachments)
        .filter((a) => !kept.has(a.id));
      if (this.dirs) await adoptAttachmentFiles(this.dirs, keep, ids, merged.attachments);
      await upsertWithVectors(this.deps, merged);
      await this.deps.store.deletePreferences(ids);
      const dirs = this.dirs;
      if (dirs) {
        await dirs.removeDirs(ids);
        await Promise.all(dropped.map((a) => rm(dirs.filePath(keep, a), { force: true })));
      }
      if (dropped.length) {
        this.deps.log.warn({ keep, dropped: dropped.length }, 'attachments dropped on merge');
      }
      this.deps.log.info({ keep, merged: ids.length }, 'duplicates merged');
      return merged;
    });
  }

  /** Вложения: осиротевшие файлы и битые ссылки отчётом, удаление — отдельным действием. */
  attachments(): Promise<AttachmentHygieneReport> {
    if (!this.dirs) return Promise.resolve({ orphans: [], broken: [], total_files: 0 });
    return attachmentsReport({ store: this.deps.store, dirs: this.dirs });
  }

  cleanAttachments(): Promise<AttachmentCleanResult> {
    if (!this.dirs) return Promise.resolve({ removed_files: 0, broken_removed: 0 });
    const dirs = this.dirs;
    return this.write(() =>
      cleanAttachmentHygiene({ store: this.deps.store, dirs, log: this.deps.log }),
    );
  }

  /** «Не дубли»: правила группы запоминают друг друга и больше не предлагаются к слиянию. */
  distinct(ids: string[]): Promise<void> {
    return this.write(async () => {
      const unique = [...new Set(ids)];
      if (unique.length < 2) throw new PreferenceError('Нужно минимум два правила', 400);
      for (const p of await this.load(unique)) {
        const others = unique.filter((id) => id !== p.id);
        const distinct_from = [...new Set([...p.distinct_from, ...others])];
        await this.deps.store.setPreferencePayload(p.id, { distinct_from });
      }
    });
  }

  /**
   * При старте: applies_to — только цели из словаря, me/any_ai убираются, прочее (файлы, пакеты, классы)
   * переезжает в теги. Идемпотентно; векторы пересчитываются одним запросом, т. к. теги входят в эмбеддинг.
   */
  async normalizeTargets(): Promise<number> {
    const all = await this.deps.store.allPreferences(
      buildPreferenceFilter({ include_inactive: true }),
    );
    const changed: PreferencePayload[] = [];
    for (const p of all) {
      const { targets, extra } = splitTargets(p.applies_to);
      if (JSON.stringify(targets) === JSON.stringify(p.applies_to)) continue;
      const tags = cleanTags([...new Set([...p.tags, ...extra])]).slice(0, 7);
      changed.push({ ...p, applies_to: targets, tags });
    }
    if (!changed.length) return 0;
    const texts = changed.map(embeddingText);
    const dense = await this.deps.ai.embed(texts);
    await this.deps.store.upsertPreferences(
      changed.map((payload, i) => ({
        payload,
        dense: dense[i] as number[],
        sparse: bm25Document(texts[i] as string),
      })),
    );
    this.deps.log.info({ changed: changed.length }, 'applies_to normalized to the dictionary');
    return changed.length;
  }
}
