# OpenSpec: reference-images

Референсы к правилу: к карточке «люблю / не люблю» прикрепляется несколько картинок-образцов. Агент получает
правило через MCP, **видит** картинки блоками `image` и по ним понимает, как выглядит описанный стиль, — словами
это передаётся плохо.

## Open questions

Ниже — что сознательно отложено. Решения, принятые для v1, указаны рядом; менять их Implementer не должен.

1. **Серверные миниатюры (`sharp`) — нужны ли после замера на 200 карточках.** Рекомендация v1: не нужны. В UI
   показываются оригиналы с `loading="lazy"`, кэш `immutable`; браузер уменьшает файл при загрузке (D5).
   Нативная сборка `sharp` в `Dockerfile.node` — отдельная работа, мерить после реального наполнения.
2. **Авто-подпись и vision-обогащение при создании.** Рекомендация v1: нет. Подпись пишет человек; модель не
   добавляет того, чего пользователь не говорил (CLAUDE.md, правило 6), а vision-вызов на каждую загрузку — деньги
   и время. Кандидат в v2 после ручного замера, сколько подписей остаётся пустыми.
3. **Переупорядочивание drag&drop.** Рекомендация v1: порядок = порядок загрузки, перестановки нет. В payload
   массив, поэтому сортировка появится без миграции.
4. **Включать ли картинки в экспорт схемы.** Рекомендация v1: нет (пакет ≤ 10 МиБ, версия формата не меняется),
   но экспорт предупреждает «N правил содержат референсы, картинки в пакет не входят» (D10).
5. **Подписи в эмбеддинге.** Рекомендация v1: не входят — правка подписи не должна пересчитывать векторы и дёргать
   OpenAI. Пересмотр — если агенты начнут искать «как у того hero с картинки».
6. **Формат снимка бэкапа.** Рекомендация v1: каталог `data/attachments/` кладётся в каталог копии рядом со
   снимками Qdrant, в `manifest.json` — необязательный блок `attachments` (старые манифесты читаются как «ноль»).
   Восстановление файлов — `docker compose cp` из каталога копии в api (см. §12 и design D11).

---

## 1. Problem statement

Правило сейчас — только текст: заголовок, курсивное описание, чипы-теги, уровень/путь/полярность/дата и действия
(карандаш, корзина) — `apps/web/src/components/PreferenceCard.tsx:56-113`. Когда речь о визуале («hero как у
Airbnb», «карусель с крупными карточками»), текст теряет главное. Агент читает правило через
`get_context_for_task` и верстает по догадке.

Нужно: прикрепить к правилу до нескольких картинок, хранить их рядом с `data/`, показывать в карточке и отдавать
агенту в MCP-ответе блоками `image`, чтобы vision-модель клиента увидела образец.

## 2. Goals and non-goals

Цели:
- G1. Хранение: файлы — на диске в `data/attachments/<preference_id>/<attachment_id>.<ext>`, в payload Qdrant —
  только метаданные (`attachments`, `attachment_count`). Никакого base64 в payload.
- G2. Загрузка из интерфейса: карточка → карандаш → секция «Референсы» (файл, drag&drop, `Ctrl+V` из буфера);
  при создании правила — те же превью в `PreviewModal`, загрузка после сохранения на возвращённый `id`.
- G3. Просмотр: полоса миниатюр на карточке (до 4 + «+N»), счётчик в нижней строке, Lightbox со стрелками,
  `Esc`, подписью и счётчиком «2 / 5».
- G4. MCP: `get_context_for_task` по умолчанию отдаёт картинки правил блоками `content: [{type:'image'}]` с
  текстовой меткой перед каждой; текстовый ответ правила всегда сообщает, что референсы есть и чем их взять;
  новый read-only инструмент `get_preference_images`.
- G5. Лимиты и безопасность: PNG/JPEG/WebP/GIF по magic bytes, SVG запрещён, `ATTACH_MAX_PER_RULE`/`ATTACH_MAX_MB`
  из `.env`, заголовки `nosniff` + `CSP: sandbox` на бинарных ответах, путь только из UUID.
- G6. Жизненный цикл: удаление правила убирает каталог, слияние дублей переносит вложения в оставшееся правило,
  гигиена показывает осиротевшие файлы и битые ссылки.
- G7. Бэкап забирает `data/attachments/` вместе с Qdrant (D11); экспорт схемы предупреждает, что картинок в пакете
  нет (D10).

Не цели:
- NG1. Base64/бинарь в payload Qdrant, S3 и отдельный файловый сервис (D1).
- NG2. Серверная перекодировка и серверные миниатюры (v1) — `sharp` не берём (D3, open question 1).
- NG3. Переупорядочивание вложений, авто-подписи, vision-обогащение (open questions 2–3).
- NG4. Картинки в экспорте схемы и в `add_preference` (MCP write) (D10).
- NG5. Ресурс MCP `preferences://image/{id}` — вместо него блоки `image` в ответе инструмента (D9).
- NG6. Правка вложений обычным `PATCH /api/preferences/:id`: схема правки `.strict()`, поле `attachments` она не
  принимает (D2).
- NG7. Новые сервисы в `docker-compose.yml`, новые коллекции Qdrant, миграция существующих точек (D2, D15).
- NG8. Веб-тесты: их в репозитории нет; проверка — `typecheck`, `build` и ручной чек-лист (`tasks.md` §6).

## 3. Current architecture analysis

- **Payload.** `PreferencePayload` (`packages/core/src/payloadTypes.ts:6-38`) — каждое поле всегда присутствует;
  массив-образец — `tags` (`:15`). Файл `payloadTypes.ts` реэкспортируется из `types.ts:94`.
