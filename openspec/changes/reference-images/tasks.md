## 1. Core: модель, хранение, жизненный цикл

- [x] 1.1 `packages/core/package.json`: зависимость `image-size@^1.2.1`; проверка: `npm install` не тянет нативных сборок, `node -e "require('image-size')"` в контейнере api работает
- [x] 1.2 `payloadTypes.ts` (`Attachment`, `attachments`, `attachment_count`), `qdrant/payloadDefaults.ts` (дефолты `[]`/`0`), `qdrant/schema.ts` (integer-индекс `attachment_count` в `PREFERENCE_INDEXES`), `qdrant/filters.ts` (`with_attachments`); проверка: `npm run build -w @preference-memory/core`, тест индексов видит `attachment_count`, `asPreference` на старой точке даёт `attachments: []`
- [x] 1.3 `attachments/paths.ts`: `AttachmentDirs` — `preferenceDir`, `attachmentPath`, `tempPath`, `ensureDir`, `removeDirs`, белый список mime/ext, санитизация `original_name`, `sha256`; проверка: путь для имени `../../etc/passwd` остаётся `data/attachments/<uuid>/<uuid>.png`
- [x] 1.4 `attachments/schemas.ts` и `attachments/validate.ts`: `attachmentSchema`, `attachmentCaptionSchema`, `AttachmentError` (400/404/413/415/422), проверка magic bytes PNG/JPEG/WebP/GIF, отказ SVG, `image-size` → `width`/`height`, лимиты `ATTACH_MAX_MB`; проверка: юнит-сценарии 1–3 из `apps/api/test/attachments.test.ts` (415/413) воспроизводятся на уровне core
- [x] 1.5 `attachments/service.ts`: `AttachmentService` — `add` (файл → `.tmp` → `rename` → payload под `prefs.write`), `updateCaption`, `remove` (payload → файл), `removeDirs`, `Map<preference_id, Mutex>`; проверка: `packages/core/test/attachments.test.ts` — добавление, порядок, лимит `ATTACH_MAX_PER_RULE` (422 и файл не остался), удаление, подпись без пересчёта эмбеддинга
- [x] 1.6 `attachments/images.ts`: `selectImages(rules, budget)` — порядок правил и вложений, бюджеты `MCP_MAX_IMAGES`/`MCP_MAX_IMAGES_MB`, список отложенных; проверка: юнит-тест бюджета (7 картинок при `MCP_MAX_IMAGES=6` → 6 блоков и `omitted: 1`)
- [x] 1.7 `attachments/hygiene.ts` + методы в `HygieneService`: `attachments()` (осиротевшие файлы, битые ссылки), `cleanAttachments()`; проверка: тест создаёт лишний файл и ссылку без файла, отчёт находит оба, очистка убирает
- [x] 1.8 `format/text.ts` (`formatRule`) и `export/markdown.ts` (`renderPreference`): строка референсов с числом, id и подписями, только при `attachment_count > 0`; проверка: снапшот текста правила с 2 картинками и без них
- [x] 1.9 Жизненный цикл в трёх точках удаления (`preferences/service.ts:119`, `folders/service.ts:200`, `preferences/hygiene.ts:55`) и в `mergeRules`; проверка: `packages/core/test/attachments-merge.test.ts` — каталог удалён, вложения слиты, лишние отброшены и записаны в `history`
- [x] 1.10 `core.ts` и `index.ts`: `AttachmentService` в `createCore` и `PrefDeps`, экспорт типов и сервиса, каталог `data/attachments`; проверка: `npm run build -w @preference-memory/core`, `core.attachments` доступен
- [x] 1.11 `env.ts`: пять переменных на существующих хелперах `int`/`bool`, тексты ошибок по-русски; проверка: `packages/core/test/env.test.ts` — дефолты 8/5/true/6/6 и отказ при `ATTACH_MAX_PER_RULE=0`
- [x] 1.12 `backup/snapshot.ts` и `backup/restore.ts`: копия `data/attachments` в каталог копии, необязательный блок `attachments` в `BackupManifest`; проверка: тест бэкапа видит файл в `<stamp>/attachments/` и `manifest.attachments.files`, старый манифест без блока читается

