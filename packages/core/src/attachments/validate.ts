/**
 * Проверка загруженного файла: размер по `ATTACH_MAX_MB`, формат по магическим байтам содержимого (SVG и прочее
 * отсекается здесь) и размеры картинки из `image-size`. Заголовок Content-Type и расширение файла — только подсказка.
 */
import { randomUUID } from 'node:crypto';
import { imageSize } from 'image-size';
import type { Config } from '../env.js';
import type { Attachment, AttachmentMime } from '../types.js';
import { extForMime, sanitizeName, sha256 } from './paths.js';
import { AttachmentError, attachmentCaptionSchema, attachmentSchema } from './schemas.js';

export interface AttachmentUpload {
  data: Buffer;
  name: string;
}

const ascii = (data: Buffer, at: number, length: number): string =>
  data.subarray(at, at + length).toString('latin1');

const beginsWith = (data: Buffer, bytes: number[]): boolean =>
  data.length >= bytes.length && bytes.every((b, i) => data[i] === b);

/** Формат по первым байтам: PNG, JPEG, WebP, GIF; всё остальное — null. */
export function sniffMime(data: Buffer): AttachmentMime | null {
  if (beginsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (beginsWith(data, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (ascii(data, 0, 4) === 'RIFF' && ascii(data, 8, 4) === 'WEBP') return 'image/webp';
  const gif = ascii(data, 0, 6);
  if (gif === 'GIF87a' || gif === 'GIF89a') return 'image/gif';
  return null;
}

export function measure(data: Buffer): { width: number; height: number } {
  try {
    const size = imageSize(data);
    if (size.width && size.height) return { width: size.width, height: size.height };
  } catch {
    // обрезанный или недописанный файл ниже получает тот же отказ 415
  }
  throw new AttachmentError('Файл не читается как картинка — возможно, он повреждён', 415);
}

/** Метаданные вложения из байтов: id, mime, ext, размеры, хэш и санитизированное имя. */
export function validateUpload(upload: AttachmentUpload, config: Config): Attachment {
  const limit = config.ATTACH_MAX_MB * 1024 * 1024;
  if (upload.data.length > limit) {
    throw new AttachmentError(`Файл больше ${config.ATTACH_MAX_MB} МБ — уменьшите картинку`, 413);
  }
  if (!upload.data.length) throw new AttachmentError('Файл пустой', 415);
  const mime = sniffMime(upload.data);
  if (!mime)
    throw new AttachmentError('Формат не поддерживается: только PNG, JPEG, WebP и GIF', 415);
  const { width, height } = measure(upload.data);
  return attachmentSchema.parse({
    id: randomUUID(),
    mime,
    ext: extForMime(mime),
    size: upload.data.length,
    width,
    height,
    sha256: sha256(upload.data),
    caption: null,
    original_name: sanitizeName(upload.name),
    created_at: new Date().toISOString(),
  });
}

export function parseCaption(caption: unknown): string | null {
  const parsed = attachmentCaptionSchema.safeParse(caption ?? null);
  if (!parsed.success) {
    throw new AttachmentError('Подпись должна быть строкой не длиннее 200 символов', 400);
  }
  return parsed.data;
}