- **Правка правила.** `preferencePatchSchema` — `z.object({...}).partial().strict()`
  (`packages/core/src/preferences/schemas.ts:33-50`); `updatePreference` собирает `{...old, ...patch}`
  (`preferences/update.ts:19-60`), то есть поля, которых нет в патче, живут; новое поле `attachments` в патч не
  попадает и сохраняется через `...old`. Это и нужно.
- **Чтение.** `asPreference` (`qdrant/payloadDefaults.ts:8-19`) достраивает отсутствующие у старых точек поля
  (`level`, `why`, примеры, `distinct_from`); сюда добавится `attachments: []` и `attachment_count: 0`.
- **Запись payload без эмбеддинга.** `Store.setPreferencePayload` (`qdrant/store.ts:64-66`) — ровно то, что нужно
  для правки подписи/удаления/добавления: векторы не пересчитываются. Полная перезапись точки с эмбеддингом —
  `upsertWithVectors` (`preferences/deps.ts`).
- **Мьютекс и обновление производных.** `PreferenceService.write(fn)` (`preferences/service.ts:61-70`) держит
  `Mutex` процесса (`preferences/mutex.ts`), после `fn` запрашивает `CoalescedRefresh` (`preferences/refresh.ts`):
  `folders.recount()` + `rebuildMainFile()`. Промис резолвится после обновления, которое видит запись. Значит любая
  правка `attachments` должна идти через `write()` — иначе `PREFERENCES.md` не узнает о новой строке референсов.
- **Удаление правила.** `PreferenceService.remove` (`preferences/service.ts:116-121`) вызывает
  `store.deletePreferences` (`qdrant/store.ts:81-84`). Ещё две точки удаления правил: `FolderService`
  (`folders/service.ts:200`, удаление папки вместе с правилами) и `HygieneService.merge`
  (`preferences/hygiene.ts:48-59`).
- **Слияние дублей.** `mergeRules` (`preferences/merge.ts:36-76`) берёт `...keep`, объединяет только известные
  массивы (`applies_to`, `tags`, `constraints`, `distinct_from`) и пишет `snapshot()` каждой слитой версии в
  `history`. Автоматически перенесённого `attachments` не будет — поле надо добавить руками (D7).
- **Дубль при сохранении.** Ветка `duplicate` в `save.ts` (`preferences/save.ts:44-56`) возвращает
  `{ action: 'duplicate', preference: updated, folder, reason }`, где `updated = {...target, ...extra}`,
  `extra` — только `level/strength/why/example_*/updated_at`. Значит `id` и `attachments` существующего правила
  клиент получает, и загрузка «в дубль» идёт на `preference.id`.
- **Индексы payload.** `PREFERENCE_INDEXES` (`qdrant/schema.ts:17-39`): keyword-список (`:18-31`), integer —
  `strength` и `folder_depth` (`:33-34`); создаются идемпотентно при старте (`qdrant/setup.ts:148-149`,
  `ensureIndexes` — `:44-68`). CLAUDE.md:16 требует индексировать каждое поле payload.
- **Каталог данных.** `dataDir = resolve('data')` (`packages/core/src/core.ts:38`) — в контейнере `/app/data`.
  Volume `data` смонтирован и в `api` (rw, `docker-compose.yml:43-44`), и в `mcp` (`:64-65`); владелец записи — api
  (`apps/api/src/main.ts:12`, `bootstrap({ owner: true })`; mcp — `owner: false`, `apps/mcp/src/main.ts:11`).
  `DATA_DIR = resolve('data')` в сервисе бэкапа (`apps/backup/src/paths.ts`), монтируется `:ro`
  (`docker-compose.yml:85-87`).
- **API.** `bodyLimit: 1_048_576` и `@fastify/multipart` с `limits: { fileSize: MAX_AUDIO_MB*1e6, files: 1 }`
  глобально (`apps/api/src/server.ts:17,22-24`). Прецедент multipart — `routes/transcribe.ts:30-54` (белый список
  mime, `file.file.truncated` → 413); прецедент повышенного лимита на маршруте — `routes/transfer.ts:18,23`
  (`{ bodyLimit: IMPORT_MAX_BYTES }`). `@fastify/multipart` 10.1.2 принимает `limits` **на вызов**
  (`req.files({ limits })`), они deep-merge’атся поверх плагинных, — значит лимит `files: 1` можно поднять только
  на маршруте вложений, не меняя глобальную настройку. Ошибки домена — `apps/api/src/errors.ts` (свой `status` из
  `PreferenceError`/`FolderError`, `ZodError` → 400).
- **Auth.** `onRequest`-хук на всё, кроме `PUBLIC_PATHS` (`apps/api/src/auth.ts:64-70`), cookie `pm_session`.
- **MCP.** `logged()` (`apps/mcp/src/tools/common.ts:12-31`) сейчас возвращает **строку**: `fn` отдаёт
  `{ text, count }`, хелпер логирует и возвращает `text`. Тип `execute` в fastmcp 4.20.17
  (`dist/FastMCP.d.ts` пакета) допускает `string | ContentResult`, где `ContentResult { content: Content[] }`,
  а хелпер `imageContent({ path | buffer | url })` возвращает `ImageContent { type: 'image', data, mimeType }`,
  причём `mimeType` определяется по содержимому через `file-type`, а не по расширению: путь на диске подходит,
  тип будет верным. Транспорт — `httpStream`, `stateless: true`
  (`apps/mcp/src/main.ts:13-16`). Тексты правил — `formatRule`/`formatByFolder`
  (`packages/core/src/format/text.ts:6-37`), их вызывают `tools/context.ts:79-102`, `tools/folders.ts:18-25`,
  `tools/search.ts:50`; `PREFERENCES.md` собирает `export/markdown.ts:18-34`.
