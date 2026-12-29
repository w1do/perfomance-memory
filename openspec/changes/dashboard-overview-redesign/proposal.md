# OpenSpec: dashboard-overview-redesign

Статус: **реализовано, на приёмке**. Код в рабочем дереве; открытые пункты — ниже.

Референс — «Тёмный Overview (ref 1)» из папки предпочтений `Frontends/dashboard`. Светлый Client Dashboard
в этом изменении не используется.

> **Историческая запись.** Ниже — состояние на момент перехода на тёмный Overview: тогда оболочка была
> «окном» с холстом, внешними полями, рамкой и радиусом. Позже, в [folders-premium-ux](../folders-premium-ux/proposal.md),
> оболочка переведена на **full-bleed**: внешних полей, рамки и радиуса окна нет, `.app-window` занимает
> 100% × `100dvh`, `.canvas` остаётся в DOM, но скрыт за непрозрачным окном. Текущее состояние —
> [docs/frontend.md](../../../docs/frontend.md).

## Open questions / остаток

1. **Отсутствующие иконки CMS.** На складе нет `home`, `bell`, `logo`, `sparkle`, `arrow-up`, `arrow-up-right`,
   `chevron-left`, `activity`, `layers`; все девять записаны в `apps/web/src/assets/missing.json` с попытками
   поиска. В интерфейсе используются замены: `home`→`project`, `bell`→`chat`, `logo`→`decor-1`,
   `sparkle`→`ai`, `arrow-up`→`upload`, `arrow-up-right`→`chevron-right` + `.icon--plain` + `.icon--diag`
   (стрелка ↗ в футере «Все правила»), `chevron-left`→`chevron-right` + `.icon--plain` + `.icon--flip`
   (назад в календаре; в Lightbox — `.lightbox__arrow--back`), `activity`→`clock`, `layers`→`project`.
   `.icon--plain` (`mask-size: 200%`) обрезает квадратную рамку ассета; `chevron-down` + `.icon--plain` —
   шеврон чипа пользователя. Нужно запросить оригиналы в CMS-склад и при появлении заменить; свои SVG не
   рисуются.
2. **Старые ассеты.** Каталоги `assets/icons3d/`, `assets/illustrations/`, `assets/backgrounds/` и записи о
   них в `assets/manifest.json` остаются в репозитории, но `lib/assets.ts` их больше не импортирует и
   интерфейс не использует. Решить, удалять ли их отдельным изменением.

Принятые особенности движения: `bar-grow` приведён к 260 мс (в пределах 150–300 мс); индикаторные
анимации `.skeleton` (`skeleton-pulse`, 1.1 с, бесконечно) и `.mic[data-first]` (`mic-pulse`, 1.2 с ×3,
только при `prefers-reduced-motion: no-preference`) длиннее 300 мс и оставлены как индикаторы.

---

## 1. Problem statement

До изменения фронтенд был собран на светлой CMS-палитре `frost-01`: светлая тема по умолчанию, отдельная
тёмная тема, переключатель в шапке, bento из семи карточек (захват, статистика, подсказки, последние, папки,
проекты, главный файл), 3D-иконки, aurora-фон и sheen. Это не соответствовало референсу «Тёмный Overview
(ref 1)» ни по палитре, ни по геометрии окна, ни по составу и ритму экрана.

На момент этапа (после реализации) веб-интерфейс — тёмный Overview: холст с градиентом и диагональной сеткой,
окно-приложение с рейлом и шапкой, пять виджетов (график по периодам, календарь активности, карточка
помощи/захвата, донат по папкам, последние правила с «Индексом любви»), реальные данные существующих API,
без выдуманных чисел и без светлой темы.

## 2. Goals and non-goals

**Цели (достигнуты, см. §3 и AC):**

- **G1. Тёмный визуальный язык ref 1:** холст `#161616 → #272727 → #3E3E3E` + диагональная сетка,
  `.app-window` r30 с рамкой 9 px `#505050` и фоном `#080808`, карточки `#111113`/рамка `#242426`/r16/зазор 7,
  без теней; на ≤899 px — r24/рамка 6/отступ 12.
