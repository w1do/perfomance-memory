# Карта репозитория: где что лежит

Быстрый поиск по фиче: **фича → модуль → файлы**. Точки входа — отдельный раздел, MCP-инструменты — таблица
ниже. Дерево папок с назначением — [STRUCTURE.md](STRUCTURE.md), архитектура — [ARCHITECTURE.md](ARCHITECTURE.md),
оформление интерфейса — [docs/frontend.md](docs/frontend.md).

## Точки входа

| Что запускается | Файл | Комментарий |
|---|---|---|
| core (вся логика) | `packages/core/src/core.ts` (`createCore`) | создаёт `Store`, `FolderService`, `PreferenceService`, `AttachmentService`, `HygieneService`, `TransferService`; `bootstrap({ owner })` |
| экспорты core | `packages/core/src/index.ts` | то, что импортируют api/mcp/backup |
| API | `apps/api/src/main.ts` → `apps/api/src/server.ts` | Fastify :8080, `bootstrap({ owner: true })`, маршруты `apps/api/src/routes/*` |
| MCP | `apps/mcp/src/main.ts` → `apps/mcp/src/server.ts` | FastMCP httpStream :8081, `/mcp`, health `/health`; `bootstrap({ owner: false })` |
| backup | `apps/backup/src/main.ts` | расписание `BACKUP_INTERVAL_HOURS`, `health.ts`, `restore.ts` |
| web | `apps/web/src/main.tsx` → `apps/web/src/App.tsx` | SPA: auth → `Login` или full-bleed приложение с рейлом/шапкой + `HomePage`/`FoldersPage` |
| локальная разработка web | `apps/web/vite.config.ts` | `npm run dev -w @preference-memory/web`, proxy `/api`/`/mcp` на `localhost:3000` |
| контейнеры | `docker-compose.yml`, `Dockerfile.node`, `apps/web/Dockerfile` | qdrant, api, mcp, backup, web |
| перенос данных | `scripts/push-dump.sh` | копия Qdrant + `data` + вложения на сервер |
| CI/CD | `.github/workflows/ci.yml` | lint → test → build (ghcr) → deploy (Dokploy) |

## Фичи → модули → файлы

### Дашборд «Обзор» (тёмный Overview)

- Страница: `apps/web/src/pages/HomePage.tsx` (пропсы `openFolder`, `openAllRules`) — сетка из пяти виджетов:
  `StatsCard` (график), `ActivityCalendar`, `CaptureCard`, `FoldersCard` (донат), `RecentCard`.
- Карточки: `apps/web/src/components/home/StatsCard.tsx`, `ActivityCalendar.tsx`, `FoldersCard.tsx`,
  `RecentCard.tsx`; общий `plural.ts`.
- Оболочка: `apps/web/src/App.tsx`, `components/fx/PageBackdrop.tsx` (`.canvas` в DOM, но скрыт за непрозрачным
  окном), `components/shell/Rail.tsx`, `components/Header.tsx`, `components/Decor.tsx`, `components/Footer.tsx`;
  full-bleed оболочка — `styles/shell.css`.
- Данные: `lib/api.ts` (`stats`, `list`, `folders`, `exportMd`, `status`), `hooks/useAsync.ts`,
  `hooks/useStatus.ts`, `hooks/useRuleTimeline.ts` (пагинация `api.list` по 500, до 10 страниц,
  `TIMELINE_LIMIT = 5000`, флаг `truncated`, кэш и перезагрузка по `CHANGE_EVENT`; усечение показывают
  `StatsCard` и `ActivityCalendar`), `lib/activity.ts` (`periodBins`, `dayCounts`, `calendarMonth`, `deltaOf`,
  `scoreOf`, `relativeDay`, `shortDate`) и тест `lib/activity.test.ts`.
- Стили: `apps/web/src/styles/tokens.css`, `tokens-fx.css`, `base.css`, `shell.css`, `card.css`, `home.css`,
  `components.css`, `controls.css`, `folders.css`, `mcp.css`, `attachments.css`, `roles.css`; порядок импортов —
  `styles/app.css`.