- **Тесты.** core и api — vitest с живым Qdrant (`packages/core/test/qdrant-global-setup.ts`, поднимает контейнер
  `qdrant/qdrant:v1.19.1`), хелперы `testCore()`/`testConfig()` (`packages/core/test/helpers.ts`), `makeApp()` и
  `login()` (`apps/api/test/setup.ts`). MCP — in-memory транспорт (`apps/mcp/test/mcp.test.ts:44-53`), хелпер
  `text()` (`:14-15`) склеивает `content[].text` и **упадёт на `image`-блоках** (у них нет `text`) — его надо
  расширить. Веб-тестов нет.
- **Зависимостей для картинок нет:** `packages/core/package.json` — `@qdrant/js-client-rest`, `openai`, `pino`,
  `snowball-stemmers`, `zod`. Изображения разбирать нечем; нужна одна чистая JS-зависимость (D3).

## 4. Relevant files and symbols

| Файл | Символы | Роль в изменении |
|---|---|---|
| `packages/core/src/payloadTypes.ts` | `PreferencePayload` (`:6-38`), образец `tags` (`:15`), `PreferenceFilter` (`:58`) | добавить `attachments`, `attachment_count`, тип `Attachment`, `with_attachments` |
| `packages/core/src/qdrant/payloadDefaults.ts` | `asPreference` | дефолты `[]`/`0` для старых точек |
| `packages/core/src/qdrant/schema.ts` | `PREFERENCE_INDEXES` | integer-индекс `attachment_count` |
| `packages/core/src/qdrant/filters.ts` | `buildPreferenceFilter` | фильтр `with_attachments` |
| `packages/core/src/qdrant/store.ts` | `setPreferencePayload`, `deletePreferences` | правка метаданных без эмбеддинга |
| `packages/core/src/preferences/schemas.ts` | `preferencePatchSchema` (`.strict()`), `PreferenceError` | показать, что `attachments` не проходит; новые ошибки — отдельный класс |
| `packages/core/src/preferences/update.ts` | `updatePreference` | обычный PATCH правила сохраняет вложения (`...old`) |
| `packages/core/src/preferences/service.ts` | `write`, `remove` | запись под мьютексом, refresh, удаление каталога |
| `packages/core/src/preferences/save.ts` | `saveEnrichment`, ветка `duplicate` | дубль сохраняет вложения и возвращает `id` |
| `packages/core/src/preferences/merge.ts` | `mergeRules` | перенос вложений при слиянии, лимит, `history` |
| `packages/core/src/preferences/hygiene.ts` | `HygieneService.merge` | удаление каталогов слитых правил; гигиена вложений |
| `packages/core/src/preferences/deps.ts` | `PrefDeps`, `upsertWithVectors` | каталог вложений в зависимостях |
| `packages/core/src/folders/service.ts` | удаление папки с правилами (`:200`) | удалить каталоги вложений |
| `packages/core/src/format/text.ts` | `formatRule`, `formatByFolder` | строка «референсы: …» в тексте правила |
| `packages/core/src/export/markdown.ts` | `renderPreference`, `buildMarkdown` | та же строка в `PREFERENCES.md` |
| `packages/core/src/core.ts` | `createCore`, `dataDir`, `bootstrap` | `AttachmentService`, каталог `data/attachments` |
| `packages/core/src/index.ts` | экспорты | новые типы и сервисы |
| `packages/core/src/env.ts` | `envSchema` (`:13-71`) | пять переменных вложений и выдачи картинок |
| `packages/core/src/envFields.ts` | `int`, `bool` (`:22-34`) | готовые хелперы для новых полей |
| `packages/core/src/backup/snapshot.ts` | `createBackup`, `BackupManifest`, `MANIFEST` | каталог `attachments` в копии и манифесте |
| `packages/core/src/backup/restore.ts` | `restoreBackup` | что делать с файлами при восстановлении |
| `apps/api/src/server.ts` | `buildServer`, `multipart` (`:17,22-24`) | регистрация маршрутов вложений |
| `apps/api/src/errors.ts` | `errorHandler` | `AttachmentError` → 400/404/413/415/422 |
| `apps/api/src/routes/preferences.ts` | `idParams`, маршруты правила (`:9-51`) | рядом — маршруты вложений; `with_attachments` в списке |
| `apps/api/src/routes/hygiene.ts` | `hygieneRoutes` | отчёт и очистка осиротевших файлов |
| `apps/api/src/routes/transfer.ts` | `transferRoutes` | экспорт предупреждает о референсах |
| `apps/mcp/src/tools/common.ts` | `logged` | возврат `ContentResult` с `image`-блоками |
| `apps/mcp/src/tools/context.ts` | `get_context_for_task`, `execute` (`:59-103`) | `include_images`, картинки после текста |
| `apps/mcp/src/tools/folders.ts` | `get_folder`, `get_project` | `include_images` (по умолчанию `false`) |
| `apps/mcp/src/tools/search.ts` | `get_preferences` | `include_images` (по умолчанию `false`) |
| `apps/mcp/src/server.ts` | `buildMcpServer`, `MCP_ALLOW_WRITE` (`:30`) | регистрация `get_preference_images` всегда |
| `apps/mcp/test/mcp.test.ts` | `text()`, `connect()` (`:14-15,44-53`) | хелпер должен понимать `image`-блоки |
| `apps/web/src/components/PreferenceCard.tsx` | слоты карточки (`:56-113`) | полоса миниатюр, счётчик, Lightbox |
| `apps/web/src/components/preference/PreferenceEditor.tsx` | `save` (`:26-50`) | секция «Референсы» |
| `apps/web/src/components/PreviewModal.tsx` | `save` (`:64-84`) | локальные превью и загрузка после сохранения |
| `apps/web/src/components/Modal.tsx` | `Modal`, `--z-modal`, `body.overflow` | правило: Lightbox не открывается внутри модалки |
| `apps/web/src/lib/api.ts` | `request` (`:35-56`), `api` | методы вложений, FormData, подавление `CHANGE_EVENT` |
| `apps/web/src/lib/types.ts` | `Preference` (`:32-58`) | `attachments`, `attachment_count` |
| `apps/web/src/lib/assets.ts` | `IconName` | иконка `image` (из склада) |
| `apps/web/src/styles/folders.css` | сетка карточек (`:44-101`) | мобильная сетка миниатюр |
| `.env.example` | `MAX_AUDIO_MB` (`:44`) | пять новых переменных |
| `docker-compose.yml` | volume `data` у api (`:43-44`) и mcp (`:64-65`), `backup` (`:79-99`) | без изменений; общий том уже есть |
| `docs/configuration.md`, `docs/reference.md`, `docs/how-it-works.md`, `docs/operations.md`, `docs/frontend.md`, `docs/connect.md` | — | описание переменных, REST, MCP, бэкапа, иконки |
| `CLAUDE.md` | индексы (`:16`), инструменты (`:56`), «Готово, когда» (`:83`) | правило про референсы и новый инструмент |
| `skills/preference-memory/SKILL.md`, `skills/preference-memory/references/tools.md` | — | «есть референсы — смотри картинки перед вёрсткой» |
| `CHANGELOG.md` | формат «дата → Добавлено/Изменено» | запись о выпуске |

