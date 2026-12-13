/**
 * Референсы на клиенте: подсказки о лимитах, alt и адреса картинок для Lightbox.
 * Числа ниже — только подсказка для интерфейса: истина на сервере (`ATTACH_MAX_PER_RULE`,
 * `ATTACH_MAX_MB` в .env), а клиентских переменных окружения у web нет.
 */
import { api } from './api';
import type { Attachment } from './types';

export const ATTACH_MAX_FILES = 8;
export const ATTACH_MAX_MB = 5;
export const ATTACH_MAX_BYTES = ATTACH_MAX_MB * 1024 * 1024;
export const ATTACH_LONG_SIDE = 1600;
export const ATTACH_ACCEPT = 'image/*';
export const ATTACH_FORMAT_ERROR = 'Формат не поддержан: подойдут PNG, JPEG, WebP или GIF';
export const ATTACH_HINT = `PNG, JPEG, WebP или GIF до ${ATTACH_MAX_MB} МБ; большое фото уменьшится в браузере`;

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export const isImageFile = (file: File) => IMAGE_TYPES.includes(file.type);

export interface LightboxImage {
  src: string;
  alt: string;
  caption: string | null;
  width: number;
  height: number;
}

export function attachmentAlt(a: Attachment, index: number, ruleTitle: string): string {
  const caption = a.caption?.trim();
  return caption || `Референс ${index + 1} к правилу «${ruleTitle}»`;
}

export function attachmentImages(
  preferenceId: string,
  attachments: Attachment[],
  ruleTitle: string,
): LightboxImage[] {
  return attachments.map((a, index) => ({
    src: api.attachmentUrl(preferenceId, a.id),
    alt: attachmentAlt(a, index, ruleTitle),
    caption: a.caption?.trim() || null,
    width: a.width,
    height: a.height,
  }));
}
