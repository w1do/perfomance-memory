# Эксплуатация

Бэкапы, перенос данных, CI/CD и деплой.

## Бэкапы

Сервис `backup` при старте и затем каждые `BACKUP_INTERVAL_HOURS` часов снимает нативные snapshot'ы всех коллекций
Qdrant (`preferences`, `folders`, служебная `preferences__service`), выгружает их в volume `backups` вместе с копией
`PREFERENCES.md` и каталогом `data/attachments` (картинки-референсы к правилам) и оставляет `BACKUP_KEEP` последних
копий. Копия пишется атомарно (`<время>.partial` → `<время>`), снимки на сервере Qdrant после выгрузки удаляются.
В `manifest.json` копии есть необязательный блок `attachments` с числом файлов и суммарным размером; у копий,
снятых до появления референсов, его нет и он читается как ноль.

Healthcheck — метка свежей копии: контейнер `unhealthy`, если последней копии нет или она старше
2 × `BACKUP_INTERVAL_HOURS` (`docker compose ps` сразу покажет, что бэкапы встали).

```bash
docker compose exec backup node apps/backup/dist/restore.js          # список копий
docker compose exec backup node apps/backup/dist/restore.js latest   # восстановить последнюю (или по имени)
docker compose cp backup:/app/backups ./backups                      # забрать копии на хост / в другое хранилище
```

**Картинки-референсы восстанавливаются вторым шагом.** `restore.js` пересоздаёт коллекции и печатает готовую
команду для файлов — `docker compose cp <копия>/attachments/. api:/app/data/attachments`: у сервиса `backup` том
`data` смонтирован только на чтение, поэтому копию в `data` кладёт хост:

```bash
docker compose cp backup:/app/backups/<время>/attachments ./attachments   # файлы копии на хост
docker compose cp ./attachments/. api:/app/data/attachments               # и в volume data сервиса api
docker compose restart api mcp                                            # подхватить восстановленные данные
```

Если второй шаг пропущен, правила и ссылки на картинки на месте, а самих файлов нет: «Гигиена → Вложения» покажет
их битыми ссылками, агент вместо картинки получит заметку «картинка недоступна».

**Перенос данных с локального стека на сервер** (одна команда из корня проекта, нужен SSH к серверу Dokploy и
`docker` без sudo для этого пользователя):

```bash
scripts/push-dump.sh user@ваш-сервер        # спросит подтверждение; -y — без вопроса
```

Скрипт снимает свежую копию локально, копирует её на сервер по `scp`, находит там контейнер `backup` вашего стека,
восстанавливает копию и перезапускает `api` и `mcp`. Картинки-референсы скрипт переносит сам, тем же прогоном:
каталог `attachments` копии заменяет `data/attachments` в volume `data` сервиса `api` (устаревшие файлы удаляются,
владелец — `node`, под которым работает `api`), поэтому второй шаг `docker compose cp` из раздела о восстановлении
здесь не нужен. Если вложений в копии нет, шаг пропускается и файлы на сервере остаются как были. Данные на сервере
заменяются; их прежняя версия остаётся в копиях серверного сервиса `backup`.

Восстановление пересоздаёт коллекции ровно в состоянии копии — с векторами и payload-индексами. Если копия снята
с другой моделью эмбеддингов, api при следующем старте сам переиндексирует данные.

## CI/CD и деплой (GitHub Actions → Dokploy)

Деплой в Dokploy использует тот же `docker-compose.yml`, что и локальная разработка. Образы для прода собирает
GitHub Actions и кладёт в ghcr.io, Dokploy их тянет (`pull_policy: always`). В Environment приложения — все
переменные из `.env.example` (обязательные: `OPENAI_API_KEY`, `MCP_TOKEN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, для
прода ещё `PUBLIC_URL=https://ваш-домен`).

`.github/workflows/ci.yml`:

| Задача | Что делает | Когда |
|---|---|---|
| `lint` | ESLint + Prettier, typecheck всех workspaces | каждый push и pull request |
| `test` | все тесты; Qdrant поднимается как service `qdrant/qdrant:v1.19.1` | каждый push и pull request |
| `build` | образы `api`, `mcp`, `backup`, `web` → `ghcr.io/<владелец>/<репозиторий>/<сервис>:<short-sha>`, `:latest` (main), `:<тег>` (теги `v*`); кэш слоёв GitHub Actions | push в main и теги |
| `deploy` | `POST $DOKPLOY_WEBHOOK_URL` — Dokploy тянет новые образы и перезапускает стек | push в main |

Настройка один раз:

1. GitHub → Settings → Secrets and variables → Actions: секрет `DOKPLOY_WEBHOOK_URL` — «Deploy webhook»
   compose-приложения Dokploy. Без него `deploy` пропускается.
2. Dokploy: Settings → Registry — `ghcr.io`, пользователь GitHub и Personal Access Token с правом `read:packages`
   (или сделайте пакеты публичными в GitHub → Packages).
3. Dokploy: compose-приложение из этого репозитория, файл `docker-compose.yml`; в Environment — ваш `.env` плюс
   `REGISTRY_IMAGE=ghcr.io/<владелец>/<репозиторий>` и `IMAGE_TAG=latest`; домен с HTTPS на сервис `web` (порт 80) и
   `PUBLIC_URL=https://ваш-домен`.

Откат: `IMAGE_TAG=<short-sha прошлой сборки>` в Dokploy → Redeploy.