## 5. Сценарии использования

- **S1. Лендинг: hero + carousel.** Пользователь говорит: «Люблю, когда на лендинге hero на всю ширину с крупным
  заголовком и мягким градиентом, а ниже карусель с большими карточками». В превью прикрепляет три картинки:
  `hero-wide.png` с подписью «hero», `carousel-01.webp` — «карусель, крупные карточки», `carousel-02.png` — без
  подписи. Правило сохраняется с референсами. В следующей сессии Claude Code вызывает `get_context_for_task` с
  задачей «сверстай лендинг курса» — в ответе текст правила, строка референсов и три блока `image`; агент верстает
  по образцам, а не по догадке.
- **S2. Правка подписи.** В карточке карандаш → секция «Референсы» → подпись «hero, тёмный фон» → сохранение.
  Правило не переиндексируется (векторы не пересчитываются), `PREFERENCES.md` обновляется.
- **S3. Создание с картинками.** Фраза в hero, превью: файлы выбраны/перетащены/вставлены из буфера — превью
  показываются локально. «Сохранить» → правило создано, картинки грузятся на его `id`. Если упали две из трёх —
  тост «Правило сохранено, 2 из 3 картинок не загружены», карточка показывает неудачные, догрузка — в редакторе.
- **S4. Дубль.** Та же фраза повторилась: ветка `duplicate` возвращает существующее правило с его `id` и
  вложениями, клиент грузит новые картинки на этот `id` (лимит `ATTACH_MAX_PER_RULE` соблюдается).
- **S5. Агент без поддержки картинок.** Клиент показывает только текст: агент видит «референсы: 3 — … — картинки:
  get_preference_images(<id>)» и вызывает инструмент (или сообщает пользователю, что картинки ему недоступны).
- **S6. Слияние дублей.** «Гигиена» сливает три похожих правила: вложения переносятся в оставшееся в порядке
  загрузки, сверх `ATTACH_MAX_PER_RULE` отбрасываются, в `history` оставшегося правила остаётся запись с числом
  отброшенных.
- **S7. Удаление и гигиена.** Правило удалено — каталог `data/attachments/<id>/` исчез. Если api упал между шагами,
  «Гигиена → Вложения» покажет осиротевшие файлы и битые ссылки, очистка уберёт и то и другое.
- **S8. Выключение выдачи.** `MCP_IMAGES_ENABLED=false` (аварийно, например клиент не переваривает большие
  ответы): тексты правил не меняются, картинки не отправляются, `get_preference_images` отвечает текстовой
  заметкой о выключенной выдаче.

## 6. Модель данных

### 6.1 Payload точки правила

Добавляются два поля (порядок — рядом с `tags`):

```ts
export interface Attachment {
  id: string;            // UUID v4, имя файла
  mime: 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';
  ext: 'png' | 'jpg' | 'webp' | 'gif';
  size: number;          // байт
  width: number;         // px, из image-size
  height: number;        // px
  sha256: string;        // hex, контроль целостности и дедуп в отчётах
  caption: string | null;// ≤ 200 символов, подпись человека
  original_name: string; // ≤ 120 символов, санитизированное имя файла — только для показа
  created_at: string;    // ISO 8601
}

export interface PreferencePayload {
  // … прежние поля …
  attachments: Attachment[];   // порядок = порядок загрузки = порядок выдачи агенту
  attachment_count: number;    // = attachments.length, integer-индекс
}
```

- `attachments` не индексируется: Qdrant не строит payload-индексы по массивам объектов. Индексируется
  `attachment_count` (integer) — по нему работает фильтр «только правила с референсами». Это единственное
  осознанное отступление от CLAUDE.md:16, зафиксировано в design D2 и в задаче на CLAUDE.md.
- `asPreference` возвращает `attachments: []` и `attachment_count: 0`, если в точке их нет, — миграция не нужна.
- `PREFERENCES.md` и тексты MCP строку о референсах добавляют, только если `attachment_count > 0`; у правил без
  картинок текст не меняется (D15).
- Подписи в `embeddingText()` не входят (D2).

### 6.2 Диск

```
data/attachments/<preference_id>/<attachment_id>.<ext>
data/attachments/<preference_id>/.tmp-<uuid>        # временный файл перед rename
```

