/** Референсы к правилу: загрузка multipart, отдача бинаря с защитными заголовками, подпись и удаление. Логика — core.attachments. */
import { createReadStream } from 'node:fs';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  AttachmentError,
  attachmentCaptionSchema,
  type AttachmentUpload,
  type Core,
} from '@preference-memory/core';

const ruleParams = z.object({ id: z.uuid() });
const attachmentParams = z.object({ id: z.uuid(), attId: z.uuid() });
const captionBody = z.object({ caption: attachmentCaptionSchema });

interface IncomingAttachments {
  uploads: AttachmentUpload[];
  caption: string | null;
}

const overflowMessage = (max: number) => `К правилу можно прикрепить не больше ${max} картинок`;

function asAttachmentError(err: unknown, core: Core): unknown {
  const code = (err as { code?: unknown }).code;
  if (code === 'FST_REQ_FILE_TOO_LARGE') {
    return new AttachmentError(
      `Файл больше ${core.config.ATTACH_MAX_MB} МБ — уменьшите картинку`,
      413,
    );
  }
  if (code === 'FST_FILES_LIMIT' || code === 'FST_PARTS_LIMIT') {
    return new AttachmentError(overflowMessage(core.config.ATTACH_MAX_PER_RULE), 422);
  }
  return err;
}

async function readAttachments(req: FastifyRequest, core: Core): Promise<IncomingAttachments> {
  const max = core.config.ATTACH_MAX_PER_RULE;
  const uploads: AttachmentUpload[] = [];
  let caption: string | null = null;
  try {
    const parts = req.parts({
      limits: {
        files: max + 1,
        fileSize: core.config.ATTACH_MAX_MB * 1024 * 1024,
        fields: 2,
        parts: max + 3,
      },
    });
    for await (const part of parts) {
      if (part.type === 'field') {
        if (part.fieldname === 'caption' && typeof part.value === 'string') {
          caption = part.value;
        }
        continue;
      }
      if (part.fieldname !== 'files') {
        await part.toBuffer();
        continue;
      }
      uploads.push({ data: await part.toBuffer(), name: part.filename });
    }
  } catch (err) {
    throw asAttachmentError(err, core);
  }
  return { uploads, caption };
}

export function attachmentRoutes(app: FastifyInstance, core: Core): void {
  app.post('/api/preferences/:id/attachments', async (req) => {
    const { id } = ruleParams.parse(req.params);
    const { uploads, caption } = await readAttachments(req, core);
    if (!uploads.length) throw new AttachmentError('Нужен хотя бы один файл', 400);
    const max = core.config.ATTACH_MAX_PER_RULE;
    if (uploads.length > max) throw new AttachmentError(overflowMessage(max), 422);
    return core.attachments.add(id, uploads, caption);
  });

  app.get('/api/preferences/:id/attachments/:attId', async (req, reply) => {
    const { id, attId } = attachmentParams.parse(req.params);
    const { attachment, path } = await core.attachments.get(id, attId);
    return reply
      .type(attachment.mime)
      .header('content-length', attachment.size)
      .header('content-disposition', `inline; filename="${attachment.id}.${attachment.ext}"`)
      .header('cache-control', 'private, max-age=31536000, immutable')
      .header('x-content-type-options', 'nosniff')
      .header('content-security-policy', "default-src 'none'; sandbox")
      .send(createReadStream(path));
  });

  app.patch('/api/preferences/:id/attachments/:attId', async (req) => {
    const { id, attId } = attachmentParams.parse(req.params);
    const { caption } = captionBody.parse(req.body);
    return core.attachments.updateCaption(id, attId, caption);
  });

  app.delete('/api/preferences/:id/attachments/:attId', async (req) => {
    const { id, attId } = attachmentParams.parse(req.params);
    return core.attachments.remove(id, attId);
  });
}
