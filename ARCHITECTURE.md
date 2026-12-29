# Архитектура

Сервис моих предпочтений — монорепозиторий на npm workspaces. Вся бизнес-логика лежит в `packages/core`,
`apps/api`, `apps/mcp`, `apps/backup` и `apps/web` — тонкие слои над ней. Конфигурация — только `.env`
(шаблон `.env.example`), данные — Qdrant и общие тома `data`/`backups`.

## Сервисы и пакеты

| Пакет/сервис | Стек | Порт | Назначение | Точка входа |
|---|---|---|---|---|
| `packages/core` | TypeScript, zod, OpenAI SDK, `@qdrant/js-client-rest`, `pino`, `snowball-stemmers`, `image-size` | — | env-схема, обогащение, эмбеддинги, BM25, Qdrant, правила, папки, вложения, гигиена, обмен схемой, сборка `PREFERENCES.md`, бэкап | `packages/core/src/core.ts` (`createCore`), реэкспорт — `packages/core/src/index.ts` |
| `apps/api` | Node 20, Fastify 5, `@fastify/cookie`, `@fastify/multipart`, zod | 8080 (внутри compose) | REST `/api/*` для веб-интерфейса, cookie-сессия, загрузка аудио и вложений | `apps/api/src/main.ts` → `buildServer` (`apps/api/src/server.ts`) |
| `apps/mcp` | Node 20, FastMCP 4.20.17 поверх `@modelcontextprotocol/sdk` | 8081 (внутри compose) | MCP по Streamable HTTP, endpoint `/mcp`, health `/health` | `apps/mcp/src/main.ts` → `buildMcpServer` (`apps/mcp/src/server.ts`) |
| `apps/backup` | Node 20 | — | расписание бэкапов Qdrant и `data/`, healthcheck свежести копии | `apps/backup/src/main.ts`, `health.ts` |
| `apps/web` | React 19, Vite 8, TypeScript strict, Tailwind 4, nginx | 80 → `${WEB_PORT:-3000}` | SPA, статика, прокси `/api` → api:8080 и `/mcp` → mcp:8081 | `apps/web/src/main.tsx` → `App.tsx`; nginx — `apps/web/nginx.conf` |

`apps/api` и `apps/mcp` создают `core` через `createCore` и вызывают `bootstrap({ owner })`: владелец (api,
`owner: true`) создаёт/проверяет коллекции и индексы, переиндексирует при смене модели/размерности, сеет демо
(`SEED_DEMO`), пересобирает `PREFERENCES.md`; mcp (`owner: false`) только читает и ждёт, пока api закончит
переиндексацию.

## docker-compose

`docker-compose.yml` — единый файл для локального запуска и прода (Dokploy). Сервисы:

| Сервис | Образ/сборка | Наружу | Тома | Зависимости/health |
|---|---|---|---|---|
| `qdrant` | `qdrant/qdrant:v1.19.1` | нет, 6333 внутри сети | `qdrant_data:/qdrant/storage` | health — `/readyz` через bash `/dev/tcp` |
| `api` | `Dockerfile.node`, `APP=api` | нет, 8080 внутри | `data:/app/data` | `qdrant` healthy; `GET /api/health` |
| `mcp` | `Dockerfile.node`, `APP=mcp` | нет, 8081 внутри | `data:/app/data` | `qdrant`, `api` healthy; `GET /health` |
| `backup` | `Dockerfile.node`, `APP=backup` | нет | `backups:/app/backups`, `data:/app/data:ro` | `qdrant`, `api` healthy; healthcheck — `apps/backup/dist/health.js` |
| `web` | `apps/web/Dockerfile` (nginx 1.29-alpine) | `${WEB_PORT:-3000}:80` | — | `api`, `mcp` healthy; `/healthz` |