- API/core: `GET /api/stats`, `/api/preferences`, `/api/folders`, `/api/export.md`, `/api/status` —
  `apps/api/src/routes/meta.ts`, `routes/preferences.ts`, `routes/folders.ts`; реализация —
  `packages/core/src/preferences/query.ts` (`list`, `stats`), `folders/service.ts`.
- Иконки: `components/Icon.tsx`, `components/Decor.tsx`, `lib/assets.ts`, `assets/manifest.json`,
  `assets/missing.json`; активные каталоги — `assets/icons/` и `assets/decor/`.

### График активности и календарь

- Виджеты: `components/home/StatsCard.tsx` (12 столбцов: `months`/`weeks`, `created_at` правил, дельты периодов,
  кнопки «Найти дубли»/«Распределить по папкам»), `components/home/ActivityCalendar.tsx` (месячная сетка
  Пн–Вс, выбор дня, дельта к предыдущему дню, переход по месяцам).
- Логика: `hooks/useRuleTimeline.ts` (данные `/api/preferences`), `lib/activity.ts` + `lib/activity.test.ts`.
- Стили: `styles/home.css` (`.overview`, `.stat-chart`, `.chart*`, `.cal*`).
- API/core: `apps/api/src/routes/preferences.ts` (`GET /api/preferences`, `limit` до 500, `cursor`), `routes/meta.ts`
  (`/api/stats`); `packages/core/src/preferences/query.ts` (`list`, `stats`).

### Захват правила (голос/текст) и превью

- Веб: `apps/web/src/components/CaptureCard.tsx` (карточка помощи с реальными `stats`, полем ввода, микрофоном,
  подсказками и статусом), `components/capture/useCapture.ts` (`transcribe` → `preview` → превью),
  `MicButton.tsx`, `PipelineSteps.tsx`, `ExampleChips.tsx`, `capture/mic.css`, `capture/steps.css`,
  `hooks/useRecorder.ts`; `lib/api.ts` (`transcribe`, `preview`, `save`); превью — `components/PreviewModal.tsx`,
  `components/preview/PreviewTextSection.tsx`, `components/preview/PreviewMetaSection.tsx`, `lib/saveMessage.ts`.
- API: `apps/api/src/routes/transcribe.ts`, `routes/preferences.ts` (`/api/preferences/preview`,
  `POST /api/preferences`).
- Core: `preferences/preview.ts`, `preferences/draft.ts`, `preferences/save.ts`, `preferences/service.ts`,
  `preferences/conflict.ts`, `preferences/normalize.ts`, `preferences/guards.ts`, `ai/openai.ts`, `ai/prompts.ts`,
  `ai/schemas.ts`; `payloadTypes.ts`, `types.ts`.
- События: `lib/events.ts` (`FOCUS_MIC_EVENT`, `FILL_CAPTURE_EVENT`, `HELP_OPEN_EVENT`, `MCP_OPEN_EVENT`).
- Тесты: `packages/core/test/pipeline.test.ts`, `apps/api/test/api.test.ts`.

### Папки, донат и проекты

