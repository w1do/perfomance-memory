# Переменные `.env`

Полный список переменных. Шаблон с комментариями — `.env.example`.


| Переменная | По умолчанию | Назначение |
|---|---|---|
| `OPENAI_API_KEY` | — (обязательно) | Ключ OpenAI или OpenAI-совместимого провайдера |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Адрес API. Для совместимых провайдеров — с `/v1` в конце (например, `https://polza.ai/api/v1`) |
| `OPENAI_STT_MODEL` | `whisper-1` | Распознавание речи |
| `OPENAI_LLM_MODEL` | `gpt-5.5` | Обогащение фразы, решение о конфликте, определение контекста задачи (строго JSON по json_schema) |
| `OPENAI_EMBED_MODEL` | `text-embedding-3-small` | Эмбеддинги, если не задан `EMBED_MODEL`; смена модели → автоматическая переиндексация |
| `EMBED_BASE_URL` | `OPENAI_BASE_URL` | Адрес API эмбеддингов; пусто — берётся `OPENAI_BASE_URL` |
| `EMBED_API_KEY` | `OPENAI_API_KEY` | Ключ API эмбеддингов; пусто — берётся `OPENAI_API_KEY` |
| `EMBED_MODEL` | `OPENAI_EMBED_MODEL` | Модель эмбеддингов; пусто — берётся `OPENAI_EMBED_MODEL`; смена модели → автоматическая переиндексация |
| `EMBED_DIM` | `1536` | Размерность векторов; смена → автоматическая переиндексация |
| `STT_LANGUAGE` | `ru` | Язык распознавания |
| `MCP_TOKEN` | — (обязательно, ≥ 16 символов) | Bearer-токен, с которым агенты ходят в `/mcp` |
| `MCP_ALLOW_WRITE` | `true` | `false` — инструменты `add_preference` и `redistribute_rules` не регистрируются |
| `ADMIN_EMAIL` | — (обязательно) | Email для входа в веб-интерфейс |
| `ADMIN_PASSWORD` | — (обязательно, ≥ 8 символов) | Пароль для входа; сессия — httpOnly-cookie на 30 дней, после 5 неудачных попыток за 15 минут вход временно блокируется (429). Смена значения разлогинивает всех |
| `PUBLIC_URL` | `http://localhost:3000` | Внешний адрес (показывается в карточке MCP; `https://` включает Secure-cookie) |
| `WEB_PORT` | `3000` | Единственный порт, опубликованный наружу |
| `QDRANT_URL` | `http://qdrant:6333` | Адрес Qdrant (контейнер из compose) |
| `QDRANT_API_KEY` | пусто | Ключ внешнего Qdrant; для локального контейнера пусто |
| `QDRANT_COLLECTION` | `preferences` | Коллекция правил |
| `QDRANT_FOLDERS_COLLECTION` | `folders` | Коллекция папок |
| `CONFLICT_SCORE` | `0.80` | Порог сходства для кандидатов в конфликт/дубль (0…1) |
| `DUPLICATE_SCORE` | `0.60` | Порог сходства формулировок для поиска старых дублей («Гигиена»); кандидатов проверяет модель |
| `SEARCH_TOP_K` | `10` | Сколько правил отдавать по умолчанию |
| `MAX_AUDIO_MB` | `25` | Максимальный размер аудио |
| `ATTACH_MAX_PER_RULE` | `8` | Сколько картинок-референсов можно прикрепить к одному правилу (1…20); больше → ответ 422 |
| `ATTACH_MAX_MB` | `5` | Размер одного файла-референса, МБ (1…50); больше → 413. 5 — предел для vision-API |
| `MCP_IMAGES_ENABLED` | `true` | `false` — аварийно не отдавать картинки ни одним инструментом MCP: тексты правил со строкой референсов остаются, `get_preference_images` отвечает заметкой о выключенной выдаче |
| `MCP_MAX_IMAGES` | `6` | Сколько картинок сервис отдаёт в одном ответе MCP (1…20) |
| `MCP_MAX_IMAGES_MB` | `6` | Суммарный сырой размер картинок в одном ответе MCP, МБ (1…40) |
| `SEED_DEMO` | `false` | `true` — при пустой базе создать демо-папки и примеры |
| `LOG_LEVEL` | `info` | `fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent` |
| `TELEGRAM_URL` | пусто | Ссылка «Группа в Telegram» в шапке и подвале (пусто — не показывается) |
| `CONTACT_URL` | пусто | Ссылка кнопки «Связаться со мной» |
| `STUDIO_URL` | пусто | Сайт студии в подвале |
| `YOUTUBE_URL` | пусто | Ссылка на YouTube-канал в подписи подвала «Сделано для YouTube-канала …» |
| `STUDIO_NAME` | пусто | Название студии в подвале (пусто — берётся домен из `STUDIO_URL`) |
| `BACKUP_INTERVAL_HOURS` | `24` | Как часто сервис `backup` снимает копию Qdrant (1–168 ч) |
| `BACKUP_KEEP` | `14` | Сколько последних копий хранить |
| `REGISTRY_IMAGE` | `preference-memory` | Адрес образов в registry (`ghcr.io/<владелец>/<репозиторий>`); в проде (Dokploy) задаётся явно |
| `IMAGE_TAG` | `local` | Тег образов; в продакшене `latest` или short SHA сборки (откат) |

Секреты (ключи, токены, пароль) не попадают в логи, ответы API и фронтенд. Контейнер `web` (nginx) `.env` не
получает вовсе.

Эмбеддинги можно вынести на отдельный OpenAI-совместимый провайдер, оставив `OPENAI_*` для STT и LLM. Пример
локальной Ollama на хосте: `EMBED_BASE_URL=http://host.docker.internal:11434/v1`, `EMBED_API_KEY=ollama`,
`EMBED_MODEL=qwen3-embedding:8b`, `EMBED_DIM=1536` (Qwen3-Embedding усекает нативный вектор 4096 через MRL).
Ollama должна слушать интерфейс docker-сети (`OLLAMA_HOST=0.0.0.0:11434`); сервисам `api`, `mcp`, `backup` в
`docker-compose.yml` задан `extra_hosts: host.docker.internal:host-gateway`.

> Комментарий в `.env` пишите на отдельной строке: docker compose читает `KEY=   # комментарий` как значение
> `# комментарий`. Сервис такие значения считает пустыми.
