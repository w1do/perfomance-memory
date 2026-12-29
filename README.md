# Сервис моих предпочтений (preference-memory)

Личная память «люблю / не люблю» на любые темы: код, ИИ-ассистенты, рыбалка, путешествия, конкретные проекты.
Вы говорите фразу голосом или пишете текстом — сервис раскладывает её по папкам, сохраняет с уровнем правила
(«жёстко / по умолчанию / вкус») и собирает главный файл `PREFERENCES.md`. Агенты (Claude Code, Claude Desktop,
ChatGPT) читают правила через MCP-сервер.

## Демо

> Скриншоты — текущий тёмный full-bleed интерфейс с полировкой UI/UX v2 (10 снимков: 1440×900 и 390×844).
> Описание интерфейса — [docs/frontend.md](docs/frontend.md); OpenSpec —
> [openspec/changes/folders-premium-ux/](openspec/changes/folders-premium-ux/proposal.md) (реализовано, на
> приёмке), предыдущее изменение — [dashboard-overview-redesign](openspec/changes/dashboard-overview-redesign/proposal.md).

| Вход (email + пароль из `.env`) | «Обзор» |
|---|---|
| ![Вход](docs/screenshots/01-login.png) | ![Обзор](docs/screenshots/02-overview.png) |
| **«Папки»: карточки папок** | **Папка с правилами** |
| ![Папки: карточки папок](docs/screenshots/03-folders.png) | ![Папка с правилами](docs/screenshots/04-folder-rules.png) |
| **«Дерево папок»** | **«Все правила» с фильтром** |
| ![Дерево папок](docs/screenshots/05-folders-tree.png) | ![Все правила с фильтром](docs/screenshots/06-all-rules.png) |
| **Превью перед сохранением** | **Подключение агентов к MCP** |
| ![Превью перед сохранением](docs/screenshots/07-preview-modal.png) | ![Подключение MCP](docs/screenshots/08-mcp-connect.png) |
| **Телефон: «Папки»** | **Телефон: «Обзор»** |
| ![Телефон: Папки](docs/screenshots/09-mobile-folders.png) | ![Телефон: Обзор](docs/screenshots/10-mobile-overview.png) |

## Быстрый старт

1. Заполните `.env` (шаблон — `.env.example`). Обязательны четыре переменные: `OPENAI_API_KEY`, `MCP_TOKEN`
   (строка от 16 символов, например вывод `openssl rand -base64 32`), `ADMIN_EMAIL` и `ADMIN_PASSWORD`
   (от 8 символов).
2. Запустите:
   ```bash
   cp .env.example .env   # и заполните
   docker compose up -d --build
   ```
3. Откройте `http://localhost:3000` (или `PUBLIC_URL`).

Коллекции Qdrant и индексы создаются автоматически. Если обязательная переменная пуста, сервис не стартует и
пишет в лог, какую заполнить (`docker compose logs api`). Провайдеров можно разделить: LLM-разбор фраз — на
отдельный OpenAI-совместимый сервер (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`), распознавание голоса остаётся
на `OPENAI_BASE_URL`, эмбеддинги — на `EMBED_BASE_URL` (например локальная Ollama). Пусто — всё работает через
`OPENAI_*`; ключ `OPENAI_API_KEY` на чужой `LLM_BASE_URL` не отправляется. Подробности —
[docs/configuration.md](docs/configuration.md).

## Команды

```bash
# зависимости
npm install

# проверки (корень)
npm run lint        # ESLint + Prettier
npm run typecheck   # tsc по всем workspaces
npm test            # все тесты; интеграционным нужен Docker (Qdrant)
npm run build       # сборка core, api, mcp, backup, web
npm run format      # Prettier --write

# разработка
npm run dev -w @preference-memory/web   # Vite; /api и /mcp проксируются на localhost:3000
npm test -w @preference-memory/web      # только web-тесты (vitest, node)

# стек в Docker
docker compose up -d --build
docker compose logs -f api mcp
```

OpenAI в тестах замокан; Qdrant — настоящий (`packages/core/vitest.config.ts` поднимает
`qdrant/qdrant:v1.19.1`; внешний можно задать через `QDRANT_TEST_URL`).

## Документация

| Файл | Что внутри |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | сервисы и compose, потоки данных, Qdrant/файлы/`backups`, `.env`, безопасность, CI/CD и деплой |
| [STRUCTURE.md](STRUCTURE.md) | дерево папок и назначение каждой |
| [MAP.md](MAP.md) | где что лежит: фича → модуль → файлы, точки входа, MCP-инструменты, все файлы `docs/` |
| [docs/configuration.md](docs/configuration.md) | все переменные `.env` |
| [docs/connect.md](docs/connect.md) | подключение Claude Code, Claude Desktop, ChatGPT; навык; правила для проектов; решение проблем |
| [docs/how-it-works.md](docs/how-it-works.md) | конвейер сохранения, уровни правил, наследование, гигиена памяти |
| [docs/reference.md](docs/reference.md) | инструменты MCP, REST API, схема Qdrant |
| [docs/operations.md](docs/operations.md) | бэкапы, перенос данных, CI/CD и деплой |
| [docs/frontend.md](docs/frontend.md) | тёмный Overview v2: токены, экран «Папки», виджеты, иконки, анимации, адаптив, референсы |
| [CHANGELOG.md](CHANGELOG.md) | история изменений |

## Архитектура (кратко)

```
packages/core   env-схема (zod), OpenAI, Qdrant, обогащение, BM25, поиск, конфликты, папки, вложения,
                PREFERENCES.md, обмен схемой, бэкап
apps/api        Fastify, тонкий слой над core, volume data/
apps/mcp        FastMCP (поверх @modelcontextprotocol/sdk), httpStream, /mcp, /health
apps/web        React 19 + Vite 8 + TypeScript + Tailwind 4, nginx; прокси /api → api, /mcp → mcp
apps/backup     расписание бэкапов Qdrant (логика — packages/core/src/backup), volume backups/
```

Сервисы compose: `qdrant`, `api`, `mcp`, `backup`, `web`. Наружу опубликован только `WEB_PORT`. Подробности —
[ARCHITECTURE.md](ARCHITECTURE.md).

## Лицензия

[PolyForm Noncommercial 1.0.0](LICENSE). Исходный код открыт для просмотра, изучения и некоммерческого
использования. Коммерческое использование и продажа требуют письменного разрешения правообладателя.
Юридически значим только английский текст `LICENSE`.
