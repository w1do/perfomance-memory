# Справочник: MCP и данные

Инструменты MCP, REST API, схема Qdrant.

### Что умеет MCP-сервер (FastMCP, Streamable HTTP, путь `/mcp`)

| Инструмент | Что делает |
|---|---|
| `get_context_for_task({ task, applies_to?, top_k?, include_images? })` | Главный. Определяет domain/project задачи, фильтрует по индексам, отдаёт правила по папкам со всеми constraints и отдельным блоком «Жёсткие ограничения»; правила работы агента (домен `ai_assistants`) — в каждой задаче разделом «Как работать агенту». `include_images` по умолчанию `true`: после текста — картинки-референсы правил блоками `image` с текстовой меткой перед каждой, в пределах `MCP_MAX_IMAGES` и `MCP_MAX_IMAGES_MB` |
| `get_preferences({ query, folder?, domain?, project?, polarity?, applies_to?, tags?, top_k?, include_images? })` | Фильтр по метаданным + гибридный поиск; картинки — только при `include_images: true` |
| `get_folder({ path, cursor?, limit?, include_images? })` | Папка с вложенными; большие ветки — постранично (`next_cursor`); картинки — только при `include_images: true` |
| `list_folders()`, `list_projects()`, `get_project({ name, cursor?, include_images? })` | Дерево, проекты, правила проекта; у `get_project` картинки — только при `include_images: true` |
| `get_preference_images({ rule_id, image_ids?, max_images? })` | Read-only, доступен всегда, в том числе при `MCP_ALLOW_WRITE=false`: метки и блоки `image` картинок правила в порядке вложений. `image_ids` ограничивает выбор, `max_images` по умолчанию равен `MCP_MAX_IMAGES` и сверху ограничен им же |
| `add_preference({ text, project? })` | Тот же конвейер, что в интерфейсе, `source="mcp"` (только при `MCP_ALLOW_WRITE=true`) |
| `redistribute_rules({ apply? })` | «Распределить»: план переносов общих правил по папкам; с `apply: true` — перенос и удаление опустевших папок (только при `MCP_ALLOW_WRITE=true`) |

Ресурсы: `preferences://main` (весь `PREFERENCES.md`), `preferences://folder/{path}` (ветка; путь через `/`,
URL-кодированный). Промпт: `apply_my_preferences`.

## Референсы-картинки в ответах MCP

У правила с картинками в тексте появляется строка — в ответах инструментов, в ресурсах и в `PREFERENCES.md`. У
правила без картинок текст остаётся прежним:

```
  референсы: 2 — 2f1c8a4e-…(«hero»), 9ab012cd-…(«карусель, крупные карточки») — картинки: get_preference_images(<rule_id>)
```

Полные UUID вложений нужны для `image_ids`; подпись в строке усечена до 40 символов, без подписи — «без подписи».
Картинки идут после текста, порядок: правила в порядке ранжирования, внутри правила — порядок загрузки. Что не
влезло в `MCP_MAX_IMAGES` и `MCP_MAX_IMAGES_MB`, перечисляется в конце текста строкой «Не приложено по лимиту: N —
запросите get_preference_images(<rule_id>)». Файла нет или он не читается — вместо картинки текстовая заметка
«картинка недоступна: <attachment_id>», инструмент не падает. При `MCP_IMAGES_ENABLED=false` блоков `image` нет ни в
одном инструменте, `get_preference_images` отвечает текстом «Выдача картинок выключена (MCP_IMAGES_ENABLED=false)».

## Qdrant: payload и индексы

Коллекция `QDRANT_COLLECTION`, именованные векторы `dense` (EMBED_DIM, Cosine) и `sparse` (modifier idf).
Любой запрос сначала сужается фильтром по метаданным, потом ранжируется (prefetch dense + sparse, слияние RRF).

| Поле | Тип | Индекс |
|---|---|---|
| `id` | uuid | — (id точки) |
| `statement`, `details` | string / null | text (multilingual, lowercase) |
| `raw_text` | string | — |
| `polarity` | `like` \| `dislike` | keyword |
| `domain` | string | keyword |
| `project` | string / null | keyword |
| `applies_to[]`, `tags[]` | string[] | keyword |
| `attachments[]` | `{ id, mime, ext, size, width, height, sha256, caption, original_name, created_at }[]` — порядок = порядок загрузки = порядок выдачи агенту | — (массив объектов Qdrant не индексирует: единственное отступление от правила «индексируется каждое поле») |
| `attachment_count` | integer, равно `attachments.length` | integer (по нему фильтр `with_attachments`) |
| `constraints[]` | `{ metric, operator, value, unit }[]` | — (ищутся через `constraint_metrics`) |
| `constraint_metrics[]` | string[] | keyword |
| `level` | `hard` «жёстко» \| `default` «по умолчанию» \| `taste` «вкус» | keyword |
| `strength` | 5 / 3 / 1 — выводится из `level` (поле из ТЗ, фильтр `min_strength`) | integer |
| `why` | string / null — «почему», только со слов пользователя | text |
| `example_good`, `example_bad` | string / null — пример «так» / «не так» | — |
| `language` | string | keyword |
| `folder_id` | uuid | keyword |
| `folder_name` | string | — |
| `folder_path[]` | string[] | — |
| `folder_ancestors[]` | все префиксы пути: `Программирование`, `Программирование/Код`, … | keyword |
| `folder_depth` | integer | integer |
| `source` | `voice` \| `text` \| `mcp` | keyword |
| `is_active` | boolean | bool |
| `distinct_from[]` | id правил, помеченных «не дубли» | keyword |
| `history[]` | прежние версии с причиной | — |
| `created_at`, `updated_at` | ISO datetime | datetime |

