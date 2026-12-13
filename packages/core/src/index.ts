export * from './env.js';
export * from './logger.js';
export * from './types.js';
export * from './core.js';
export {
  AttachmentService,
  type AttachmentDeps,
  type AttachmentFile,
  type AttachmentList,
} from './attachments/service.js';
export { AttachmentDirs, ATTACHMENTS_DIR } from './attachments/paths.js';
export {
  attachmentCaptionSchema,
  attachmentSchema,
  AttachmentError,
} from './attachments/schemas.js';
export {
  budgetFrom,
  selectImages,
  type ImageBudget,
  type SelectedImage,
  type SelectedImages,
} from './attachments/images.js';
export type { AttachmentCleanResult, AttachmentHygieneReport } from './attachments/hygiene.js';
export type { AttachmentUpload } from './attachments/validate.js';
export type * from './ai/provider.js';
export { OpenAiProvider } from './ai/openai.js';
export { FolderService, FolderError, folderEmbeddingText } from './folders/service.js';
export * from './folders/tree.js';
export {
  PreferenceService,
  PreferenceError,
  preferencePatchSchema,
  FACET_KEYS,
  type PreferencePatch,
  type SaveInput,
} from './preferences/service.js';
export { EnrichmentError, normalizeEnrichment } from './preferences/normalize.js';
export { embeddingText } from './preferences/payload.js';
export { attachmentsLine, buildMarkdown, formatConstraint, levelBadge } from './export/markdown.js';
export { MAIN_FILE } from './export/writer.js';
export { formatByFolder, formatRule, formatTree, rulesCount } from './format/text.js';
export { buildPreferenceFilter, normalizeFolderPath } from './qdrant/filters.js';
export { PREFERENCE_INDEXES, FOLDER_INDEXES, indexTypeName } from './qdrant/schema.js';
export { Store } from './qdrant/store.js';
export { tokenize } from './text/tokenize.js';
export { canonicalTarget, detectTargets, targetMentioned } from './text/targets.js';
export { HygieneService } from './preferences/hygiene.js';
export { TransferService } from './transfer/service.js';
export {
  IMPORT_MAX_BYTES,
  SCHEMA_FORMAT,
  SCHEMA_VERSION,
  exportInputSchema,
  importSelectionSchema,
  type ExportInput,
  type ExportResult,
  type ImportReport,
  type ImportSelection,
  type SchemaPackage,
} from './transfer/format.js';
export type { ImportPreview } from './transfer/preview.js';
export type { ImportNode, ImportItem } from './transfer/tree.js';
export type { Placement, PlacementMove, PlaceResult } from './preferences/placement.js';
export type { DuplicateGroup } from './preferences/duplicates.js';
export { bm25Document, bm25Query } from './text/bm25.js';
export { createBackup, backupCollections, type BackupManifest } from './backup/snapshot.js';
export { listBackups, pruneBackups, latestBackupAge, readManifest } from './backup/retention.js';
export { restoreBackup } from './backup/restore.js';
export { createQdrant } from './qdrant/client.js';
export { waitForQdrant } from './qdrant/setup.js';
