/**
 * Гигиена вложений: осиротевшие файлы (есть на диске, ссылки в payload нет) и битые ссылки (есть в payload, файла
 * нет). Отчёт данные не меняет; очистка удаляет файлы и снимает ссылки.
 */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Logger } from '../logger.js';
import { buildPreferenceFilter } from '../qdrant/filters.js';
import type { Store } from '../qdrant/store.js';
import { AttachmentDirs, fileExists } from './paths.js';

export interface AttachmentHygieneReport {
  /** пути вида `<preference_id>/<attachment_id>.<ext>` от корня каталога вложений */
  orphans: string[];
  broken: { rule_id: string; attachment_id: string }[];
  total_files: number;
}

export interface AttachmentCleanResult {
  removed_files: number;
  broken_removed: number;
}

export async function attachmentsReport(args: {
  store: Store;
  dirs: AttachmentDirs;
}): Promise<AttachmentHygieneReport> {
  const { store, dirs } = args;
  const referenced = new Set<string>();
  const broken: AttachmentHygieneReport['broken'] = [];
  for (const rule of await store.allPreferences(
    buildPreferenceFilter({ include_inactive: true }),
  )) {
    for (const attachment of rule.attachments) {
      referenced.add(`${rule.id}/${attachment.id}.${attachment.ext}`);
      if (!(await fileExists(dirs.filePath(rule.id, attachment)))) {
        broken.push({ rule_id: rule.id, attachment_id: attachment.id });
      }
    }
  }
  const orphans: string[] = [];
  let totalFiles = 0;
  for (const dir of await dirs.listDirs()) {
    for (const file of await dirs.listFiles(dir)) {
      totalFiles++;
      const key = `${dir}/${file}`;
      if (!referenced.has(key)) orphans.push(key);
    }
  }
  return { orphans, broken, total_files: totalFiles };
}

/** Удаляет осиротевшие файлы и снимает битые ссылки из payload; возвращает два числа для ответа api. */
export async function cleanAttachmentHygiene(args: {
  store: Store;
  dirs: AttachmentDirs;
  log: Logger;
}): Promise<AttachmentCleanResult> {
  const { store, dirs, log } = args;
  const report = await attachmentsReport({ store, dirs });
  let removedFiles = 0;
  for (const orphan of report.orphans) {
    await rm(join(dirs.root, ...orphan.split('/')), { force: true }).then(
      () => removedFiles++,
      () => undefined,
    );
  }
  const byRule = new Map<string, Set<string>>();
  for (const { rule_id, attachment_id } of report.broken) {
    const ids = byRule.get(rule_id) ?? new Set<string>();
    ids.add(attachment_id);
    byRule.set(rule_id, ids);
  }
  let brokenRemoved = 0;
  for (const [ruleId, ids] of byRule) {
    const rule = await store.getPreference(ruleId);
    if (!rule) continue;
    const attachments = rule.attachments.filter((a) => !ids.has(a.id));
    brokenRemoved += rule.attachments.length - attachments.length;
    await store.setPreferencePayload(ruleId, {
      attachments,
      attachment_count: attachments.length,
    });
  }
  for (const dir of await dirs.listDirs()) {
    if (!(await dirs.listFiles(dir)).length) await dirs.removeDirs([dir]);
  }
  if (removedFiles || brokenRemoved) {
    log.info({ removed_files: removedFiles, broken_removed: brokenRemoved }, 'attachments cleaned');
  }
  return { removed_files: removedFiles, broken_removed: brokenRemoved };
}