Байты картинок лежат на диске: `data/attachments/<preference_id>/<attachment_id>.<ext>` — общий volume `data` у `api`
и `mcp`, пишет только `api`, `mcp` читает. В payload — только метаданные, base64 там нет. Путь строится только из
UUID и расширения из белого списка, формат определяется по магическим байтам (PNG, JPEG, WebP, GIF; SVG
отклоняется). Правило, сохранённое до появления вложений, читается как `attachments: []`,
`attachment_count: 0` — миграция не нужна.

Коллекция `QDRANT_FOLDERS_COLLECTION`: вектор `dense` по «имя + описание + путь»; payload `{ id, name, parent_id,
path[], ancestors[], depth, domain, description, preference_count, created_at }`; индексы keyword на `parent_id`,
`ancestors`, `domain`, integer на `depth`.

Служебная коллекция `<QDRANT_COLLECTION>__service` хранит одну точку с конфигурацией эмбеддингов (модель,
размерность, версия схемы) — по ней api замечает смену модели и переиндексирует данные.

При переименовании или переносе папки вложенные точки обновляются одним батчем `set_payload`
(`folder_path`, `folder_ancestors`, `folder_depth`, `folder_name`).

## REST API (для интерфейса)

`POST /api/transcribe` (webm/ogg/mp3/m4a до `MAX_AUDIO_MB`) · `POST /api/preferences/preview` ·
`POST /api/preferences` (`{ text | preview, source }` → `{ action, preference, replaced? }`) ·
`GET /api/preferences` (фильтры `folder` — с вложенными, `domain`, `project`, `polarity`, `applies_to`, `tags`,
`metric`, `level`, `min_strength`, `updated_after`, `with_attachments` — только правила с картинками; `q` —
гибридный поиск) · `PATCH/DELETE /api/preferences/:id` ·
`GET/POST/PATCH/DELETE /api/folders` · `GET /api/facets` · `GET /api/stats` · `GET /api/export.md` ·
`GET /api/hygiene/duplicates` · `POST /api/hygiene/merge` (`{ keep, remove[] }`) ·
`POST /api/hygiene/distinct` (`{ ids[] }`) · `GET /api/status` (сервисы и активные модели, без секретов) · `GET /api/health`.

Референсы-картинки — четыре маршрута правила и два маршрута гигиены (все только с cookie-сессией `pm_session`;
отдельного публичного адреса для файлов нет):

- `POST /api/preferences/:id/attachments` — `multipart/form-data`: 1..N файлов в поле `files`, необязательное поле
  `caption` (≤ 200 символов) применяется ко всем файлам запроса → `{ attachments, attachment_count }`.
- `GET /api/preferences/:id/attachments/:attId` — бинарь с `Content-Type` из сохранённого `mime`,
  `Cache-Control: private, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`,
  `Content-Security-Policy: default-src 'none'; sandbox`, `Content-Disposition: inline`.
- `PATCH /api/preferences/:id/attachments/:attId` — `{ "caption": "hero" | null }` → `{ attachments,
  attachment_count }`; векторы правила не пересчитываются.
- `DELETE /api/preferences/:id/attachments/:attId` — → `{ attachments, attachment_count }`.
- `GET /api/hygiene/attachments` — `{ orphans, broken, total_files }`: файлы без ссылки в payload и ссылки без файла;
  `POST /api/hygiene/attachments/clean` — удаляет осиротевшие файлы и снимает битые ссылки, отвечает
  `{ removed_files, broken_removed }`.
- `POST /api/export/schema` → `{ package, attachments: { rules } }`: картинки в пакет не входят, формат пакета
  прежний, `attachments.rules` — сколько правил выборки содержат референсы.

Ошибки загрузки: `400` — нет файлов или подпись длиннее 200 символов, `401` — нет сессии, `404` — нет правила или
вложения (или файла на диске), `413` — файл больше `ATTACH_MAX_MB`, `415` — формат не поддержан или файл не
читается, `422` — превышен `ATTACH_MAX_PER_RULE`. Поле `attachments` в обычном `PATCH /api/preferences/:id` → `400`:
вложения меняются только маршрутами выше.