- **G2. Рейл 57 px** только с иконками: логотип `decor-1`, «Обзор» (`project`), «Папки» (`folder`), внизу
  MCP (`plug`), главный файл (`file`), выход (`logout`); активный пункт — белая плитка 36×36 r10 с чёрной
  иконкой, на мобильном — нижняя панель.
- **G3. Шапка 60 px** (54 на мобильном): H1 «Обзор»/«Папки» 23 px weight 500; поиск-пилюля 173×30
  `--surface-2` с переходом на `/folders?q=…`; чип пользователя (аватар 28, имя 11, email 9 `--muted`);
  круглая кнопка 32 с иконкой `chat`, открывающая `HelpModal`, и оранжевой точкой по реальным признакам
  (`pm.visited.folders`/`pm.mcp.copied`/`pm.hints.hidden`).
- **G4. Токены и типографика:** одна тёмная тема в `tokens.css` + `tokens-fx.css`, Inter 400/500/600,
  JetBrains Mono для кода/ID, метрики 32 px (30–34) weight 500 tracking −0.02em, заголовки карточек 14 px
  (13–14) weight 500–600, подписи 8–10 px `#7D7D7E`/`#9A9A9B`; вес выше 600 не используется.
- **G5. Иконки только из CMS:** `Icon`/`Decor` как CSS-маски `currentColor`; 9 отсутствующих имён заменены
  существующими и записаны в `missing.json`; сторонних наборов и самодельных SVG нет.
- **G6. Overview на реальных данных:** график по 12 периодам (`created_at`), календарь по дням,
  карточка помощи с `stats`, донат по верхнеуровневым папкам, последние правила с «Индексом любви»;
  загрузка/пусто/ошибка в стиле карточек.
- **G7. Сохранение функциональности:** захват голосом/текстом и `PreviewModal`, папки/проекты, поиск,
  MCP-диалог, главный файл, подсказки, гигиена, экспорт/импорт, вход/выход и `FoldersPage`/`Login`.
- **G8. Одна тема:** переключатель, отдельная тёмная тема, скрипт выбора темы и `color-scheme: light`
  удалены; `index.html` фиксирует `color-scheme: dark`.
- **G9. Доступность, движение, адаптив:** фокус `1px solid #FFFFFF`, hover/active, `aria-*`, клавиатура на
  графике/календаре, reduced-motion, отсутствие горизонтального скролла.
- **G10. Документация:** `README.md`, `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md`, `docs/frontend.md`,
  OpenSpec актуализированы по коду; MAP ссылается на каждый файл `docs/`.

**Не цели:**

- **NG1.** Светлая тема, переключатель, Client Dashboard/ref 2.
- **NG2.** Новые backend-эндпоинты, коллекции, env-переменные и контракты API.
- **NG3.** Новые зависимости (графики/календарь/иконки — без библиотек).
- **NG4.** Иконки не из CMS-склада; собственные SVG.
- **NG5.** Выдуманные числа, LLM-сводка, фиктивная активность.
- **NG6.** Переписывание бизнес-логики гигиены/экспорта/вложений (используются прежние компоненты и API).
- **NG7.** Пересъёмка `docs/screenshots/` и правка `CLAUDE.md`/`CHANGELOG.md` в этом изменении (скриншоты
  пересняты позже в `folders-premium-ux`).

## 3. Реализация (фактическое состояние)

- **Оболочка.** `apps/web/src/App.tsx`: после `api.me` — `Login` или `ToastProvider` + `div.app-window`
  (`Rail` + `div.app-pane` с `Header` и `main.app-main`); в `main` — `HomePage` или `FoldersPage` + `Footer`;
  `McpModal`, `MainFileModal`, `HelpModal` — состояние `App` и события `MCP_OPEN_EVENT`/`HELP_OPEN_EVENT`.
  `components/fx/PageBackdrop.tsx` рисует `.canvas` + `.canvas__grid`. Фон/оболочка — `styles/shell.css`.
- **Шапка.** `components/Header.tsx`: заголовок-проп, форма поиска с `role="search"` (Enter → `onSearch(q)`),
  чип пользователя из `localStorage['pm.account']` (пишется в `Login`), меню со ссылками `/api/status` и
  выходом, кнопка `.bell` с `chat` и `HelpModal`. Точка: `!hints.hidden && (!visited || !copied)`; `visited`
  ставит `App` при открытии `/folders`, `copied` — `McpModal` после копирования адреса.
