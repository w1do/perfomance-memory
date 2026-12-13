/**
 * Подготовка картинки до загрузки (D5): PNG/JPEG/WebP с длинной стороной больше 1600 px или размером
 * больше лимита перекодируются через canvas — заодно уходят EXIF и GPS. GIF отправляется как есть.
 */
import {
  ATTACH_FORMAT_ERROR,
  ATTACH_LONG_SIDE,
  ATTACH_MAX_BYTES,
  ATTACH_MAX_MB,
  isImageFile,
} from './attachments';

const UNREADABLE = 'Не удалось прочитать картинку';
const ENCODE_FAILED = 'Браузер не смог перекодировать картинку';

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(UNREADABLE));
    image.src = url;
  });
}

function encode(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(ENCODE_FAILED))),
      type,
      quality,
    );
  });
}

const webpName = (name: string) => {
  const dot = name.lastIndexOf('.');
  return `${dot > 0 ? name.slice(0, dot) : name}.webp`;
};

export async function prepareImage(file: File): Promise<File> {
  if (!isImageFile(file)) throw new Error(ATTACH_FORMAT_ERROR);
  if (file.type === 'image/gif') return file;

  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    if (longest <= ATTACH_LONG_SIDE && file.size <= ATTACH_MAX_BYTES) return file;

    const scale = Math.min(1, ATTACH_LONG_SIDE / longest);
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(UNREADABLE);
    ctx.drawImage(image, 0, 0, width, height);

    const blob = await encode(canvas, 'image/webp', 0.9);
    if (blob.size > ATTACH_MAX_BYTES)
      throw new Error(`Даже после сжатия файл больше ${ATTACH_MAX_MB} МБ`);
    return new File([blob], webpName(file.name), {
      type: blob.type,
      lastModified: file.lastModified,
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function pngBlobFromImage(blob: Blob, mime: string): Promise<Blob> {
  if (mime === 'image/png') return blob;

  const url = URL.createObjectURL(blob);
  try {
    const image = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(UNREADABLE);
    ctx.drawImage(image, 0, 0);
    return await encode(canvas, 'image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