Только `web` публикуется наружу. nginx отдаёт SPA, проксирует `/api/` на `api:8080` (с `client_max_body_size 210m`,
таймаут 300s) и `/mcp` на `mcp:8081` (без буферизации, таймаут 3600s). В образы попадает собранный код;
секреты в web-контейнер не передаются (`env_file` только у Node-сервисов). В `mcp` том `data` смонтирован
без `:ro`, но запись файлов вложений — только на стороне api (`owner: true`); сервис `backup` получает `data`
только на чтение. Образы для прода — `ghcr.io/<владелец>/<репозиторий>/<сервис>:<short-sha|latest|тег>`,
переменные `REGISTRY_IMAGE` и `IMAGE_TAG` задаёт Dokploy/compose.

## Потоки данных

### Сохранение правила (веб)

1. `POST /api/transcribe` — аудио (`webm/ogg/mp3/m4a` до `MAX_AUDIO_MB`), Whisper (OpenAI или совместимый
   провайдер); текст можно ввести и руками.
2. `POST /api/preferences/preview` (`apps/api/src/routes/preferences.ts`) → `core.prefs.preview`:
   LLM по `json_schema` получает дерево папок, топ-3 похожих папки, домены/проекты/метки; результат проходит
   `normalizeEnrichment` и защиты `guards.ts` (не выдумывать данные). Модель видит только фразу и данные
   пользователя.
3. `POST /api/preferences` с `preview` (или `text`) и `source` → `core.prefs.save` (`preferences/save.ts`,
   ветки создание/обновление/дубль/конфликт; лист полярности гарантирует `withPolarityLeaf`). Эмбеддинг dense
   (OpenAI-совместимый провайдер) + BM25 sparse; кандидаты ищутся в Qdrant с фильтром по метаданным, затем
   LLM решает конфликт/дубль/новое; запись — `upsertWithVectors` под мьютексом процесса.
4. После записи `CoalescedRefresh` пересчитывает счётчики папок (`folders.recount()`) и пересобирает
   `data/PREFERENCES.md` (`export/markdown.ts` → `export/writer.ts`). Ответ API — `SaveResult`
   (`created`/`updated`/`duplicate`/`project_created`); веб показывает `PreviewModal` и обновляет данные по
   событию `pm:changed`.

Веб-клиент — `apps/web/src/lib/api.ts`; сценарий — `components/capture/useCapture.ts` +
`components/CaptureCard.tsx`, превью — `components/PreviewModal.tsx`.

### Чтение агентом (MCP)

Агент (Claude Code/Desktop, ChatGPT, Cursor) вызывает `get_context_for_task` или другой инструмент с
`Authorization: Bearer <MCP_TOKEN>` (также принимается `X-Api-Key`). FastMCP вызывает
`core.contextForTask` (`packages/core/src/context/task.ts`) / `core.prefs` / `core.folders`; выборка идёт с
фильтром по payload-индексам Qdrant, затем гибридное ранжирование (dense + BM25, RRF). Тексты правил собирают
`packages/core/src/format/text.ts`; `PREFERENCES.md` — `export/markdown.ts`. Референсы-картинки читаются с
диска (`data/attachments/...`) и отдаются блоками MCP `image` (по умолчанию у `get_context_for_task`, по
`include_images: true` у остальных; бюджеты `MCP_MAX_IMAGES`/`MCP_MAX_IMAGES_MB`, выключатель
`MCP_IMAGES_ENABLED`).

### Вложения (референсы)

`POST /api/preferences/:id/attachments` (multipart, до `ATTACH_MAX_PER_RULE` файлов, каждый до `ATTACH_MAX_MB`)
проверяет PNG/JPEG/WebP/GIF по magic bytes и `image-size`, пишет файл
`data/attachments/<preference_id>/<attachment_id>.<ext>` и метаданные в payload правила (`attachments`,
`attachment_count`). Байты в Qdrant не попадают. `GET …/:attId` отдаёт файл с `Content-Type` по сохранённому
mime, `Cache-Control: private, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff` и
`Content-Security-Policy: default-src 'none'; sandbox`. Жизненный цикл: удаление правила удаляет каталог,
слияние дублей переносит вложения, гигиена показывает осиротевшие файлы и битые ссылки. Подробности —
`docs/reference.md`.

### Бэкап и восстановление

