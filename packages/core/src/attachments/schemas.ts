/** Входы вложений: zod-схемы метаданных и подписи, ошибка с HTTP-статусом для api. */
import { z } from 'zod';

export class AttachmentError extends Error {
  constructor(
    message: string,
    /** 507 — каталог вложений недоступен: нет прав, только для чтения, кончилось место */
    readonly status: 400 | 404 | 413 | 415 | 422 | 507,
  ) {
    super(message);
    this.name = 'AttachmentError';
  }
}

export const attachmentMimeSchema = z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/gif'], {
  error: 'только PNG, JPEG, WebP и GIF',
});

export const attachmentExtSchema = z.enum(['png', 'jpg', 'webp', 'gif'], {
  error: 'только png, jpg, webp и gif',
});

export const attachmentCaptionSchema = z
  .string({ error: 'подпись должна быть строкой не длиннее 200 символов' })
  .trim()
  .max(200, 'подпись должна быть строкой не длиннее 200 символов')
  .nullable()
  .transform((v) => (v ? v : null));

export const attachmentSchema = z.object({
  id: z.uuid(),
  mime: attachmentMimeSchema,
  ext: attachmentExtSchema,
  size: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/, 'sha256 — 64 hex-символа'),
  caption: attachmentCaptionSchema,
  original_name: z.string().max(120),
  created_at: z.iso.datetime({ offset: true }),
});
