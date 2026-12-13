/**
 * Пути вложений — единственное место, где строятся каталоги и имена файлов: только UUID и расширение из белого
 * списка mime, имя файла пользователя в путь не попадает.
 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Attachment, AttachmentExt, AttachmentMime } from '../types.js';
import { AttachmentError } from './schemas.js';

export const ATTACHMENTS_DIR = 'attachments';
export const MAX_NAME = 120;

const MIME_EXT: Record<AttachmentMime, AttachmentExt> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const ATTACHMENT_MIMES = Object.keys(MIME_EXT) as AttachmentMime[];
export const ATTACHMENT_EXTS = Object.values(MIME_EXT) as AttachmentExt[];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function extForMime(mime: AttachmentMime): AttachmentExt {
  return MIME_EXT[mime];
}

export function isAttachmentExt(value: string): value is AttachmentExt {
  return (ATTACHMENT_EXTS as string[]).includes(value);
}

function uuid(value: string): string {
  if (!UUID.test(value)) throw new AttachmentError('Вложение не найдено', 404);
  return value;
}

function ext(value: string): AttachmentExt {
  if (!isAttachmentExt(value)) throw new AttachmentError('Формат не поддерживается', 415);
  return value;
}

/** Хэш содержимого: контроль целостности файла и сверка в отчётах. */
export function sha256(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

/** Имя файла только для показа: без каталогов, «..» и управляющих символов, не длиннее 120 знаков. */
export function sanitizeName(name: string): string {
  const base = name.replace(/\\/g, '/').split('/').filter(Boolean).pop();
  const clean = [...(base ?? '')]
    .filter((ch) => {
      const code = ch.codePointAt(0) ?? 0;
      return code > 31 && code !== 127;
    })
    .join('')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, MAX_NAME);
  return clean || 'файл';
}

export async function fileExists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

const FS_REASON: Record<string, string> = {
  EACCES: 'нет прав на запись',
  EPERM: 'нет прав на запись',
  EROFS: 'каталог доступен только для чтения',
  ENOSPC: 'на томе кончилось место',
  EDQUOT: 'исчерпана квота тома',
  ENOENT: 'каталог вложений не найден',
};

/**
 * Сбой файловой системы при работе с вложениями → внятная ошибка вместо 500: код ОС остаётся в логе,
 * пользователь видит, что проверить. Имена файлов и данные правила в текст не попадают.
 */
export function attachmentFsError(err: unknown): AttachmentError | null {
  const code = (err as { code?: unknown } | null)?.code;
  if (typeof code !== 'string' || !(code in FS_REASON)) return null;
  return new AttachmentError(
    `Не удалось сохранить референс: ${FS_REASON[code]}. Проверьте права на каталог вложений (том data).`,
    507,
  );
}

export class AttachmentDirs {
  constructor(readonly dataDir: string) {}

  get root(): string {
    return join(this.dataDir, ATTACHMENTS_DIR);
  }

  preferenceDir(preferenceId: string): string {
    return join(this.root, uuid(preferenceId));
  }

  attachmentPath(preferenceId: string, attachmentId: string, attachmentExt: string): string {
    return join(this.preferenceDir(preferenceId), `${uuid(attachmentId)}.${ext(attachmentExt)}`);
  }

  filePath(preferenceId: string, attachment: Pick<Attachment, 'id' | 'ext'>): string {
    return this.attachmentPath(preferenceId, attachment.id, attachment.ext);
  }

  /** Временный файл рядом с целевым: rename в пределах одного каталога атомарен. */
  tempPath(preferenceId: string): string {
    return join(this.preferenceDir(preferenceId), `.tmp-${randomUUID()}`);
  }

  async ensureDir(preferenceId: string): Promise<string> {
    const dir = this.preferenceDir(preferenceId);
    try {
      await mkdir(dir, { recursive: true });
    } catch (err) {
      throw attachmentFsError(err) ?? err;
    }
    return dir;
  }

  /** Каталоги правил на диске; чужие имена не трогаем. */
  async listDirs(): Promise<string[]> {
    const entries = await readdir(this.root, { withFileTypes: true }).catch(() => []);
    return entries.filter((e) => e.isDirectory() && UUID.test(e.name)).map((e) => e.name);
  }

  async listFiles(preferenceId: string): Promise<string[]> {
    const entries = await readdir(this.preferenceDir(preferenceId), {
      withFileTypes: true,
    }).catch(() => []);
    return entries.filter((e) => e.isFile()).map((e) => e.name);
  }

  /** Каталоги удалённых правил; сбой файловой системы оставляет сироту, её покажет гигиена вложений. */
  async removeDirs(preferenceIds: string[]): Promise<number> {
    let removed = 0;
    for (const id of preferenceIds) {
      if (!UUID.test(id)) continue;
      try {
        await rm(this.preferenceDir(id), { recursive: true, force: true });
        removed++;
      } catch {
        // каталог остался на диске — осиротевшие файлы убирает гигиена
      }
    }
    return removed;
  }
}

/** Переносит файлы вложений слитых правил в каталог оставшегося; отсутствующие пропускает. */
export async function adoptAttachmentFiles(
  dirs: AttachmentDirs,
  keepId: string,
  sourceIds: string[],
  attachments: Attachment[],
): Promise<number> {
  if (!attachments.length) return 0;
  await dirs.ensureDir(keepId);
  let moved = 0;
  for (const attachment of attachments) {
    const to = dirs.filePath(keepId, attachment);
    if (await fileExists(to)) continue;
    for (const sourceId of sourceIds) {
      const from = dirs.filePath(sourceId, attachment);
      if (!(await fileExists(from))) continue;
      await rename(from, to);
      moved++;
      break;
    }
  }
  return moved;
}