- Веб: `components/home/FoldersCard.tsx` — интерактивный SVG-донат по верхнеуровневым папкам
  (`api.folders`, топ-5 + «Другое» при >5; сегменты-круги и легенда открывают папку, «Другое» — все),
  инсайт «Лидер — «…»: N из M правил», пустое состояние и скелетон. `pages/FoldersPage.tsx` — корневой
  сегмент «Папки»/«Все правила» (принимает `view?: 'rules'`, синхронизирует `view` в URL при смене вкладки,
  «Папки» чистит устаревший `?q=`), корневая панель (поиск, «Дерево папок», `SchemaActions`, «Новая папка»),
  сетка `FolderCard`, `FilterBar` + `.rules-grid`, `FolderDrawer`, модалка `PREFERENCES.md`. `api.list`
  (`limit=200`) и `api.facets` запрашиваются лениво — только при `rulesActive` (открыта папка, вкладка
  «Все правила», поиск или фильтры); в корне на «Папки» — только дерево и превью карточек, счётчики табов —
  из `folderTotals`.
  `components/FilterBar.tsx` — `RulesSearch`, сегмент полярности, «Только жёсткие», поповер фасетов
  (`domain`/`applies_to`/`constraint_metrics`/`tags`), активные чипы. `components/FolderTree.tsx` — дерево
  в drawer. `components/folders/*`: `FolderCard`, `FolderDrawer`, `FolderHeaderCard`, `TreeNode`,
  `EmptyState`. `hooks/useFolderActions.ts` (создание/переименование/удаление), `hooks/useFolderPreviews.ts`
  (превью 2 правил по `api.list`; результат по папке — `{ items, error }`, ошибка одной папки не ломает
  остальные), `lib/folders.ts` (+ `folders.test.ts`: сортировка, `canMoveFolder`, крошки, полярность,
  фасеты). `hooks/useRoute.ts` — `parseRoute`/`routeUrl` и `useRoute` для `/folders?path=&q=&view=rules`
  (пустой `path=` → `null`, неизвестный `view` игнорируется; `useRoute.test.ts` — 5 тестов); `App.tsx`
  передаёт `view` в `FoldersPage`; `lib/api.ts` (`folders`, `createFolder`, `updateFolder`, `removeFolder`,
  `facets`, `list`).
- API: `apps/api/src/routes/folders.ts`, `routes/meta.ts`, `routes/preferences.ts`.
- Core: `folders/service.ts`, `folders/tree.ts`, `folders/payload.ts`, `preferences/query.ts`,
  `preferences/service.ts`; тесты — `packages/core/test/folders.test.ts`, `apps/api/test/api.test.ts`.
- Стили: `styles/folders.css` (`.folder-grid`, `.folder-card*`, `.folder-hero*`, `.filterbar*`, `.filters*`,
  `.rules-grid`, `.drawer*`, `.tree-*`, `.empty-state*`, `.pref-card*`), `styles/home.css` (`.donut*`).
- Ограничения v2: счётчики like/dislike и полярность — по загруженным правилам (`limit=200`); превью — `limit=2`;
  запросы правил/фасетов ленивые (`rulesActive`); drawer модальный, поэтому перенос правила перетаскиванием в
  дерево недоступен (см. `openspec/changes/folders-premium-ux/design.md`).

### Последние правила и «Индекс любви»

- Веб: `components/home/RecentCard.tsx` — `api.list({ limit: 6 })`, строки: дата + относительное время, статус-
  пилюля полярности, `statement`, `strength/5`; наверху «Индекс любви» (`scoreOf(like, dislike)`, 20 штрихов);
  кнопка «+» шлёт `FOCUS_MIC_EVENT`; футер «Все правила» (`chevron-right` + `.icon--plain`, без поворота)
  вызывает `onOpenAllRules` → `App.openAllRules` → `/folders?view=rules`; клик по строке — в папку правила.
- Логика: `lib/activity.ts` (`scoreOf`, `shortDate`, `relativeDay`); `lib/api.ts` (`list`, `stats`);
  `hooks/useAsync.ts`.
- Стили: `styles/home.css` (`.recent*`, `.score-bars`, `.status-pill`).

### Главный файл `PREFERENCES.md`

- Веб: `components/home/MainFileCard.tsx` (`MainFileModal`) — превью через `api.exportMd()`, скачивание
  `/api/export.md`; открывается из рейла (`Rail.tsx`) через `App.tsx`.
- API: `GET /api/export.md` — `apps/api/src/routes/meta.ts`.
- Core: `export/markdown.ts`, `export/writer.ts`, `core.ts` (`rebuildMainFile`).
- MCP: ресурс `preferences://main` — `apps/mcp/src/resources.ts`.
- Тесты: `packages/core/test/markdown.test.ts`.

### MCP-подключение

- Веб: `components/mcp/McpModal.tsx` (диалог: адрес, копирование, инструкция; `pm.mcp.copied`),
  `McpClientPanel.tsx`, `McpSteps.tsx`, `McpStatusColumn.tsx`, `McpCodeBlock.tsx`, `snippets.ts`;
  `components/shell/Rail.tsx` (`plug`), `App.tsx` (`MCP_OPEN_EVENT`), `hooks/useClipboard.ts`,
  `hooks/useStatus.ts`, `lib/prefs.ts`.