- **Рейл.** `components/shell/Rail.tsx`: логотип `decor-1`; «Обзор» (`project`), «Папки» (`folder`); внизу
  «MCP» (`plug`), «PREFERENCES.md» (`file`) и «Выйти» (`logout`, если вход обязателен); `aria-current="page"`.
  На ≤899 px — нижняя панель (`.app-rail`, `flex-direction: row` в `shell.css`).
- **Маршрут поиска.** `hooks/useRoute.ts`: `Route = { page: 'home' } | { page: 'folders'; path: string | null; q?: string }`;
  `navigate` кладёт `path`/`q` в query. `pages/FoldersPage.tsx` принимает `query` и
  синхронизирует поле поиска; поиск идёт через существующий `api.list({ q })` с debounce 300 мс.
- **График.** `components/home/StatsCard.tsx`: `useRuleTimeline()` + `lib/activity.ts`
  (`periodBins(items, mode)` — 12 месяцев или 12 недель по `created_at`; `deltaOf`/`deltaLabel`; `niceMax`/
  `yTicks`). Заголовок «Правила», метрика `stats.total` 32 px, переключатель «Месяцы»/«Недели»,
  показатели `bins[11]`/`bins[10]`, выбранный столбец по умолчанию 11. Столбцы — HTML-кнопки `<button>`:
  `.chart__bar`, невыбранные — штриховка `--hatch-bg`/`--hatch-line`, выбранный — `--blue`, белая риска,
  значение и пилюля дельты к предыдущему периоду; ось Y — 5 подписей 8 px. Клавиатура: `←`/`→`/`Home`/`End`.
  Кнопки раунда `copy` («Найти дубли» → `HygieneModal`) и `project` («Распределить по папкам» →
  `PlacementModal`). При `timeline.truncated` рядом с метрикой выводится «последние 5000 правил» с `title`
  «График и календарь построены по последним загруженным правилам». Ошибка/скелетон 12 баров/пусто при
  `total = 0`.
- **Календарь.** `components/home/ActivityCalendar.tsx`: `useRuleTimeline()` + `dayCounts` по `created_at`;
  месячная сетка Пн–Вс (`calendarMonth`), заголовок месяца, `←`/`→` (`chevron-right` + `.icon--plain`;
  назад ещё `.icon--flip`), следующий месяц disabled после текущего; выбор дня, активные дни подсвечены,
  пустые — штриховка; итог выбранного дня и дельта к предыдущему дню (`deltaOf`), по умолчанию сегодня. При
  `truncated` в `title` сводки добавляется « · последние 5000 правил». Скелетон/ошибка.
- **Помощь/захват.** `components/CaptureCard.tsx` + `components/capture/useCapture.ts`: реальные `stats`
  (total/like/dislike/folders/projects), сводка, мини-блоки «Правил»/«Папок», поле ввода, кнопка `upload`,
  `MicButton` (`mic`/`stop`), `PipelineSteps`, `PreviewModal`. Кнопка «Подсказки» → `HELP_OPEN_EVENT`.
- **Донат.** `components/home/FoldersCard.tsx`: `api.folders` → верхнеуровневые папки с `total_count > 0`,
  сортировка, топ-5 + «Другое» (сумма остальных); SVG-кольцо (r48, stroke 17), центр — сумма; легенда-
  кнопки открывают папку (`onOpenFolder`), «Другое» — все папки; инсайт — крупнейшая папка; кнопка «Все
  папки». Загрузка — скелетон.
- **Последние правила.** `components/home/RecentCard.tsx`: `api.list({ limit: 6 })` + `api.stats`;
  «Индекс любви» = `scoreOf(like, dislike)` (0–100, 20 штрихов, заполнено `round(score / 5)`); строки —
  дата (`shortDate`) + относительное время (`relativeDay`), статус-пилюля полярности с точкой, `statement`,
  `strength/5`; клик — в папку правила; кнопка «+» → `FOCUS_MIC_EVENT`; футер «Все правила» →
  `onOpenFolder('')` (иконка `chevron-right` + `.icon--plain` + `.icon--diag`); скелетон/ошибка/пусто.
