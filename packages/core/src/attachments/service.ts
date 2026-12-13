/**
 * Сервис вложений правила: добавление, подпись, удаление и каталоги. Загрузка идёт «файл, затем payload», удаление —
 * «payload, затем файл»; при сбое записи payload записанные файлы удаляются. Изменение массива сериализуется
 * мьютексом на правило, payload пишется через setPreferencePayload — эмбеддинг правила не пересчитывается.
 */
import { rename, rm, writeFile } from 'node:fs/promises';
import type { Config } from '../env.js';
import type { Logger } from '../logger.js';
import { Mutex } from '../preferences/mutex.js';
import type { Store } from '../qdrant/store.js';
import type { Attachment, PreferencePayload } from '../types.js';
import { AttachmentDirs, attachmentFsError, fileExists } from './paths.js';
import { AttachmentError } from './schemas.js';
import { parseCaption, validateUpload, type AttachmentUpload } from './validate.js';

export interface AttachmentList {
  attachments: Attachment[];
  attachment_count: number;
}

export interface AttachmentFile {
  attachment: Attachment;
  path: string;
}

export interface AttachmentDeps {
  store: Store;
  config: Config;
  log: Logger;
  dirs: AttachmentDirs;
}

type Write = <T>(fn: () => Promise<T>) => Promise<T>;

export class AttachmentService {
  private readonly locks = new Map<string, Mutex>();

  constructor(
    private readonly deps: AttachmentDeps,
    private readonly write: Write,
  ) {}

  /** Мьютекс на правило: параллельные загрузки не теряют элементы массива. */
  private lock(preferenceId: string): Mutex {
    const running = this.locks.get(preferenceId);
    if (running) return running;
    const created = new Mutex();
    this.locks.set(preferenceId, created);
    return created;
  }

  private async rule(preferenceId: string): Promise<PreferencePayload> {
    const rule = await this.deps.store.getPreference(preferenceId);
    if (!rule) throw new AttachmentError('Правило не найдено', 404);
    return rule;
  }

  /** Путь файла вложения — только UUID и расширение из белого списка. */
  filePath(preferenceId: string, attachment: Pick<Attachment, 'id' | 'ext'>): string {
    return this.deps.dirs.filePath(preferenceId, attachment);
  }

  /** Вложение с путём к файлу: нет ссылки в payload или нет файла на диске — 404. */
  async get(preferenceId: string, attachmentId: string): Promise<AttachmentFile> {
    const rule = await this.rule(preferenceId);
    const attachment = rule.attachments.find((a) => a.id === attachmentId);
    if (!attachment) throw new AttachmentError('Вложение не найдено', 404);
    const path = this.filePath(preferenceId, attachment);
    if (!(await fileExists(path))) throw new AttachmentError('Вложение не найдено', 404);
    return { attachment, path };
  }

  async add(
    preferenceId: string,
    uploads: AttachmentUpload[],
    caption?: string | null,
  ): Promise<AttachmentList> {
    if (!uploads.length) throw new AttachmentError('Нужен хотя бы один файл', 400);
    const captionValue = parseCaption(caption);
    const items = uploads.map((upload) => ({
      upload,
      attachment: { ...validateUpload(upload, this.deps.config), caption: captionValue },
    }));
    return this.lock(preferenceId).run(async () => {
      const rule = await this.rule(preferenceId);
      const max = this.deps.config.ATTACH_MAX_PER_RULE;
      if (rule.attachments.length + items.length > max) {
        throw new AttachmentError(`К правилу можно прикрепить не больше ${max} картинок`, 422);
      }
      await this.deps.dirs.ensureDir(preferenceId);
      const written: string[] = [];
      const temps: string[] = [];
      try {
        for (const { upload, attachment } of items) {
          const temp = this.deps.dirs.tempPath(preferenceId);
          temps.push(temp);
          await writeFile(temp, upload.data);
          await rename(temp, this.filePath(preferenceId, attachment));
          written.push(this.filePath(preferenceId, attachment));
          this.deps.log.info(
            {
              rule_id: preferenceId,
              attachment_id: attachment.id,
              mime: attachment.mime,
              size: attachment.size,
            },
            'attachment stored',
          );
        }
        return await this.save(rule, [...rule.attachments, ...items.map((i) => i.attachment)]);
      } catch (err) {
        const failure = attachmentFsError(err);
        if (failure) {
          this.deps.log.error(
            { code: (err as { code?: unknown }).code, rule_id: preferenceId },
            'attachment write failed: attachments dir is not writable',
          );
        }
        await Promise.all(
          [...written, ...temps].map((path) => rm(path, { force: true }).catch(() => undefined)),
        );
        throw failure ?? err;
      }
    });
  }

  async updateCaption(
    preferenceId: string,
    attachmentId: string,
    caption: unknown,
  ): Promise<AttachmentList> {
    const value = parseCaption(caption);
    return this.lock(preferenceId).run(async () => {
      const rule = await this.rule(preferenceId);
      if (!rule.attachments.some((a) => a.id === attachmentId)) {
        throw new AttachmentError('Вложение не найдено', 404);
      }
      const attachments = rule.attachments.map((a) =>
        a.id === attachmentId ? { ...a, caption: value } : a,
      );
      return this.save(rule, attachments);
    });
  }

  async remove(preferenceId: string, attachmentId: string): Promise<AttachmentList> {
    return this.lock(preferenceId).run(async () => {
      const rule = await this.rule(preferenceId);
      const attachment = rule.attachments.find((a) => a.id === attachmentId);
      if (!attachment) throw new AttachmentError('Вложение не найдено', 404);
      const result = await this.save(
        rule,
        rule.attachments.filter((a) => a.id !== attachmentId),
      );
      await rm(this.filePath(preferenceId, attachment), { force: true });
      this.deps.log.info(
        { rule_id: preferenceId, attachment_id: attachmentId },
        'attachment removed',
      );
      return result;
    });
  }

  /** Каталоги удалённых правил: файлы уходят вместе с точкой. */
  async removeDirs(preferenceIds: string[]): Promise<number> {
    const removed = await this.deps.dirs.removeDirs(preferenceIds);
    if (removed) this.deps.log.info({ dirs: removed }, 'attachment dirs removed');
    return removed;
  }

  private async save(rule: PreferencePayload, attachments: Attachment[]): Promise<AttachmentList> {
    await this.write(() =>
      this.deps.store.setPreferencePayload(rule.id, {
        attachments,
        attachment_count: attachments.length,
      }),
    );
    return { attachments, attachment_count: attachments.length };
  }
}