- API: `GET /api/status` — `apps/api/src/routes/meta.ts`.
- MCP-сервер: `apps/mcp/src/main.ts`, `server.ts`, `auth.ts`, `resources.ts`, `tools/*`.
- Документация/навык: `docs/connect.md`, `skills/preference-memory/SKILL.md`,
  `skills/preference-memory/references/connect.md`, `skills/preference-memory/scripts/*`.

### Подсказки и уведомления

- Веб: `components/onboarding/HowToCard.tsx` (`HelpModal`), `components/Header.tsx` (кнопка с иконкой `chat`
  открывает `HelpModal`; точка `#FF812E` — пока подсказки не скрыты и пользователь не открыл папки
  (`pm.visited.folders`) или не скопировал MCP-адрес (`pm.mcp.copied`)), `App.tsx` (`HELP_OPEN_EVENT`),
  `hooks/useHints.ts`, `lib/prefs.ts` (`PrefKey`), `components/capture/ExampleChips.tsx` (подстановка примера
  через `FILL_CAPTURE_EVENT`), `lib/events.ts`.
- Гигиена: кнопки в `components/home/StatsCard.tsx` открывают `components/hygiene/HygieneModal.tsx` и
  `PlacementModal.tsx`; `components/hygiene/DuplicateGroupCard.tsx`.
- API/core: `apps/api/src/routes/hygiene.ts`; `packages/core/src/preferences/hygiene.ts`, `duplicates.ts`,
  `merge.ts`, `placement.ts`, `attachments/hygiene.ts`.

### Референсы-картинки (вложения)

- Веб: `components/attachments/AttachmentStrip.tsx`, `AttachmentSection.tsx`, `AttachmentDraftSection.tsx`,
  `AttachmentPicker.tsx`, `AttachmentTile.tsx`, `useAttachments.ts`, `components/preference/PreferenceEditor.tsx`,
  `components/PreviewModal.tsx`, `components/ui/Lightbox.tsx`, `components/PreferenceCard.tsx`,
  `lib/api.ts` (upload/update/remove/attachmentUrl), `lib/attachments.ts`, `lib/imagePrep.ts`,
  `lib/uploadAttachments.ts`.
- API: `apps/api/src/routes/attachments.ts`, `routes/hygiene.ts` (`/api/hygiene/attachments*`).
- Core: `attachments/paths.ts`, `schemas.ts`, `validate.ts`, `service.ts`, `images.ts`, `hygiene.ts`;
  `preferences/save.ts` (дубль), `preferences/merge.ts`, `folders/service.ts` (удаление), `backup/snapshot.ts`.
- MCP: `apps/mcp/src/tools/common.ts`, `context.ts`, `folders.ts`, `search.ts`, `images.ts`.
- Тесты: `packages/core/test/attachments*.test.ts`, `backup-attachments.test.ts`,
  `apps/api/test/attachments.test.ts`, `apps/mcp/test/images.test.ts`.

### Экспорт/импорт схемы

- Веб: `components/schema/SchemaActions.tsx` (в `FolderTree.tsx`), `ExportModal.tsx`, `ImportModal.tsx`,
  `ImportPreviewBody.tsx`, `ImportReportBody.tsx`, `CheckTree.tsx`, `lib/schemaFile.ts`, `lib/schemaTypes.ts`.
- API: `apps/api/src/routes/transfer.ts`.
- Core: `transfer/service.ts`, `format.ts`, `export.ts`, `preview.ts`, `apply.ts`, `select.ts`, `rules.ts`,
  `folders.ts`, `tree.ts`, `dedup.ts`, `embed.ts`, `write.ts`, `parse.ts`, `keys.ts`, `types.ts`;
  тесты — `packages/core/test/transfer-*.test.ts`, `apps/api/test/transfer.test.ts`.
- OpenSpec: `openspec/changes/export-import-schema/`.