## 2. API

- [x] 2.1 `apps/api/src/errors.ts`: `AttachmentError` → её `status` и текст; проверка: 400/404/413/415/422 в тестах ниже
- [x] 2.2 `apps/api/src/routes/attachments.ts`: `POST` (multipart, `req.files({ limits })`, подпись), `GET` бинаря с заголовками, `PATCH` подписи, `DELETE`; регистрация в `server.ts`; проверка: `npm test -w @preference-memory/api` — `apps/api/test/attachments.test.ts`
- [x] 2.3 Лимиты и форматы на маршруте: 413 при файле больше `ATTACH_MAX_MB`, 415 на SVG и на PNG с подменённым `Content-Type`, 422 на девятый файл; проверка: те же тесты, payload и каталог после отказа не меняются
- [x] 2.4 `routes/preferences.ts`: `with_attachments=1` в `listQuerySchema`; проверка: `GET /api/preferences?with_attachments=1` возвращает только правила с картинками
- [x] 2.5 `routes/hygiene.ts`: `GET /api/hygiene/attachments`, `POST /api/hygiene/attachments/clean`; проверка: тест гигиены api находит осиротевший файл и чистит
- [x] 2.6 `routes/transfer.ts`: ответ экспорта `{ package, attachments: { rules }, warning }`; счётчик и текст предупреждения считает core (`core.transfer.export`), роут только разбирает тело; проверка: тест экспорта — пакет прежней формы, счётчик правил с референсами верен
- [x] 2.7 Параллельные загрузки: `apps/api/test/attachments.test.ts` шлёт три запроса в одно правило одновременно; проверка: в payload ровно три вложения, ни одно не потеряно
- [x] 2.8 Обычный `PATCH /api/preferences/:id` не стирает вложения, `PATCH` с `attachments` → 400; проверка: тест на оба случая
- [x] 2.9 `401` без cookie на всех четырёх маршрутах вложений; проверка: тест без `login()`

## 3. MCP

- [x] 3.1 `apps/mcp/src/tools/common.ts`: `logged()` возвращает `ContentResult`, `fn` отдаёт `{ text, count, images? }`, блоки `image` — через `imageContent({ path })`, у каждой картинки текстовая метка; проверка: `apps/mcp/test/images.test.ts` — `content[].type` чередуется `text`/`image`, `mimeType` верный
- [x] 3.2 `apps/mcp/test/mcp.test.ts`: хелпер `text()` склеивает только `text`-блоки, новый хелпер `images()` отдаёт `image`-блоки; проверка: существующие тесты MCP зелёные
- [x] 3.3 `tools/context.ts`: `include_images` (по умолчанию `true`), картинки после текста в порядке ранжирования, строка «Не приложено по лимиту: N …»; проверка: тест с `MCP_MAX_IMAGES=2` и четырьмя картинками
- [x] 3.4 `tools/folders.ts` (`get_folder`, `get_project`) и `tools/search.ts` (`get_preferences`): `include_images` по умолчанию `false`; проверка: без параметра блоков нет, с `true` — есть и в пределах бюджета
- [x] 3.5 `apps/mcp/src/tools/images.ts`: инструмент `get_preference_images({ rule_id, image_ids?, max_images? })`, регистрация в `server.ts` вне `MCP_ALLOW_WRITE`; проверка: тест при `MCP_ALLOW_WRITE=false` — инструмент доступен и отдаёт картинки
- [x] 3.6 Битая ссылка и отсутствующий файл: текстовая заметка «картинка недоступна», инструмент не падает; проверка: тест удаляет файл с диска и вызывает `get_preference_images`
- [x] 3.7 `MCP_IMAGES_ENABLED=false`: ни один инструмент не отдаёт блоки, `get_preference_images` отвечает текстом о выключенной выдаче, строка референсов в тексте правил остаётся; проверка: тест с переменной окружения
- [x] 3.8 `MCP_MAX_IMAGES_MB`: при двух картинках по 4 МБ и лимите 6 МБ отдаётся одна, вторая — в «не приложено»; проверка: тест на бюджете