- **Модалки.** `components/mcp/McpModal.tsx` (адрес, копирование с `pm.mcp.copied`, `McpClientPanel`),
  `components/home/MainFileCard.tsx` (`MainFileModal`: `api.exportMd()`, скачивание `/api/export.md`),
  `components/onboarding/HowToCard.tsx` (`HelpModal`: шаги, статусы из `stats`/`pm.*`, скрыть/показать
  подсказки, примеры фраз). Все на `Modal` (`--z-modal`, `Esc`, фокус-возврат).
- **Удалённое.** Из `apps/web/src` удалены неиспользуемые компоненты, хуки и стили прежнего интерфейса
  (переключатель/отдельная тема, 3D-иконки и их стили, hero-декор и мобильный док, старые MCP-бар/чип,
  проекты-карточка, общий заголовок карточек, вспомогательные хуки). `main.tsx` по-прежнему импортирует
  только `app.css`; точный список — в `git diff`.

## 4. Relevant files and symbols

| Файл | Символы/строки | Роль |
|---|---|---|
| `apps/web/index.html` | `color-scheme: dark`, Inter `400;500;600`, JetBrains Mono `400;500` | фиксированная тёмная тема и шрифты |
| `apps/web/src/styles/tokens.css` | `:root` (`--bg`…`--red`, `--font-*`, `--text-*`, `--motion-*`) | значения Overview и алиасы `--color-*` |
| `apps/web/src/styles/tokens-fx.css` | `--window-radius`, `--window-border`, `--window-pad`, `--rail-w`, `--header-h`, `--z-*` | геометрия окна и слои |
| `apps/web/src/styles/shell.css` | `.canvas`, `.app-window`, `.app-rail`, `.app-header`, `.search-pill`, `.user*`, `.bell*` | оболочка, рейл, шапка, логин |
| `apps/web/src/styles/home.css` | `.overview`, `.stat-chart`/`.chart*`, `.cal*`, `.assist*`, `.donut*`, `.recent*` | сетка и виджеты Overview |
| `apps/web/src/styles/base.css`, `card.css`, `components.css`, `controls.css`, `folders.css`, `mcp.css`, `attachments.css`, `roles.css` | токены, фокус, карточки, кнопки, папки, MCP, вложения | остальной интерфейс |
| `apps/web/src/App.tsx` | `Rail`, `Header`, `HomePage`/`FoldersPage`, `McpModal`/`MainFileModal`/`HelpModal` | оболочка и диалоги |
| `apps/web/src/components/Header.tsx` | `notifDot`, `readAccountEmail`, `onSearch`, `onOpenHelp` | шапка, поиск, чип, колокольчик |
| `apps/web/src/components/shell/Rail.tsx` | `page`, `onHome`, `onFolders`, `onMcp`, `onMainFile`, `onLogout` | рейл |
| `apps/web/src/components/home/StatsCard.tsx` | `useRuleTimeline`, `periodBins`, `deltaOf`, `yTicks`, `HygieneModal`, `PlacementModal` | график и гигиена |
| `apps/web/src/components/home/ActivityCalendar.tsx` | `calendarMonth`, `dayCounts`, `goMonth`, `selected` | календарь |
| `apps/web/src/components/home/FoldersCard.tsx` | `buildSegments`, SVG-кольцо, `onOpenFolder` | донат по папкам |
| `apps/web/src/components/home/RecentCard.tsx` | `scoreOf`, `shortDate`, `relativeDay`, `FOCUS_MIC_EVENT` | последние правила и «Индекс любви» |
| `apps/web/src/components/home/MainFileCard.tsx` | `MainFileModal`, `api.exportMd` | главный файл |
| `apps/web/src/components/CaptureCard.tsx`, `components/capture/*` | `useCapture`, `MicButton`, `PipelineSteps`, `PreviewModal` | захват и превью |
| `apps/web/src/components/mcp/McpModal.tsx`, `McpClientPanel.tsx`, `McpSteps.tsx`, `McpStatusColumn.tsx`, `McpCodeBlock.tsx`, `snippets.ts` | `McpModal` | MCP-диалог |
| `apps/web/src/components/onboarding/HowToCard.tsx` | `HelpModal`, шаги, `useHints` | подсказки |
| `apps/web/src/hooks/useRuleTimeline.ts` | `PAGE = 500`, `MAX_PAGES = 10`, `TIMELINE_LIMIT = 5000`, `truncated`, кэш, `CHANGE_EVENT` | временной ряд |
| `apps/web/src/lib/activity.ts`, `lib/activity.test.ts` | `periodBins`, `dayCounts`, `calendarMonth`, `deltaOf`, `scoreOf`, `relativeDay`, `shortDate` | чистая логика и тесты |
| `apps/web/src/lib/prefs.ts` | `PrefKey`, `pm.visited.folders`, `pm.mcp.copied`, `pm.hints.hidden`, `pm.account` | локальные признаки |
| `apps/web/src/lib/api.ts` | `stats`, `list`, `folders`, `exportMd`, `status`, `me`, `login`, `logout` | клиент существующих API |
| `apps/web/src/assets/missing.json` | `home`, `bell`, `logo`, `sparkle`, `arrow-up`, `arrow-up-right`, `chevron-left`, `activity`, `layers` | отсутствующие иконки и замены |
| `apps/web/src/lib/assets.ts`, `components/Icon.tsx`, `components/Decor.tsx` | `IconName`, `iconUrl`, `decorUrl` | иконки/декор из CMS |
| `apps/web/src/assets/manifest.json` | наборы `termicons-line`, `universal-line`, `decor-type-ornaments` | источник путей склада |
| `apps/api/src/routes/preferences.ts`, `routes/meta.ts`, `routes/folders.ts` | `GET /api/preferences`, `/api/stats`, `/api/folders`, `/api/export.md`, `/api/status` | API без изменений |
| `packages/core/src/preferences/query.ts`, `folders/service.ts` | `list`, `stats`, дерево папок | core без изменений |
| `README.md`, `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md`, `docs/frontend.md` | — | документация изменения |