### Вход, сессия, доступ

- Веб: `pages/Login.tsx` (сохраняет введённый email в `pm.account` после успешного входа), `App.tsx`
  (`api.me`, `AUTH_EVENT`, выход), `components/Header.tsx` (чип: email из `lib/prefs.ts` `readAccountEmail`,
  имя — часть до `@`, меню со ссылками и выходом), `lib/api.ts` (`me`, `login`, `logout`, `AUTH_EVENT`),
  `lib/prefs.ts` (`writeAccountEmail`, `readAccountEmail`).
- API: `apps/api/src/auth.ts` (cookie `pm_session`, `/api/auth/me|login|logout`, защита всех `/api/*`),
  `apps/api/src/rateLimit.ts`, `errors.ts`.
- Конфигурация: `ADMIN_EMAIL`, `ADMIN_PASSWORD` — `packages/core/src/env.ts`, `.env.example`.
- MCP-доступ отдельный: `apps/mcp/src/auth.ts` (`MCP_TOKEN`).

### Оформление и иконки web

- Токены: `apps/web/src/styles/tokens.css` (единственная тёмная тема: `#080808`, `#111113`, `#242426`,
  акценты, шрифты Inter/JetBrains Mono, `--text-h1: 30px`, `--text-body: 14px`, `--text-caption: 12px`,
  метрики 38 px, motion 240/280/200/40), `tokens-fx.css` (`--radius-card: 18px`, `--rail-w: 60px`,
  `--header-h: 68px` — 60 на ≤899, `--z-drawer: 45`, z-слои), `app.css` (порядок импортов). Оболочка
  full-bleed: `.app-window` 100% × `100dvh`, без рамки и радиуса; геометрия окна и внешние поля удалены.
- Стили: `base.css` (типографика, фокус, скелетоны, reduced-motion), `shell.css` (full-bleed оболочка, рейл,
  шапка, логин; `.canvas` с сеткой в DOM, но скрыт),
  `card.css`, `components.css`, `controls.css`, `roles.css`, `home.css`, `folders.css`, `mcp.css`,
  `attachments.css`; локальные `components/capture/mic.css`, `steps.css`.
- Иконки/декор: `components/Icon.tsx` (CSS-маска `currentColor`), `components/Decor.tsx`, `lib/assets.ts`
  (`IconName`, `iconUrl`, `decorUrl`), `assets/icons/` (активные), `assets/decor/` (активные),
  `assets/manifest.json`, `assets/missing.json`. Каталоги `assets/icons3d/`, `assets/illustrations/`,
  `assets/backgrounds/` остаются в репозитории, но `lib/assets.ts` их больше не подключает.
- Документация: `docs/frontend.md`; изменения — `openspec/changes/dashboard-overview-redesign/`,
  `openspec/changes/folders-premium-ux/` (UI/UX v2, реализовано, на приёмке).

## MCP-инструменты

| Инструмент | Файл | Условие регистрации |
|---|---|---|
| `get_context_for_task` | `apps/mcp/src/tools/context.ts` | всегда |
| `get_preferences` | `apps/mcp/src/tools/search.ts` | всегда |
| `get_folder` | `apps/mcp/src/tools/folders.ts` | всегда |
| `list_folders` | `apps/mcp/src/tools/folders.ts` | всегда |
| `list_projects` | `apps/mcp/src/tools/folders.ts` | всегда |
| `get_project` | `apps/mcp/src/tools/folders.ts` | всегда |
| `get_preference_images` | `apps/mcp/src/tools/images.ts` | всегда (read-only, вне `MCP_ALLOW_WRITE`) |
| `add_preference` | `apps/mcp/src/tools/write.ts` | `MCP_ALLOW_WRITE=true` |
| `redistribute_rules` | `apps/mcp/src/tools/placement.ts` | `MCP_ALLOW_WRITE=true` |

Регистрация — `apps/mcp/src/server.ts`; общий хелпер вывода/логирования — `apps/mcp/src/tools/common.ts`;
ресурсы и промпт — `apps/mcp/src/resources.ts`; авторизация — `apps/mcp/src/auth.ts`. Подробные параметры и
ответы — [docs/reference.md](docs/reference.md).