## 4. Web

- [x] 4.1 Иконка `image` (при необходимости `paperclip`) только со склада: `assets_search` → файл в `apps/web/src/assets/icons/`, запись в `assets/manifest.json`, имя в `IconName`; нет ассета — запись в `apps/web/src/assets/missing.json` и пустой слот; проверка: файл начинается с `<svg` или `<?xml`, `npm run build -w @preference-memory/web`
- [x] 4.2 `lib/types.ts` (`attachments`, `attachment_count`), `lib/api.ts` (`request(..., opts)` с `silent`, методы `uploadAttachments`/`updateAttachment`/`removeAttachment`/`attachment_url`/`attachmentsHygiene`/`cleanAttachments`); проверка: `npm run typecheck -w @preference-memory/web`
- [x] 4.3 `components/attachments/useAttachments.ts`: подготовка файла (canvas ≤ 1600 px, перекодирование, GIF не трогаем), загрузка с ограничением 3 параллельных, одно событие `CHANGE_EVENT` в конце, прогресс и ошибки по файлам; проверка: ручной проход — 5 файлов дают одну перезагрузку списка
- [x] 4.4 `components/attachments/AttachmentStrip.tsx`: до 4 миниатюр + «+N», `loading="lazy"`, `decoding="async"`, `width`/`height`, `alt` = подпись или «Референс N к правилу «…»», клик открывает Lightbox; проверка: ручной проход на карточке с 2 и с 6 картинками
- [x] 4.5 `components/ui/Lightbox.tsx`: портал, `←`/`→`/`Esc`, счётчик «2 / 5», подпись, фокус-ловушка и возврат фокуса, `aria-label` на кнопках; проверка: клавиатура и мышь, `Esc` возвращает фокус на миниатюру
- [x] 4.6 `PreferenceCard.tsx`: полоса между описанием (`:78`) и `RationaleView` (`:79`), счётчик с иконкой в нижней строке (`:93-113`), Lightbox только с карточки; проверка: `npm run build`, вид карточки в светлой и тёмной теме, мобильная сетка (`folders.css:44-101`)
- [x] 4.7 `preference/PreferenceEditor.tsx`: секция «Референсы» — сетка, удаление, поле подписи, «Добавить», dropzone, `Ctrl+V`/`Cmd+V`, состояния плитки, Lightbox; проверка: ручной проход — добавить, переименовать подпись, удалить, вставить скриншот из буфера
- [x] 4.8 `PreviewModal.tsx`: локальные превью (`File[]` + object URL, освобождение при закрытии), после `api.save` — загрузка на `preference.id`, тост «Правило сохранено, N из M картинок не загружены» при частичном сбое, проект без `id` — без загрузки; проверка: ручной проход с эмуляцией ошибки (отключить api), правило остаётся
- [x] 4.9 Мобильные и доступность: сетка миниатюр переносится, тач-цели ≥ 44×44, `accept` на input, фокус виден, тексты по-русски; проверка: 360/768/1024/1440 в DevTools, клавиатурная навигация

## 5. Документация и конфигурация