`apps/backup` при старте и каждые `BACKUP_INTERVAL_HOURS` вызывает `createBackup`
(`packages/core/src/backup/snapshot.ts`): нативные снимки коллекций Qdrant, `PREFERENCES.md`,
`data/attachments/` и `manifest.json` (включая необязательный блок `attachments`) пишутся в
`backups/<время>/` (сначала `<время>.partial`, затем rename); старые копии чистятся до `BACKUP_KEEP`.
Восстановление — `apps/backup/src/restore.ts` (пересоздаёт коллекции и печатает команду для файлов);
перенос данных на сервер — `scripts/push-dump.sh`. Healthcheck сервиса `backup` — `health.js`: свежая копия
должна быть моложе `2 × BACKUP_INTERVAL_HOURS`.

### Экспорт/импорт схемы

`apps/api/src/routes/transfer.ts` → `core.transfer` (`packages/core/src/transfer/*`): экспорт собирает пакет
`preference-memory/schema` версии 1 (без картинок, но с предупреждением/счётчиком `attachments.rules`),
импорт — preview → выбор → apply; формат описан в `docs/reference.md` и `openspec/changes/export-import-schema/`.

## Хранилища

### Qdrant

- **Коллекция правил** `QDRANT_COLLECTION` (по умолчанию `preferences`): именованные векторы `dense`
  (`EMBED_DIM`, Cosine) и `sparse` (modifier idf). Payload-индексы создаются идемпотентно при старте:
  keyword — `polarity`, `domain`, `project`, `applies_to`, `tags`, `folder_id`, `folder_ancestors`,
  `constraint_metrics`, `source`, `language`, `level`; integer — `strength`, `folder_depth`,
  `attachment_count`; bool — `is_active`; datetime — `created_at`, `updated_at`; text — `statement`, `details`.
  Массив `attachments` не индексируется (Qdrant не строит payload-индексы по массиву объектов) — это
  единственное отступление от правила «индексируется каждое поле», фильтр «есть картинки» идёт по
  `attachment_count`.
- **Коллекция папок** `QDRANT_FOLDERS_COLLECTION` (по умолчанию `folders`): вектор `dense` по имени/описанию/
  пути; payload `id`, `name`, `parent_id`, `path[]`, `ancestors[]`, `depth`, `domain`, `description`,
  `preference_count`, `created_at`; индексы keyword — `parent_id`, `ancestors`, `domain`, integer — `depth`.
- **Служебная коллекция** `<QDRANT_COLLECTION>__service`: одна точка с конфигурацией эмбеддингов (модель,
  размерность, версия схемы); по ней api замечает смену модели/размерности и запускает переиндексацию.
- Данные Qdrant — в volume `qdrant_data`; наружу порт не публикуется. Полная таблица payload — в
  `docs/reference.md`.

### Файловая система

- `data/PREFERENCES.md` — главный файл, пересобирается api при записи (если `dataDir` включён).
- `data/attachments/<preference_id>/<attachment_id>.<ext>` — байты референсов; путь строится только из UUID и
  расширения из белого списка.
- `backups/<stamp>/` — копии Qdrant, `PREFERENCES.md`, вложения, `manifest.json` (volume `backups`).

Реляционной БД, Redis и внешнего файлового хранилища нет. В git ни `data/`, ни `backups/` не входят
(`.gitignore`).

## REST API

Все `/api/*`, кроме `/api/health` и `/api/auth/*`, закрыты cookie-сессией `pm_session` (httpOnly, подпись
HMAC, срок 30 дней; ключ выводится из `ADMIN_EMAIL`/`ADMIN_PASSWORD`; смена пары разлогинивает). Вход —
`POST /api/auth/login` (rate limit после неудачных попыток), `GET /api/auth/me` возвращает
`{ auth_required, authenticated }` — **имя/email пользователя в ответе нет**. Остальные группы:

- правила: `POST /api/preferences/preview`, `POST /api/preferences`, `GET /api/preferences` (фильтры + `q`,
  `limit`, `cursor`, `with_attachments`), `GET/PATCH/DELETE /api/preferences/:id`;