## 5. Сценарии

- **S1. Открытие Overview.** После входа видно окно с рейлом, шапкой «Обзор» и пятью виджетами: график с
  крупной метрикой `total`, календарь, карточка помощи, донат папок, последние правила. Светлой темы и
  переключателя нет.
- **S2. Пустая память.** `stats.total = 0`: график показывает пустое состояние, календарь — месячную сетку без
  активности, донат и последние — пустые состояния; карточка помощи предлагает сказать первое правило.
- **S3. График.** Переключение «Месяцы»/«Недели» перестраивает 12 столбцов по `created_at`; выбранный
  последний показывает значение и дельту к предыдущему периоду; `←`/`→`/`Home`/`End` перемещают выбор и фокус.
- **S4. Календарь.** Переход по месяцам (вперёд — не дальше текущего), выбор дня показывает число правил
  этого дня и дельту к предыдущему дню.
- **S5. Донат.** Верхнеуровневые папки отсортированы по `total_count`, топ-5 + «Другое»; клик по легенде
  открывает папку, «Все папки» — список; инсайт называет крупнейшую папку.
- **S6. Захват.** Ввод текста или клик по микрофону запускает прежний `useCapture` → `api.preview` →
  `PreviewModal`; после сохранения список/график/донат обновляются по `CHANGE_EVENT`.
- **S7. Последние правила.** Шесть строк с датой/относительным временем, статусом-пилюлей, текстом и
  `strength/5`; «Индекс любви» рассчитан по `stats`; «Все правила» ведёт в `/folders`.
- **S8. MCP и главный файл.** Рейл открывает `McpModal` (копирование адреса ставит `pm.mcp.copied`) и
  `MainFileModal` (превью и скачивание); кнопка `chat` в шапке открывает `HelpModal`; точка на кнопке
  зависит от подсказок и посещения папок/копирования MCP.
- **S9. Поиск.** Ввод в шапке и Enter открывают `/folders?q=<запрос>`; поле и выборка в `FoldersPage`
  соответствуют запросу, кнопка «Назад» возвращает на Overview.
- **S10. Адаптив и движение.** На 360/768 px — одна колонка и нижний рейл, поиск и текст профиля скрыты;
  при `prefers-reduced-motion: reduce` анимации/переходы отключены.

## 6. Визуальный контракт (фактический)