## Документация `docs/`

| Файл | О чём |
|---|---|
| [docs/configuration.md](docs/configuration.md) | все переменные `.env` |
| [docs/connect.md](docs/connect.md) | подключение Claude Code, Claude Desktop, ChatGPT; навык; правила для проектов |
| [docs/frontend.md](docs/frontend.md) | тёмный Overview v2, токены/размеры, экран «Папки» (карточки, фильтры, drawer), виджеты, иконки, анимации, адаптив, референсы |
| [docs/how-it-works.md](docs/how-it-works.md) | конвейер сохранения, уровни, наследование, гигиена |
| [docs/operations.md](docs/operations.md) | бэкапы, восстановление, перенос, CI/CD и деплой |
| [docs/reference.md](docs/reference.md) | MCP, REST API, схема Qdrant |
| [docs/screenshots/01-login.png](docs/screenshots/01-login.png) | экран входа (1440×900) |
| [docs/screenshots/02-overview.png](docs/screenshots/02-overview.png) | «Обзор» (1440×900) |
| [docs/screenshots/03-folders.png](docs/screenshots/03-folders.png) | корень «Папки»: карточки папок (1440×900) |
| [docs/screenshots/04-folder-rules.png](docs/screenshots/04-folder-rules.png) | папка с правилами (1440×900) |
| [docs/screenshots/05-folders-tree.png](docs/screenshots/05-folders-tree.png) | drawer «Дерево папок» (1440×900) |
| [docs/screenshots/06-all-rules.png](docs/screenshots/06-all-rules.png) | вкладка «Все правила» с фильтром (1440×900) |
| [docs/screenshots/07-preview-modal.png](docs/screenshots/07-preview-modal.png) | модалка превью правила (1440×900) |
| [docs/screenshots/08-mcp-connect.png](docs/screenshots/08-mcp-connect.png) | модалка подключения MCP (1440×900) |
| [docs/screenshots/09-mobile-folders.png](docs/screenshots/09-mobile-folders.png) | мобильный вид «Папки» (390×844) |
| [docs/screenshots/10-mobile-overview.png](docs/screenshots/10-mobile-overview.png) | мобильный вид «Обзор» (390×844) |

## Где менять чаще всего

| Задача | Куда идти |
|---|---|
| Новое правило/обогащение/поиск | `packages/core/src/preferences/*`, `qdrant/*` |
| Новый REST-маршрут | `apps/api/src/routes/*` + `server.ts` + `docs/reference.md` |
| Новый MCP-инструмент | `apps/mcp/src/tools/*` + `server.ts` + `docs/reference.md` + `docs/connect.md` |
| Переменная `.env` | `packages/core/src/env.ts` + `.env.example` + `docs/configuration.md` + `ARCHITECTURE.md` |
| Токены/визуал web | `apps/web/src/styles/tokens.css`, `tokens-fx.css`, `shell.css`, `home.css`, компоненты; иконки — только CMS |
| Виджет Overview | `apps/web/src/components/home/*`, `pages/HomePage.tsx`, `styles/home.css` |
| Экран «Папки» | `apps/web/src/pages/FoldersPage.tsx`, `components/folders/*`, `components/FilterBar.tsx`, `components/FolderTree.tsx`, `hooks/useFolder*.ts`, `lib/folders.ts`, `styles/folders.css` |
| Временной ряд/график/календарь | `apps/web/src/hooks/useRuleTimeline.ts`, `lib/activity.ts` |
| Модалки/навигация | `apps/web/src/App.tsx`, `components/shell/Rail.tsx`, `components/Header.tsx`, `components/Modal.tsx` |
| Документация корня | `README.md`, `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md`, `docs/*` |
| OpenSpec-изменение | `openspec/changes/<name>/` (proposal, design, tasks, specs) |
| Бэкапы/деплой | `apps/backup/*`, `packages/core/src/backup/*`, `.github/workflows/ci.yml`, `docs/operations.md` |