- вложения: `POST/GET/PATCH/DELETE /api/preferences/:id/attachments[/:attId]`;
- папки: `GET/POST /api/folders`, `PATCH/DELETE /api/folders/:id`;
- прочее: `GET /api/facets`, `GET /api/stats`, `GET /api/export.md`, `GET /api/status`, `GET /api/health`,
  `POST /api/transcribe`;
- гигиена: `GET /api/hygiene/duplicates`, `POST /api/hygiene/merge`, `GET /api/hygiene/placements`,
  `POST /api/hygiene/place`, `POST /api/hygiene/distinct`, `GET /api/hygiene/attachments`,
  `POST /api/hygiene/attachments/clean`;
- обмен схемой: `POST /api/export/schema`, `POST /api/import/schema/preview`,
  `POST /api/import/schema/apply`.

Точные параметры/ответы и коды ошибок — `docs/reference.md`; код маршрутов — `apps/api/src/routes/*`.

## MCP

FastMCP, транспорт `httpStream` (`stateless: true`), endpoint `/mcp`, health `/health`, порт 8081. Токен
`MCP_TOKEN` принимается как `Authorization: Bearer <токен>` или `X-Api-Key: <токен>`; без верного токена — 401.
Инструменты:

| Инструмент | Файл | Назначение |
|---|---|---|
| `get_context_for_task` | `apps/mcp/src/tools/context.ts` | главный: правила по задаче, жёсткие ограничения, правила ассистента, референсы |
| `get_preferences` | `apps/mcp/src/tools/search.ts` | фильтр по метаданным + гибридный поиск |
| `get_folder` | `apps/mcp/src/tools/folders.ts` | папка с вложенными, постранично |
| `list_folders` | `apps/mcp/src/tools/folders.ts` | дерево папок |
| `list_projects` | `apps/mcp/src/tools/folders.ts` | список проектов |
| `get_project` | `apps/mcp/src/tools/folders.ts` | правила проекта |
| `get_preference_images` | `apps/mcp/src/tools/images.ts` | read-only выдача референсов (всегда, вне `MCP_ALLOW_WRITE`) |
| `add_preference` | `apps/mcp/src/tools/write.ts` | добавить правило (только при `MCP_ALLOW_WRITE=true`) |
| `redistribute_rules` | `apps/mcp/src/tools/placement.ts` | план/применение раскладки правил (только при `MCP_ALLOW_WRITE=true`) |

Ресурсы: `preferences://main` (весь `PREFERENCES.md`), `preferences://folder/{path}`; промпт
`apply_my_preferences`. Описания инструментов/параметров — на английском, тексты правил и интерфейс — на
русском. Детали — `docs/reference.md`, `docs/connect.md`.

## Конфигурация `.env`

Вся конфигурация — только в `.env`; схема и валидация — `packages/core/src/env.ts` (zod, хелперы
`envFields.ts`). При пустой обязательной переменной сервис не стартует и пишет, какую заполнить. Секреты не
логируются, не отдаются API и не попадают во фронтенд. Полный список и комментарии — `.env.example` и
`docs/configuration.md`.

- **Обязательные:** `OPENAI_API_KEY`, `MCP_TOKEN` (≥16 символов), `ADMIN_EMAIL`, `ADMIN_PASSWORD` (≥8).
- **Провайдеры:** `OPENAI_BASE_URL` (по умолчанию `https://api.openai.com/v1`), `OPENAI_STT_MODEL`
  (`whisper-1`), `OPENAI_LLM_MODEL` (`gpt-5.5`), `OPENAI_EMBED_MODEL` (`text-embedding-3-small`),
  `EMBED_DIM` (`1536`), `STT_LANGUAGE` (`ru`); отдельные `EMBED_BASE_URL`/`EMBED_API_KEY`/`EMBED_MODEL` и
  `LLM_BASE_URL`/`LLM_API_KEY`/`LLM_MODEL`; пустые `LLM_*`/`EMBED_*` наследуют `OPENAI_*` (на чужой
  `LLM_BASE_URL` ключ `OPENAI_API_KEY` не отправляется).