| Элемент | Значение |
|---|---|
| Холст | `linear-gradient(155deg, #161616 0%, #272727 52%, #3e3e3e 100%)` + диагональная сетка `rgba(255,255,255,0.055/0.045)`, маска по центру |
| Окно | `.app-window`: фон `#080808`, рамка `9px solid #505050`, радиус 30 px, внешний отступ 64 px; ≤899 px — рамка 6, радиус 24, отступ 12 |
| Карточка | `.card`: фон `#111113`, рамка `1px #242426`, радиус 16 px, padding 16 (18 на ≥1200), без теней; сетка Overview — зазор 7 px |
| Рейл | 57 px; логотип `decor-1` 26 px; кнопки 36×36 r10; активная — белая с чёрной иконкой; остальные `#7d7d7e`; на ≤899 px — нижняя строка, кнопки 34×34 |
| Шапка | 60 px (54 на ≤899): H1 23 px/500; поиск 173×30 `#18191b`; аватар 28; имя 11/500; email 9 `#7d7d7e`; `.bell` 32×32, иконка 15 px, точка 6 px `#ff812e` |
| Типографика | Inter 400/500/600; метрика 32 px/500/−0.02em; заголовки карточек 14 px/500; h2 14/500, h3 14/600; подписи 8–10 px; JetBrains Mono для кода |
| Акценты | `#68a0f8`, `#48c880`, `#ff812e`, `#f0c020`, `#ffd128`, `#b898f8`, `#ff4040` |
| График | 12 столбцов-кнопок, ширина до 24 px, радиус 9; штриховка `#1e1e1f`/`#2c2c2c`; выбранный `#68a0f8`; риска 10×2 белая; значения/подписи 8 px; 5 делений Y |
| Календарь | сетка 7×месяц, gap 3 px, ячейка r8, активный день `--surface-2`, выбранный `--blue` с тёмным текстом; пустые клетки — штриховка |
| Донат | SVG r48, кольцо stroke 17, центр — сумма 31 px; цвета топ-5: оранжевый, синий, лаванда, зелёный, жёлтый; «Другое» `#3a3a3c` |
| Индекс любви | 20 штрихов по 2×10, включённые `--yellow-2`, значение 11/600; шкала 0–100 |
| Движение | `enter-up` 240 мс + stagger 36, `modal-in` 180, `menu-in` 160, `veil-in` 160, `tip-in` 150, `bar-grow` 260; только transform/opacity; индикаторные `.skeleton` 1.1 с и `mic-pulse` 1.2 с ×3; reduced-motion отключает |
| Фокус | `:focus-visible { outline: 1px solid #ffffff; outline-offset: 2px }` |

## 7. Данные виджетов (только существующие API)

| Виджет | Источник | Правило |
|---|---|---|
| График, метрика | `GET /api/stats` → `total`; `GET /api/preferences` → `created_at` | `useRuleTimeline`: страницы по 500, до 10 страниц (`TIMELINE_LIMIT = 5000`), кэш и перезагрузка по `CHANGE_EVENT`; при `truncated` подпись «последние 5000 правил»; 12 месяцев/недель; дельты — `deltaOf`/`deltaLabel` |
| Календарь | те же `items` → `dayCounts(created_at)` | месячная сетка, выбор дня, дельта к предыдущему дню; при `truncated` в `title` сводки — « · последние 5000 правил»; данные реальные |
| Карточка помощи | `GET /api/stats` → `total`, `like`, `dislike`, `folders`, `projects` | сводка и мини-метрики; без LLM |
| Донат | `GET /api/folders` → корневые `FolderNode` с `total_count > 0` | топ-5 + «Другое»; клик — папка; инсайт — крупнейшая |
| Последние правила | `GET /api/preferences?limit=6`; `GET /api/stats` | дата/относительное время, полярность, `statement`, `strength/5`; «Индекс любви» = `round(like/(like+dislike)*100)` |
| MCP | `GET /api/status` | адрес, копирование, инструкция |
| Главный файл | `GET /api/export.md` | превью и скачивание `PREFERENCES.md` |
| Поиск | `GET /api/preferences?q=…` (существующий) | deep-link `/folders?q=…` |

Все состояния — загрузка (скелетоны), пусто, ошибка — в стиле карточек; выдуманных чисел, дней и
уведомлений нет. Временной ряд читается до 5000 правил; при усечении `truncated` показывает это в
«последние 5000 правил» (график) и в `title` сводки календаря.

## 8. Доступность, движение, адаптив

