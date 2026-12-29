## Purpose

Обязательная документация проекта в корне и `docs/`: README, ARCHITECTURE, STRUCTURE, MAP и тематические файлы
`docs/`. Документация описывает реальный репозиторий, обновляется тем же изменением, что и код, и не содержит
мусорных отчётов агента.

## ADDED Requirements

### Requirement: Обязательные корневые документы
В корне репозитория MUST быть `README.md`, `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md` и папка `docs/` с
тематическими файлами. `README.md` MUST содержать: что это за сервис, быстрый старт, команды разработки и ссылки
на `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md` и каждый файл `docs/`.

#### Scenario: Проверка корня
- **WHEN** выполняется листинг корня
- **THEN** присутствуют `README.md`, `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md` и `docs/`

#### Scenario: Ссылки README
- **WHEN** сверяются ссылки `README.md` с файлами в `docs/`
- **THEN** каждый файл `docs/` (включая `docs/screenshots/`) имеет ссылку из README, а README ссылается на
  ARCHITECTURE/STRUCTURE/MAP

### Requirement: ARCHITECTURE описывает сервисы, потоки, хранилища, env и деплой
`ARCHITECTURE.md` MUST описывать: сервисы монорепо и `docker-compose.yml` (qdrant, api, mcp, backup, web) с их
портами/томами/зависимостями; потоки данных сохранения правила, MCP-чтения, референсов и бэкапа; хранилища
Qdrant (коллекции и индексы), `data/` (`PREFERENCES.md`, `data/attachments/`) и `backups/`; конфигурацию `.env`
(обязательные переменные и группы с ссылкой на `docs/configuration.md`); безопасность/доступ; CI/CD и деплой
(GitHub Actions → ghcr.io → Dokploy). Факты MUST совпадать с кодом и `docker-compose.yml`; секреты MUST NOT
попадать в файл.

#### Scenario: Сверка сервисов
- **WHEN** сравниваются разделы `ARCHITECTURE.md` и `docker-compose.yml`
- **THEN** список сервисов, портов, томов и зависимостей совпадает; новые сервисы/переменные, добавленные в
  compose, отражены в документе

#### Scenario: Сверка данных
- **WHEN** проверяется раздел хранилищ
- **THEN** там перечислены коллекции `preferences`, `folders`, служебная `<preferences>__service`, файлы
  `data/PREFERENCES.md`, `data/attachments/<preference_id>/<attachment_id>.<ext>` и volume `backups` — как в
  `packages/core` и compose

### Requirement: STRUCTURE описывает дерево папок
`STRUCTURE.md` MUST содержать дерево репозитория с назначением каждой существенной папки: `apps/{api,mcp,backup,web}`,
`packages/core/src/*` (ai, attachments, backup, context, export, folders, preferences, qdrant, seed, text, transfer),
`docs/`, `openspec/`, `scripts/`, `skills/`, `.github/workflows/` и корневые конфиги. Дерево MUST соответствовать
фактическому репозиторию; удалённые/переименованные папки MUST обновляться вместе с кодом.

#### Scenario: Новая папка модуля
- **WHEN** в `packages/core/src` добавлен новый модуль или в `apps/web/src` — новая папка компонентов
- **THEN** `STRUCTURE.md` содержит её с назначением в том же изменении

#### Scenario: Проверка дерева
- **WHEN** сверяются перечисленные в STRUCTURE папки с `git ls-files`/деревом
- **THEN** нет ссылок на несуществующие папки и нет неотражённых ключевых папок

### Requirement: MAP — где что лежит и MCP-инструменты
`MAP.md` MUST содержать: фича → модуль → файлы (веб, core, API, MCP), точки входа (`packages/core/src/core.ts`,
`apps/api/src/main.ts`, `apps/mcp/src/main.ts`, `apps/backup/src/main.ts`, `apps/web/src/main.tsx`,
`scripts/push-dump.sh`), список MCP-инструментов с файлами и таблицу/список ссылок на каждый файл `docs/`.
MAP MUST быть достаточным, чтобы найти код по пользовательскому сценарию без поиска по всему репозиторию.

#### Scenario: Поиск по фиче
- **WHEN** нужно найти код захвата правила или экспорта схемы
- **THEN** в MAP есть строка фичи с веб-файлами, core-модулями, API-маршрутами и MCP-инструментами

#### Scenario: MCP-инструменты
- **WHEN** в `apps/mcp/src/tools/*` добавлен/переименован инструмент
- **THEN** MAP обновлён и содержит имя инструмента и файл

#### Scenario: Все файлы docs
- **WHEN** проверяется раздел карты документации
- **THEN** он ссылается на все шесть `docs/*.md` и каждый файл `docs/screenshots/`

### Requirement: Корень без мусорных отчётов
В корне репозитория MUST NOT появляться служебные отчёты агента: `IMPLEMENTATION_SUMMARY.md`, `CHANGES.md`,
`FIXES.md`, `PLAN.md`, `TODO.md`, `NOTES.md`, `REPORT.md`, `MIGRATION_GUIDE.md`. Существующие `CHANGELOG.md` и
`CLAUDE.md` в рамках этого изменения MUST NOT изменяться.

#### Scenario: Чистота корня
- **WHEN** проверяется `git status --short` после изменения
- **THEN** в корне нет перечисленных файлов; `CHANGELOG.md` и `CLAUDE.md` не изменены

#### Scenario: Планы и отчёты
- **WHEN** агенту нужно записать план/отчёт по задаче
- **THEN** он пишет в `openspec/changes/<change>/` (proposal/design/tasks/specs) или в `docs/`, а не в корень

### Requirement: Документация обновляется вместе с кодом
Любое изменение поведения/структуры/команд MUST сопровождаться правкой соответствующего документа в том же
изменении: README (команды/старт), ARCHITECTURE (сервисы/потоки/env/деплой), STRUCTURE (папки), MAP
(фичи/файлы/инструменты), `docs/*.md` (конкретная тема). `docs/frontend.md` MUST описывать фактическое
состояние интерфейса (единственная тёмная тема, текущие виджеты, иконки/`missing.json`, анимации, адаптив) и
ссылаться на `openspec/changes/dashboard-overview-redesign/`; устаревшие описания прежней темы/удалённых
файлов MUST быть исправлены или удалены.

#### Scenario: Изменён API/env
- **WHEN** добавлена переменная `.env` или маршрут API
- **THEN** обновлены `ARCHITECTURE.md`, `docs/configuration.md` или `docs/reference.md`, `MAP.md` в том же
  изменении

#### Scenario: Переход на тёмный Overview
- **WHEN** изменение `dashboard-overview-redesign` реализовано
- **THEN** `docs/frontend.md` описывает фактический тёмный Overview с визуальными правилами и ссылкой на
  OpenSpec; упоминаний удалённых файлов и переключателя темы как текущих нет

#### Scenario: Секреты
- **WHEN** документ описывает `.env`/доступы
- **THEN** в нём только имена переменных и назначение, без значений токенов/паролей