- [x] 5.1 `.env.example`: пять переменных с комментариями рядом с `MAX_AUDIO_MB`; проверка: `docker compose config` без ошибок, `npm test -w @preference-memory/core` (env-тест)
- [x] 5.2 `docs/configuration.md`: строки пяти переменных; проверка: значения совпадают с `env.ts`
- [x] 5.3 `docs/reference.md`: `attachment_count` в таблице payload-индексов, маршруты вложений в REST, `include_images` и `get_preference_images` в таблице инструментов, строка референсов в формате правила; проверка: сверка с кодом построчно
- [x] 5.4 `docs/how-it-works.md`: абзац о референсах (загрузка → диск + payload → MCP-блоки); проверка: нет утверждений, которых нет в коде
- [x] 5.5 `docs/operations.md`: каталог `data/attachments` в копии и второй шаг восстановления (`docker compose cp`); проверка: прогон `restore.js latest` на тестовой копии печатает команду
- [x] 5.6 `docs/frontend.md`: как добавить иконку `image` из склада и правило Lightbox; проверка: раздел совпадает с `assets/manifest.json`
- [x] 5.7 `docs/connect.md`: число инструментов (было «7 (6)» — станет «8 (7)»), упоминание `get_preference_images`; проверка: `grep -n "инструментов" docs/connect.md`
- [x] 5.8 `CLAUDE.md`: индексы (`attachment_count`, отступление по `attachments`), список инструментов, «Готово, когда» — строка о референсах; проверка: `grep -n "attachment_count" CLAUDE.md`
- [x] 5.9 Скилл: `skills/preference-memory/SKILL.md` и `references/tools.md` — «если у карточки есть референсы, смотри картинки перед вёрсткой», описание `get_preference_images` и `include_images`, пересборка `skills/preference-memory.zip`; проверка: `cd skills && zip -r preference-memory.zip preference-memory` и `unzip -l` показывает обновлённые файлы
- [x] 5.10 `CHANGELOG.md`: раздел «Добавлено» по формату файла (дата → Добавлено/Изменено); проверка: запись содержит пути core/api/mcp/web и переменные
- [x] 5.11 Никаких новых файлов в корне репозитория; проверка: `git status --short` показывает только список из `proposal.md` §14
- [x] 5.12 `scripts/push-dump.sh`: после восстановления Qdrant переносит `attachments` копии в volume `data` сервиса `api` (устаревшие файлы удаляются, `chown node:node`), без вложений в копии шаг пропускается; проверка: `bash -n scripts/push-dump.sh` и сухой прогон на заглушках `docker`/`ssh`/`scp` в `/tmp`

## 6. Тесты и приёмка

- [x] 6.1 `npm run lint` — exit 0 (eslint + prettier); проверка: вывод без ошибок и предупреждений
- [x] 6.2 `npm run typecheck` — exit 0 по всем workspaces; проверка: ноль ошибок типов, в том числе в `apps/web`
- [x] 6.3 `npm run build` — exit 0 (core, api, mcp, backup, web); проверка: все пять пакетов собираются, `dist/` на месте
- [x] 6.4 `npm test` — exit 0; core/api/mcp-тесты требуют живой Qdrant: `packages/core/vitest.config.ts` поднимает контейнер `qdrant/qdrant:v1.19.1` (`packages/core/test/qdrant-global-setup.ts`), `QDRANT_TEST_URL` позволяет взять внешний; проверка: вывод `npm test` зелёный по всем workspaces
- [x] 6.5 Тест индексов: `attachment_count` есть в `PREFERENCE_INDEXES` и создаётся при старте; проверка: `npm test -w @preference-memory/core` (тест схемы) падает, если строку убрать
- [x] 6.6 Ручной чек-лист web (веб-тестов в проекте нет): карточка с 0/1/4/6 картинками, «+N», Lightbox стрелками и `Esc`, секция в редакторе (файл, dropzone, `Ctrl+V`), создание с частичным сбоем, мобильная сетка на 360 px, пустой слот при отсутствии иконки; проверка: `npm run build`, пройти по списку и записать результат в отчёт
- [x] 6.7 Сквозная приёмка по `docker compose up -d --build`: загрузить 3 картинки к правилу, вызвать MCP `get_context_for_task` с `Authorization: Bearer $MCP_TOKEN` и увидеть в ответе блоки `type: image`; удалить правило — каталог `data/attachments/<id>` исчез; проверка: команды и вывод в отчёте
- [x] 6.8 Безопасность вручную: `GET` картинки без cookie — 401, SVG — 415, файл 6 МБ при `ATTACH_MAX_MB=5` — 413, в ответе `GET` есть `nosniff` и `CSP`; проверка: `curl -i` по каждому случаю и `docker compose logs api mcp | grep` не показывает имени файла пользователя
- [x] 6.9 Совместимость: правило, созданное до изменения (без полей вложений), читается и редактируется; экспорт схемы прежней формы скачивается и импортируется; проверка: тест api на «старую» точку (`setPreferencePayload` без новых полей)