- `:focus-visible` 1 px `#FFFFFF`; `aria-label` у иконочных кнопок, `aria-current="page"` у рейла,
  `role="search"` у поиска, `aria-pressed` у выбранного столбца/дня; столбцы — кнопки, стрелки/Home/End.
- График и календарь имеют текстовые значения/`aria-label`; донат — легенду с числами; модалки — `role="dialog"`,
  `Esc`, возврат фокуса (`Modal`), `body.overflow`.
- Только `transform`/`opacity`; `prefers-reduced-motion: reduce` обнуляет длительности в `base.css`,
  `mic-pulse` объявляется только при `no-preference`. `bar-grow` — 260 мс; `.skeleton` (1.1 с, бесконечно) и
  `mic-pulse` (1.2 с ×3) — индикаторные анимации длиннее 300 мс, оставлены как есть.
- <900 px: `.app-window` одна колонка + нижний рейл, `.overview` одна колонка; ≤720 px скрыты поиск и
  текст/шеврон чипа. 360/768/1024/1440 — без горизонтального скролла; график 12 колонок сжимается, легенда
  и список скроллятся внутри.

## 9. Документация

- `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md` созданы; `README.md`, `docs/frontend.md` обновлены.
- `MAP.md` и `README.md` ссылаются на каждый файл `docs/` (включая screenshots).
- `docs/frontend.md` описывает фактический тёмный Overview: токены, оболочку, пять виджетов, иконки и
  `missing.json`, движение, адаптив, референсы; старые разделы про light/dark-тему исправлены.
- В корне нет служебных отчётов; `CHANGELOG.md`, `CLAUDE.md` не изменялись.
- Позже, в `folders-premium-ux`, `docs/screenshots/` пересняты под v2: 10 снимков (вход, «Обзор», «Папки»,
  папка с правилами, дерево, «Все правила», превью, MCP — 1440×900; мобильные «Папки» и «Обзор» — 390×844);
  README, MAP, STRUCTURE и `docs/frontend.md` обновлены под новые файлы.

## 10. Критерии приёмки

- **AC1.** `index.html` — только `color-scheme: dark`, Inter 400/500/600; в `src` нет переключателя темы,
  выбора темы/`pm-theme` и отдельной тёмной темы; светлой темы нет.
- **AC2.** Оболочка: `.canvas` с градиентом/сеткой, `.app-window` r30/рамка 9/`#505050`/фон `#080808`;
  карточки `#111113`/`#242426`/r16/без теней; на ≤899 px — r24/рамка 6/отступ 12/шапка 54.
- **AC3.** Рейл 57 px: логотип `decor-1`, «Обзор» (`project`), «Папки» (`folder`), MCP (`plug`), главный файл
  (`file`), выход; активная плитка 36×36 r10 белая с чёрной иконкой; на мобильном — нижняя панель.
- **AC4.** Шапка: H1 «Обзор»/«Папки» 23 px/500; поиск 173×30 ведёт на `/folders?q=…`; чип с email из
  `pm.account` (fallback «Личная память»/«профиль без входа»); `.bell` 32 с `chat` открывает `HelpModal`;
  точка `#ff812e` по `!hints.hidden && (!visited || !copied)`.
- **AC5.** График: 12 периодов (месяцы/недели) по `created_at` из `/api/preferences` (пагинация 10×500,
  `TIMELINE_LIMIT = 5000`, `truncated`, кэш, `CHANGE_EVENT`); при усечении — подпись «последние 5000 правил»
  с `title`; выбранный столбец с дельтой; клавиатура; кнопки гигиены; скелетон/пусто/ошибка.
- **AC6.** Календарь: реальные дни по `created_at`, переход по месяцам, выбор дня и дельта к предыдущему дню,
  при `truncated` — « · последние 5000 правил» в `title` сводки; скелетон/ошибка.
- **AC7.** Донат: верхнеуровневые папки, топ-5 + «Другое», клик открывает папку, инсайт о крупнейшей.
- **AC8.** Карточка помощи: реальные `stats` (total/like/dislike/folders/projects), поле ввода, микрофон,
  `useCapture`, `PreviewModal`.
- **AC9.** Последние правила: 6 строк (дата + относительное время, статус-пилюля, `statement`, `strength/5`),
  «Индекс любви» 0–100 (20 штрихов), кнопка «+» → `FOCUS_MIC_EVENT`, футер «Все правила» → `/folders`.
