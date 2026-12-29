# Структура репозитория

Дерево соответствует текущему состоянию `perfomance-memory`. Назначение — быстро понять, где лежит сервис,
логика и документация. Карта «фича → файлы» — в [MAP.md](MAP.md), архитектура — в
[ARCHITECTURE.md](ARCHITECTURE.md).

```
perfomance-memory/
├── README.md                  # что это, быстрый старт, команды, ссылки на документацию
├── ARCHITECTURE.md            # сервисы, потоки данных, хранилища, env, деплой
├── STRUCTURE.md               # этот файл: дерево и назначение папок
├── MAP.md                     # где что лежит: фича → модуль → файлы, точки входа, MCP
├── CLAUDE.md                  # постоянный контекст проекта для агентов
├── CHANGELOG.md               # история изменений
├── LICENSE                    # PolyForm Noncommercial 1.0.0
├── package.json               # npm workspaces и общие скрипты (build/typecheck/test/lint/format)
├── package-lock.json
├── tsconfig.base.json         # общий strict-TS конфиг (NodeNext, noUncheckedIndexedAccess)
├── eslint.config.js           # ESLint + react-hooks для apps/web
├── .prettierrc.json           # Prettier
├── .prettierignore
├── .gitignore                 # node_modules, dist, .env, data/, логи, локальные настройки
├── .env.example               # единственный шаблон конфигурации
├── docker-compose.yml         # qdrant, api, mcp, backup, web; тома qdrant_data/data/backups
├── Dockerfile.node            # сборка/запуск Node-сервисов (api/mcp/backup)
├── .dockerignore
├── .claude/
│   └── settings.json          # хук проверки предпочтений перед правкой файлов (локальная настройка)
├── .github/
│   └── workflows/ci.yml       # lint → test → build образов → deploy (Dokploy webhook)
├── docs/                      # тематическая документация
│   ├── configuration.md       # все переменные .env
│   ├── connect.md             # подключение Claude Code/Desktop, ChatGPT, навык
│   ├── frontend.md            # тёмный Overview v2: токены/размеры, экран «Папки», виджеты, иконки, анимации, адаптив, референсы
│   ├── how-it-works.md        # конвейер сохранения, уровни, наследование, гигиена
│   ├── operations.md          # бэкапы, восстановление, перенос, CI/CD, деплой
│   ├── reference.md           # MCP, REST API, схема Qdrant
│   └── screenshots/           # 10 PNG интерфейса UI/UX v2 (1440×900 и 390×844)
├── openspec/
│   ├── config.yaml            # schema: spec-driven
│   └── changes/
│       ├── reference-images/          # референсы-картинки (proposal/design/tasks/specs)
│       ├── export-import-schema/      # экспорт/импорт схемы
│       ├── parallel-save-coalesced-refresh/ # параллельное сохранение и коалесцированный refresh
│       ├── dashboard-overview-redesign/     # тёмный Overview (proposal/design/tasks/specs)
│       └── folders-premium-ux/              # UI/UX v2: экран «Папки», типографика, drawer (proposal/design/tasks/specs)
├── packages/
│   └── core/                  # бизнес-логика, единственный слой с правилами
│       ├── package.json
│       ├── vitest.config.ts   # тесты, Qdrant поднимается globalSetup
│       ├── src/
│       │   ├── core.ts        # createCore, сборка сервисов, bootstrap, exportMarkdown
│       │   ├── index.ts       # публичные экспорты core
│       │   ├── env.ts         # zod-схема .env, loadConfigOrExit
│       │   ├── envFields.ts   # хелперы int/bool/url/required для env
│       │   ├── types.ts       # публичные типы (PreferencePayload, FolderNode, Preview, SaveResult…)
│       │   ├── payloadTypes.ts # payload правила/папки/фильтра
│       │   ├── level.ts       # уровни правил и strength
│       │   ├── logger.ts      # pino-логгер
│       │   ├── ai/            # AiProvider, OpenAI-совместимый провайдер, промпты, схемы, дубли
│       │   ├── attachments/   # пути/валидация/сервис/выборка картинок/гигиена вложений
│       │   ├── backup/        # снапшоты Qdrant, retention, восстановление
│       │   ├── context/       # get_context_for_task: выборка и scope
│       │   ├── export/        # сборка PREFERENCES.md и запись файла
│       │   ├── folders/       # дерево папок, payload, сервис CRUD/перенос
│       │   ├── preferences/   # черновик, превью, сохранение, конфликт, дубли, гигиена,
│       │   │                  # размещение, запросы, обновление, merge, миграция, refresh
│       │   ├── qdrant/        # клиент, схема/индексы, store, фильтры, дефолты payload, reindex
│       │   ├── seed/          # демо-данные (SEED_DEMO)
│       │   ├── text/          # BM25, токенизация, стемминг, fuzzy, упоминания, targets
│       │   └── transfer/      # экспорт/импорт схемы (формат, preview, apply, dedup, embed…)
│       └── test/              # vitest-тесты core (Qdrant, attachments, backup, concurrency…)
├── apps/
│   ├── api/
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── main.ts        # bootstrap(owner:true), Fastify listen :8080
│   │   │   ├── server.ts      # сборка Fastify, cookie/multipart, регистрация маршрутов
│   │   │   ├── auth.ts        # сессия pm_session, /api/auth/*, защита /api/*
│   │   │   ├── errors.ts      # единый errorHandler (Zod/домен/HTTP)
│   │   │   ├── query.ts       # zod-схемы query-параметров и фильтров
│   │   │   ├── rateLimit.ts   # лимит попыток входа
│   │   │   └── routes/        # meta, preferences, attachments, folders, hygiene, transcribe, transfer
│   │   └── test/              # api-тесты (auth, preferences, hygiene, attachments, import/export)
│   ├── mcp/
│   │   ├── package.json
│   │   ├── src/
│   │   │   ├── main.ts        # FastMCP httpStream :8081, endpoint /mcp, health /health
│   │   │   ├── server.ts      # buildMcpServer, регистрация tools/resources
│   │   │   ├── auth.ts        # Bearer/X-Api-Key MCP_TOKEN (timingSafeEqual)
│   │   │   ├── resources.ts   # preferences://main, preferences://folder/{path}, промпт
│   │   │   └── tools/         # context, search, folders, images, write, placement, common
│   │   └── test/              # in-memory MCP-тесты (включая images)
│   ├── backup/
│   │   ├── package.json
│   │   └── src/               # main.ts (расписание), paths.ts, health.ts, restore.ts
│   └── web/
│       ├── package.json       # react/react-dom; vite, tailwind, vitest
│       ├── index.html         # SPA, color-scheme: dark, шрифты Inter 400/500/600 + JetBrains Mono
│       ├── vite.config.ts     # React + Tailwind, proxy /api,/mcp → localhost:3000
│       ├── tailwind.config.ts # классы Tailwind из CSS-переменных
│       ├── vitest.config.ts   # node-тесты src/**/*.test.ts
│       ├── tsconfig.json
│       ├── Dockerfile         # сборка web → nginx 1.29-alpine
│       ├── nginx.conf         # статика + прокси /api, /mcp; /healthz
│       └── src/
│           ├── main.tsx       # монтирование App, импорт styles/app.css
│           ├── App.tsx        # auth, full-bleed оболочка (PageBackdrop скрыт, Rail, Header, страницы, Footer),
│           │                  # модалки McpModal/MainFileModal/HelpModal, события, openAllRules → ?view=rules
│           ├── pages/         # HomePage (Overview, openAllRules), FoldersPage (view?), Login
│           ├── components/
│           │   ├── shell/     # Rail.tsx — рейл: обзор, папки, MCP, главный файл, выход
│           │   ├── home/      # StatsCard (график), ActivityCalendar, FoldersCard (донат),
│           │   │              # RecentCard, MainFileCard (MainFileModal), plural.ts
│           │   ├── capture/   # useCapture, MicButton, PipelineSteps, ExampleChips, mic.css, steps.css
│           │   ├── attachments/ # полоса миниатюр, секция/пикер/плитка, черновик, useAttachments
│           │   ├── folders/   # FolderCard (карточка папки с превью), FolderDrawer (slide-over), FolderHeaderCard
│           │   │              # (крошки/счётчики), TreeNode (строки дерева), EmptyState
│           │   ├── hygiene/   # модалки дублей и размещения
│           │   ├── mcp/       # McpModal, McpClientPanel, McpSteps, McpStatusColumn, McpCodeBlock, snippets
│           │   ├── onboarding/ # HowToCard.tsx — HelpModal (подсказки, шаги, примеры)
│           │   ├── preference/ # редактор, история, rationale
│           │   ├── preview/   # секции PreviewModal
│           │   ├── schema/    # экспорт/импорт и превью/отчёт
│           │   ├── brand/     # StudioCard
│           │   ├── ui/        # Card, Lightbox, Tip
│           │   └── fx/        # PageBackdrop (canvas + сетка в DOM, скрыты за непрозрачным окном)
│           │                  # верхние компоненты: Badges, CaptureCard, ConstraintEditor, Decor,
│           │                  # Field, FilterBar, FolderTree, Footer, Header, Icon, Level, Modal,
│           │                  # PreferenceCard, PreviewModal, Toasts
│           ├── hooks/         # useAsync, useClipboard, useCopyRule, useDebounced, useFolderActions,
│           │                  # useFolderPreviews, useHints, useRecorder, useRoute (+ test: parseRoute/routeUrl),
│           │                  # useRuleTimeline, useStatus
│           ├── lib/           # api.ts, types.ts, assets.ts, activity.ts (+test), prefs.ts, events.ts,
│           │                  # attachments.ts, folders.ts (+test), imagePrep.ts, clipboardRule.ts (+test),
│           │                  # clipboardText.ts, formatRuleForClipboard.ts (+test), roles.ts, saveMessage.ts,
│           │                  # schemaFile.ts, schemaTypes.ts, targets.ts, uploadAttachments.ts
│           ├── styles/        # app.css (порядок импортов), tokens.css, tokens-fx.css, base.css,
│           │                  # shell.css, components.css, controls.css, card.css, home.css, folders.css,
│           │                  # mcp.css, attachments.css, roles.css
│           └── assets/        # icons/ и decor/ — активные ассеты CMS (manifest.json, missing.json);
│                              # icons3d/, illustrations/, backgrounds/ остаются в репозитории,
│                              # но lib/assets.ts их больше не подключает
├── scripts/
│   └── push-dump.sh           # перенос локальной копии (Qdrant + data + attachments) на сервер
└── skills/
    ├── preference-memory/     # навык для агентов: SKILL.md, references/, scripts/
    └── preference-memory.zip  # упакованная копия навыка
```

Не в git (создаются/монтируются на хосте и в контейнерах): `node_modules/`, `dist/`, `.env`, `data/`
(`PREFERENCES.md`, `attachments/`), `backups/`, `*.log`; локальные `.mcp.json`,
`.claude/settings.local.json`, `.idea/`, `.junie/`.

## Ключевые правила размещения

- Бизнес-логика — только `packages/core/src`; `apps/api` и `apps/mcp` — тонкие обёртки.
- Конфигурация сервисов — `.env` (шаблон `.env.example`), схема — `packages/core/src/env.ts`.
- Оформление и иконки web — только ассеты склада CMS; активные каталоги `assets/icons` и `assets/decor`,
  свои SVG и сторонние наборы не добавляются. Отсутствующие иконки фиксируются в `assets/missing.json`.
- Документация: корневые `README.md`, `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md` + тематические `docs/*.md`.
- OpenSpec-изменения — `openspec/changes/<change>/`; планы и отчёты не кладутся в корень.