- `preference_id` и `attachment_id` — UUID из zod (`z.uuid()`), `ext` — из белого списка mime. Имя файла
  пользователя в путь не попадает никогда; `original_name` хранится только в payload (усечён до 120 символов,
  убраны `/`, `\`, управляющие символы и `..`).
- Запись: поток → `.tmp-<uuid>` в том же каталоге → `rename` (атомарно в пределах ФС). Потом payload.
- Каталог живёт ровно столько, сколько правило; `AttachmentDirs` — единственное место, где строятся пути.

### 6.3 Каталог `data/`

`dataDir` уже общий для api и mcp (`core.ts:38`, compose `:43-44`, `:64-65`). mcp читает файлы напрямую (быстрее,
чем гонять base64 через REST) и ничего не пишет: запись — только api (`owner: true`).

## 7. REST API

Все маршруты — под существующей сессией (`auth.ts:64-70`, cookie `pm_session`), `img` берётся same-origin.

| Метод | Путь | Тело / параметры | Ответ |
|---|---|---|---|
| `POST` | `/api/preferences/:id/attachments` | `multipart/form-data`: 1..N файлов в поле `files`, необязательное текстовое поле `caption` (≤ 200) | `200 AttachmentList` |
| `GET` | `/api/preferences/:id/attachments/:attId` | — | `200` бинарь |
| `PATCH` | `/api/preferences/:id/attachments/:attId` | `{ "caption": "hero" \| null }` | `200 AttachmentList` |
| `DELETE` | `/api/preferences/:id/attachments/:attId` | — | `200 AttachmentList` |

```ts
export interface AttachmentList { attachments: Attachment[]; attachment_count: number }
```

- `POST` — route-level лимиты вместо глобальных: `req.files({ limits: { files: ATTACH_MAX_PER_RULE + 1,
  fileSize: ATTACH_MAX_MB * 1024 * 1024, fields: 2, parts: ATTACH_MAX_PER_RULE + 3 } })`; подпись из поля
  `caption` применяется ко всем файлам запроса. Запас `+1` нужен потому, что сам `@fastify/multipart` на превышении
  `files`/`parts` бросает ошибку со статусом 413 (`FST_FILES_LIMIT`), и 422 из неё не получится: перебор считает
  маршрут, лишний файл отбрасывает и отвечает 422.
- Формат: PNG `\x89PNG\r\n\x1a\n`, JPEG `FF D8 FF`, WebP `RIFF….WEBP`, GIF `GIF87a`/`GIF89a`. Проверка по magic
  bytes содержимого, заголовок `Content-Type` и расширение файла — только подсказка. SVG и всё прочее → 415.
  `width`/`height` — `image-size`; не удалось прочитать → 415 (битый файл).
- `GET` отдаёт файл с `Content-Type` = сохранённый `mime`, `Content-Length`, `Content-Disposition: inline;
  filename="<attachment_id>.<ext>"`, `Cache-Control: private, max-age=31536000, immutable`,
  `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`.
- Ошибки: `400` — нет файлов/невалидная подпись; `401` — нет сессии; `404` — нет правила или вложения (или файла
  на диске); `413` — файл больше `ATTACH_MAX_MB`; `415` — формат не поддержан или файл не читается; `422` —
  превышен `ATTACH_MAX_PER_RULE`.
- Тексты ошибок — русские, своими словами, без путей и имён файлов из запроса.
- Фильтр списка: `GET /api/preferences?with_attachments=1` → `attachment_count >= 1` (conjunction в
  `buildPreferenceFilter`).
- Экспорт схемы: `POST /api/export/schema` отвечает `{ "package": {…}, "attachments": { "rules": 3 } }`;
  в скачиваемый файл по-прежнему идёт только пакет (формат версии 1 не меняется, D10).
- Гигиена: `GET /api/hygiene/attachments` → `{ orphans: string[], broken: { rule_id, attachment_id }[],
  total_files: number }`; `POST /api/hygiene/attachments/clean` → `{ removed_files: number, broken_removed: number }`.

## 8. MCP

- `get_context_for_task({ task, applies_to?, top_k?, include_images?: boolean })` — `include_images` по умолчанию
  `true`. Ответ: как раньше текст, затем блоки `{ "type": "image", "data": "…base64…", "mimeType": "image/png" }`,
  перед каждым — текстовая метка отдельным блоком
  `Референс 2 из 3 к правилу <rule_id> «<заголовок>»: <caption | без подписи>`.
- Порядок: правила в порядке ранжирования (`res.project_rules`, `res.inherited`, `res.assistant`, `ranked`,
  `res.hard_constraints`), внутри правила — порядок `attachments`. Бюджет: `MCP_MAX_IMAGES` картинок и
  `MCP_MAX_IMAGES_MB` суммарного сырого размера на ответ. Что не влезло — строкой в конце текста:
  `Не приложено по лимиту: N — запросите get_preference_images(<rule_id>)`.
- `get_preferences`, `get_folder`, `get_project` — тот же параметр, по умолчанию `false`; при `true` — те же
  бюджеты и метки. `list_folders`, `list_projects`, `add_preference`, `redistribute_rules` не меняются.
- Новый инструмент `get_preference_images({ rule_id, image_ids?: string[], max_images?: number })` — read-only,
  регистрируется **всегда**, независимо от `MCP_ALLOW_WRITE`; `max_images` по умолчанию `MCP_MAX_IMAGES` и
  ограничен им же. Возвращает метки и блоки `image`.
- Текст правила (в обоих местах: `formatRule` и `renderPreference`) при `attachment_count > 0` получает строку
  вида:

  ```
    референсы: 2 — 2f1c8a4e-…(«hero»), 9ab012cd-…(«карусель, крупные карточки») — картинки: get_preference_images(<rule_id>)
  ```

  Полные UUID вложений — чтобы `image_ids` работал; подпись в этой строке усечена до 40 символов; без подписи —
  `без подписи`. Строка есть и в `preferences://main` (сборка `PREFERENCES.md`), и в `preferences://folder/{path}`.
- Файла нет или он не читается → текстовая строка `картинка недоступна: <attachment_id>`; инструмент не падает.
- `MCP_IMAGES_ENABLED=false` → блоков нет ни в одном инструменте, `get_preference_images` отвечает текстом
  `Выдача картинок выключена (MCP_IMAGES_ENABLED=false)`, тексты правил со строкой референсов остаются.
- Чтение файлов — напрямую из общего тома `data`: `imageContent({ path })`, `mimeType` fastmcp определяет по
  содержимому (`file-type`). Buffers в core не гоняем; бюджет считаем по `size` из payload.

## 9. Web UI

- **Карточка** (`PreferenceCard.tsx`): между описанием (`:67-78`) и `RationaleView` (`:79`) — полоса миниатюр
  `AttachmentStrip`: до 4 картинок + плитка «+N», `loading="lazy"`, `decoding="async"`, явные `width`/`height`
  из метаданных (CLS = 0), `alt` = подпись или «Референс N к правилу «заголовок»». В нижней строке (`:93-113`) —
  счётчик с иконкой `image` и число; клик по миниатюре и по счётчику открывает `Lightbox`.
- **Lightbox** (`components/ui/Lightbox.tsx`): портал поверх страницы с отдельным слоем `--z-lightbox`; изнутри
  `PreviewModal` он не открывается, поэтому вложенных модалок нет (у `Modal` уже `--z-modal`, `html[data-modal]` и
  заблокированный `body.overflow`). Внутри: картинка `object-contain`, `←`/`→`, `Esc`, счётчик «2 / 5», подпись,
  кнопки с `aria-label` «Предыдущий референс»/«Следующий». Фокус-ловушка и возврат фокуса — как в `Modal`.
- **Редактор** (`PreferenceEditor.tsx`): секция «Референсы» после «Пояснения»: сетка миниатюр, у каждой — кнопка
  удаления (`aria-label` «Удалить референс»), поле подписи (сохранение на `blur`/Enter через `PATCH …/:attId`),
  плитка-состояние загрузки/ошибки, кнопка «Добавить» (`input type="file" accept="image/png,image/jpeg,image/webp,
  image/gif" multiple`), dropzone на секции, вставка из буфера (`Ctrl+V`/`Cmd+V` скриншота — слушатель на секции,
  `document` не перехватываем).
- **Создание** (`PreviewModal.tsx`): та же секция, но файлы держатся локально (`File[]` + `URL.createObjectURL`,
  освобождение при закрытии). После `api.save(...)` берём `preference.id` (у `project_created` его нет — картинки
  не грузим, тост о созданном проекте), грузим последовательно с ограничением 3 параллельных, показываем прогресс.
  Частичный сбой правило не откатывает: тост «Правило сохранено, N из M картинок не загружены», карточка покажет
  неудачные и позволит догрузить в редакторе. Пакетная загрузка шлёт **одно** событие `CHANGE_EVENT` в конце.
- **API-клиент** (`lib/api.ts`): `request<T>(method, url, body?, opts?: { silent?: boolean })` — `silent`
  подавляет `CHANGE_EVENT` (сейчас событие шлёт любой не-GET, `:54`, и `useAsync` перезапрашивает весь список до
  200 правил после каждой картинки). Методы: `attachments(id)`, `uploadAttachments(id, files, caption?)`,
  `updateAttachment(id, attId, { caption })`, `removeAttachment(id, attId)`, `attachmentsHygiene()`,
  `cleanAttachments()`. `attachment_url(id, attId)` — строка `/api/preferences/${id}/attachments/${attId}` для
  `src` картинки.
- **Типы** (`lib/types.ts:32-58`): `Preference` получает `attachments: Attachment[]`, `attachment_count: number`.
- **Подготовка файла в браузере** (D5): PNG/JPEG/WebP с длинной стороной > 1600 px или больше `ATTACH_MAX_MB`
  уменьшаются и перекодируются через `canvas` (`toBlob('image/jpeg'|'image/webp', 0.9)`) — заодно уходят EXIF и
  GPS; GIF не трогаем (анимация). Неподдерживаемый тип отсекается до отправки. Серверная проверка всё равно
  обязательна.
- **Мобильные**: сетка миниатюр переносится (`grid-template-columns: repeat(auto-fill, minmax(96px, 1fr))`),
  тап открывает Lightbox, тач-цели ≥ 44×44, `accept` ограничивает выбор.
- **Иконки**: нужен `image` (и при необходимости `paperclip`) — только из склада CMS (`assets_search` →
  `assets_get`, файл в `apps/web/src/assets/icons/<имя>.svg`, запись в `assets/manifest.json`). Нет ассета —
  пустой слот через `Icon` + запись в `apps/web/src/assets/missing.json` (формат там уже есть). Рисовать свою SVG
  и брать lucide/heroicons нельзя (CLAUDE.md, правило 5).
- **Тексты** интерфейса — русские, как в соседних компонентах.

## 10. Конфигурация

Только `.env` (правило проекта), схема — `packages/core/src/env.ts:13-71`, хелперы — `envFields.ts:22-34`.

| Переменная | По умолчанию | Диапазон | Смысл |
|---|---|---|---|
| `ATTACH_MAX_PER_RULE` | `8` | 1..20 | Сколько вложений можно прикрепить к одному правилу |
| `ATTACH_MAX_MB` | `5` | 1..50 | Размер одного файла, МБ (5 — предел для vision-API) |
| `MCP_IMAGES_ENABLED` | `true` | — | Аварийный выключатель выдачи картинок агенту |
| `MCP_MAX_IMAGES` | `6` | 1..20 | Картинок в одном ответе MCP |
| `MCP_MAX_IMAGES_MB` | `6` | 1..40 | Суммарный сырой размер картинок в одном ответе, МБ |

Документируются в `.env.example` (рядом с `MAX_AUDIO_MB`, `:44`) и `docs/configuration.md`; тест —
`packages/core/test/env.test.ts`. Дефолт `MCP_MAX_IMAGES = 6` — обоснование в §12 и design D9: 1–2 тыс. токенов на
картинку.

## 11. Безопасность

- **Доступ.** REST — только с cookie-сессией (`auth.ts:64-70`); MCP — Bearer `MCP_TOKEN` как сейчас. Отдельных
  публичных URL для картинок нет: `GET` отдаёт файл по тому же origin, `<img src>` идёт с cookie.
- **Типы.** Белый список PNG/JPEG/WebP/GIF по magic bytes; SVG запрещён (XSS через `<script>`/`onload`, и
  vision-модели его не читают). `Content-Type` из запроса не доверяем.
- **Заголовки бинарного ответа.** `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none';
  sandbox`, `Content-Disposition: inline`, `Cache-Control: private` (в общий кэш прокси не попадёт).
- **Пути.** Только `data/attachments/<uuid>/<uuid>.<ext>`; `original_name` в путь не попадает, `..`/`/`/`\` и
  управляющие символы вырезаются при сохранении. Симлинки не разыгрываем: файл создаём сами через `rename`.
- **Лимиты.** `ATTACH_MAX_MB` на файл (413), `ATTACH_MAX_PER_RULE` на правило (422), `MCP_MAX_IMAGES`/
  `MCP_MAX_IMAGES_MB` на ответ агенту — защита от раздувания ответа и счёта.
- **Логи.** Пишем `tool`, длительность, `rule_id`, `attachment_id`, `mime`, `size`; имя файла пользователя — только
  санитизированное; содержимое и base64 не логируем.
- **Данные.** S3/внешних сервисов нет; файлы не покидают volume `data`, кроме ответа агенту по его запросу.

## 12. Обратная совместимость и риски

Совместимость:
- Старые точки без `attachments`/`attachment_count` читаются через дефолты `asPreference`; миграция не нужна,
  `schema_version` не меняется.
- Старые клиенты MCP, не понимающие `image`-блоки, получают прежний текст плюс строку о референсах; сами блоки
  игнорируются клиентом, инструмент не ломается.
- `preferencePatchSchema` не расширяется: `attachments` в патче правила → 400 (как и любой неизвестный ключ).
- Формат экспорта схемы (`preference-memory/schema`, версия 1) не меняется; меняется только форма ответа API
  экспорта (`{ package, attachments }`), потребитель один — `apps/web/src/lib/api.ts`.
- `POST /api/hygiene/merge` сохраняет форму ответа `Preference`.
- Новых сервисов в `docker-compose.yml` нет: том `data` уже смонтирован в api и mcp; сервис `backup` уже читает
  `data:ro`.

Риски:
- **Токены.** Блок `image` — 1–2 тыс. токенов на картинку (≤ 1568 px по длинной стороне). Шесть картинок — до
  ~12 тыс. токенов в ответе `get_context_for_task`, поэтому дефолт `MCP_MAX_IMAGES = 6` и `MCP_MAX_IMAGES_MB = 6`,
  а `get_preferences`/`get_folder`/`get_project` по умолчанию картинки **не** отдают.
- **Клиенты без vision** (или с лимитом 1 картинка на ход) — им остаётся строка референсов и
  `get_preference_images`; `MCP_IMAGES_ENABLED=false` выключает выдачу целиком.
- **Оригиналы вместо миниатюр** — трафик: до 8 × 5 МБ на карточку в худшем случае; в UI показываются 4 миниатюры,
  остальное за «+N», кэш `immutable`; серверные миниатюры — open question 1.
- **Два источника правды.** Payload и диск расходятся при падении между шагами: порядок операций выбран так,
  чтобы безопаснее было оставить файл, а не ссылку (D6); «Гигиена → Вложения» показывает и чинит.
- **`image-size`.** Чистый JS, без нативной сборки, но версия 2.x требует Node ≥ 22, а образы на `node:20-alpine`
  (`Dockerfile.node`) — берём `image-size@^1.2.1` (Node ≥ 16, синхронный, CommonJS с типами).
- **Слияние.** При слиянии картинки переносятся, но при превышении лимита теряются — сообщение в `history` и лог;
  перенос файлов при этом идёт до записи payload, лишние удаляются сразу.
- **Бэкап.** Снимок Qdrant и файлы должны восстанавливаться парой: манифест фиксирует блок `attachments`, но
  восстановление файлов — отдельный шаг (`docker compose cp`), см. §13 и D11.
- **GIF.** Храним и отдаём как есть (анимация не ломается), но некоторые vision-API принимают только первый кадр —
  это поведение клиента, сервер не перекодирует (NG2).

## 13. Критерии приёмки

- AC1. `POST /api/preferences/:id/attachments` с тремя PNG/JPEG/WebP/GIF возвращает `AttachmentList` из трёх
  элементов с корректными `mime`, `ext`, `size`, `width`, `height`, `sha256`; `attachment_count === 3`.
- AC2. `GET …/:attId` отдаёт те же байты с заголовками `nosniff`, `CSP: sandbox`, `Cache-Control: private,…,
  immutable`, `Content-Disposition: inline`; без cookie — 401; чужой/несуществующий id — 404.
- AC3. SVG (и PNG с подменённым `Content-Type` на `image/png`) → 415; файл больше `ATTACH_MAX_MB` → 413; девятый
  файл при `ATTACH_MAX_PER_RULE=8` → 422, payload и диск не меняются.
- AC4. `PATCH` правила (обычный, без `attachments`) вложения не стирает; `PATCH` с `attachments` → 400; правка
  подписи не пересчитывает эмбеддинг (тест: fake-эмбеддер не вызывается).
- AC5. Удаление правила удаляет `data/attachments/<id>/`; слияние дублей переносит вложения и не превышает
  `ATTACH_MAX_PER_RULE`; ветка `duplicate` возвращает существующий `id` и его вложения.
- AC6. Параллельные загрузки в одно правило (тест: 3 запроса) не теряют вложений — в payload ровно сумма.
- AC7. `get_context_for_task` возвращает `text`-блоки и `image`-блоки с правильным `mimeType` и base64; число
  картинок ≤ `MCP_MAX_IMAGES`, суммарный размер ≤ `MCP_MAX_IMAGES_MB`; `include_images: false` — только текст;
  `MCP_IMAGES_ENABLED=false` — только текст; `get_preference_images` работает при `MCP_ALLOW_WRITE=false`.
- AC8. В тексте правила и в `PREFERENCES.md` есть строка референсов с числом, id и подписями; у правила без
  картинок текст прежний.
- AC9. В карточке — миниатюры и счётчик, Lightbox открывается с карточки и из редактора, стрелки/`Esc`/счётчик
  работают; из `PreviewModal` Lightbox не открывается.
- AC10. Создание правила с картинками: частичный сбой загрузки не откатывает правило, тост сообщает «N из M»;
  после пакетной загрузки список перезапрашивается один раз.
- AC11. `npm run lint`, `npm run typecheck`, `npm run build`, `npm test` — exit 0; тест индексов падает, если
  `attachment_count` нет в `PREFERENCE_INDEXES`.
- AC12. Сквозная проверка по `docker compose up -d --build`: загрузить 3 картинки, вызвать MCP
  `get_context_for_task` с Bearer и увидеть блоки `type: image`; удалить правило — каталог исчез.
- AC13. Новых файлов в корне репозитория нет; `.env.example`, `docs/configuration.md`, `docs/reference.md`,
  `CLAUDE.md`, `CHANGELOG.md` обновлены.

## 14. Файлы, которые разрешено создать и изменить

Создать:
- `packages/core/src/attachments/paths.ts` — `AttachmentDirs`: пути, mime/ext/магия, `sha256`, санитизация имени
- `packages/core/src/attachments/schemas.ts` — `attachmentSchema`, `attachmentCaptionSchema`, `AttachmentError`
- `packages/core/src/attachments/validate.ts` — проверка байтов, `image-size`, лимиты
- `packages/core/src/attachments/service.ts` — `AttachmentService`: добавление, подпись, удаление, каталоги
- `packages/core/src/attachments/images.ts` — выбор картинок под бюджеты `MCP_MAX_*`
- `packages/core/src/attachments/hygiene.ts` — осиротевшие файлы и битые ссылки
- `packages/core/test/attachments.test.ts`, `packages/core/test/attachments-merge.test.ts`
- `apps/api/src/routes/attachments.ts`, `apps/api/test/attachments.test.ts`
- `apps/mcp/src/tools/images.ts`, `apps/mcp/test/images.test.ts`
- `apps/web/src/components/attachments/AttachmentStrip.tsx`, `AttachmentPicker.tsx`, `useAttachments.ts`
- `apps/web/src/components/ui/Lightbox.tsx`
- `apps/web/src/assets/icons/image.svg` — только скачанный со склада (иначе `missing.json`)

Изменить (только описанное):
- `packages/core/src/payloadTypes.ts`, `packages/core/src/core.ts`, `packages/core/src/index.ts`,
  `packages/core/src/env.ts`, `packages/core/src/qdrant/{payloadDefaults,schema,filters}.ts` — по §6, §10
- `packages/core/src/format/text.ts`, `packages/core/src/export/markdown.ts` — строка референсов
- `packages/core/src/preferences/{service,save,merge,hygiene,update,deps}.ts`, `packages/core/src/folders/service.ts` —
  жизненный цикл
- `packages/core/src/backup/{snapshot,restore}.ts` — каталог вложений в копии
- `scripts/push-dump.sh` — перенос каталога вложений копии в volume `data` на сервере
- `packages/core/package.json` — зависимость `image-size@^1.2.1`
- `apps/api/src/{server.ts,errors.ts,routes/preferences.ts,routes/hygiene.ts,routes/transfer.ts}`
- `apps/mcp/src/{server.ts,tools/common.ts,tools/context.ts,tools/folders.ts,tools/search.ts}`, `apps/mcp/test/mcp.test.ts`
- `apps/web/src/components/{PreferenceCard.tsx,PreviewModal.tsx,preference/PreferenceEditor.tsx}`,
  `apps/web/src/lib/{api.ts,types.ts,assets.ts}`, `apps/web/src/assets/manifest.json` (или `missing.json`),
  `apps/web/src/styles/folders.css` (только новые классы миниатюр)
- `.env.example`, `docs/{configuration,reference,how-it-works,operations,frontend,connect}.md`, `CLAUDE.md`,
  `CHANGELOG.md`, `skills/preference-memory/{SKILL.md,references/tools.md}`, архив `skills/preference-memory.zip`

Не трогать: `preferences/{schemas,conflict,draft,refresh,mutex}.ts` (кроме показанного в §7),
`apps/web/src/components/Modal.tsx`, `docker-compose.yml`, `PROMPT.md`, существующие тесты (кроме `mcp.test.ts`
и `env.test.ts`).

## 15. Порядок работ

1. core: типы payload, дефолты, индекс, `attachments/*`, env, `formatRule`/`renderPreference`, жизненный цикл,
   бэкап; тесты core.
2. api: маршруты, ошибки, `with_attachments`, гигиена, предупреждение экспорта; тесты api.
3. mcp: `logged()` с `ContentResult`, `include_images`, `get_preference_images`, хелпер `text()`; тесты mcp.
4. web: иконка, типы, клиент, `AttachmentStrip`, `Lightbox`, секция в редакторе и в превью; `typecheck`/`build`.
5. docs/конфиг: `.env.example`, `docs/*`, `CLAUDE.md`, навык, `CHANGELOG.md`.
6. приёмка: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, сквозной прогон по compose.