- **Веб/сервер:** `PUBLIC_URL` (`http://localhost:3000`), `WEB_PORT` (`3000`).
- **Qdrant:** `QDRANT_URL` (`http://qdrant:6333`), `QDRANT_API_KEY`, `QDRANT_COLLECTION` (`preferences`),
  `QDRANT_FOLDERS_COLLECTION` (`folders`).
- **Поведение:** `CONFLICT_SCORE` (`0.80`), `DUPLICATE_SCORE` (`0.60`), `SEARCH_TOP_K` (`10`),
  `MAX_AUDIO_MB` (`25`), `SEED_DEMO` (`false`), `LOG_LEVEL` (`info`), `MCP_ALLOW_WRITE` (`true`).
- **Вложения:** `ATTACH_MAX_PER_RULE` (`8`), `ATTACH_MAX_MB` (`5`), `MCP_IMAGES_ENABLED` (`true`),
  `MCP_MAX_IMAGES` (`6`), `MCP_MAX_IMAGES_MB` (`6`).
- **Бэкапы:** `BACKUP_INTERVAL_HOURS` (`24`), `BACKUP_KEEP` (`14`).
- **Ссылки интерфейса:** `TELEGRAM_URL`, `CONTACT_URL`, `STUDIO_URL`, `YOUTUBE_URL`, `STUDIO_NAME`.
- **Образы (compose/CI):** `REGISTRY_IMAGE`, `IMAGE_TAG` (не входят в env-схему core; читаются compose).

## Безопасность и доступ

- Веб: cookie `pm_session` (httpOnly, sameSite strict), все `/api/*` кроме health/auth; rate limit входа;
  пароль/токены не отдаются во фронтенд; `GET /api/status` отдаёт только модели/статусы/публичные ссылки.
- MCP: Bearer или `X-Api-Key` с `MCP_TOKEN`; write-инструменты только при `MCP_ALLOW_WRITE=true`;
  `get_preference_images` read-only всегда.
- Вложения: белый список PNG/JPEG/WebP/GIF по magic bytes, SVG запрещён; лимиты `ATTACH_MAX_*`/`MCP_MAX_*`;
  заголовки `nosniff`/`CSP sandbox`; путь только из UUID; имена файлов пользователя в путь не попадают.
- Данные: Qdrant и файлы — во внутренней сети/томах; наружу только nginx `web`.

## CI/CD и деплой

- **Локально/на сервере:** `docker compose up -d --build` с заполненным `.env`; наружу — `${WEB_PORT}`.
- **GitHub Actions** (`.github/workflows/ci.yml`): `lint` (ESLint + Prettier + typecheck), `test` (все
  workspaces, Qdrant как service `qdrant/qdrant:v1.19.1`), `build` (образы `api`, `mcp`, `backup`, `web` в
  `ghcr.io/<владелец>/<репозиторий>/<сервис>`; теги `short-sha`, `latest` на main, тег `v*`), `deploy`
  (`POST $DOKPLOY_WEBHOOK_URL`).
- **Dokploy:** compose-приложение из этого репозитория; в Environment — `.env` прода плюс `REGISTRY_IMAGE`,
  `IMAGE_TAG=latest`, `PUBLIC_URL=https://<домен>`; домен с HTTPS на сервис `web`. Откат — предыдущий
  `IMAGE_TAG` и Redeploy. Перенос данных — `scripts/push-dump.sh`; восстановление — раздел бэкапов в
  `docs/operations.md`.

## Документация

- [README.md](README.md) — что это, быстрый старт, команды.
- [STRUCTURE.md](STRUCTURE.md) — дерево папок и назначение.
- [MAP.md](MAP.md) — фича → модуль → файлы, точки входа, MCP-инструменты.
- [docs/configuration.md](docs/configuration.md) — все переменные `.env`.
- [docs/connect.md](docs/connect.md) — подключение клиентов к MCP.
- [docs/how-it-works.md](docs/how-it-works.md) — конвейер сохранения, уровни, наследование, гигиена.
- [docs/reference.md](docs/reference.md) — MCP, REST API, схема Qdrant.
- [docs/operations.md](docs/operations.md) — бэкапы, перенос, CI/CD, деплой.
- [docs/frontend.md](docs/frontend.md) — оформление, анимации, референсы.