- **AC10.** Функциональность: `McpModal`, `MainFileModal`, `HelpModal`, гигиена из `StatsCard`,
  экспорт/импорт в `FolderTree`/`SchemaActions`, `FoldersPage`, `Login` работают; модалки на `--z-modal`.
- **AC11.** Иконки: `Icon`/`Decor` используют только `assets/icons`/`assets/decor`; 9 отсутствующих имён и
  замены — в `missing.json`; стрелки — `chevron-right`/`chevron-down` с `.icon--plain` (обрезка квадратной
  рамки `mask-size: 200%`) и поворотами `.icon--flip`/`.icon--diag`; сторонних иконок нет.
- **AC12.** Удалены неиспользуемые файлы/стили прежней темы; `app.css` импортирует только актуальные стили.
- **AC13.** `lib/activity.test.ts` и существующие `lib/*.test.ts` есть; проверки пройдены (подтверждено
  лидом): `cd apps/web && npx tsc -p tsconfig.json --noEmit` exit 0, `npx vitest run` — 24 теста exit 0,
  `npx eslint src` exit 0, `npm run build -w @preference-memory/web` exit 0, `npm run lint` exit 0.
- **AC14.** Документация: все пути в `README.md`, `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md`,
  `docs/*.md` существуют; `MAP.md` перечисляет все файлы `docs/`; в корне нет служебных отчётов.
- **AC15.** Открытые пункты §Open questions зафиксированы: запрос иконок в CMS и решение по неиспользуемым
  старым ассетам. Пересъёмка скриншотов выполнена позже в `folders-premium-ux` (10 снимков v2 в
  `docs/screenshots/`); приёмочные скриншоты 1024×768, 1440×900, 390×844 и папок сняты и просмотрены;
  горизонтального скролла нет.

## 11. Файлы, затронутые изменением (фактически)

Создано: `apps/web/src/components/shell/Rail.tsx`, `components/home/ActivityCalendar.tsx`,
`components/mcp/McpModal.tsx`, `hooks/useRuleTimeline.ts`, `lib/activity.ts`, `lib/activity.test.ts`,
`styles/shell.css`; корневые `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md`;
`openspec/changes/dashboard-overview-redesign/`.

Изменено: `apps/web/index.html`, `src/App.tsx`, `src/pages/HomePage.tsx`, `src/pages/FoldersPage.tsx`,
`src/pages/Login.tsx`, `src/components/Header.tsx`, `components/CaptureCard.tsx`, `components/Decor.tsx`,
`components/FilterBar.tsx`, `components/Modal.tsx`, `components/PreviewModal.tsx`, `components/Toasts.tsx`,
`components/home/StatsCard.tsx`, `RecentCard.tsx`, `FoldersCard.tsx`, `MainFileCard.tsx`,
`components/onboarding/HowToCard.tsx`, `components/preference/PreferenceEditor.tsx`, `components/ui/Card.tsx`,
`components/capture/ExampleChips.tsx`, `components/capture/mic.css`, `components/capture/steps.css`,
`components/folders/EmptyState.tsx`, `components/folders/FolderHeaderCard.tsx`,
`components/brand/StudioCard.tsx`, `components/hygiene/*` (по необходимости), `components/schema/*`,
`components/attachments/*`, `components/mcp/*` (кроме новых), `components/fx/PageBackdrop.tsx`,
`components/folders/*`, `components/PreferenceCard.tsx`, `components/ui/Lightbox.tsx`, `components/ui/Tip.tsx`;
`src/hooks/useRoute.ts`, `src/lib/api.ts`, `src/lib/assets.ts`, `src/lib/events.ts`, `src/lib/prefs.ts`;
`src/styles/{app,tokens,tokens-fx,base,card,components,controls,folders,home,mcp,attachments,roles}.css`;
`src/assets/missing.json`; `README.md`, `docs/frontend.md`.

Удалено: неиспользуемые компоненты/хуки/стили прежнего интерфейса (см. §3 «Удалённое»); новых зависимостей
и изменений `packages/core`, `apps/api`, `apps/mcp`, `apps/backup`, `.env.example`, `docker-compose.yml` нет.
