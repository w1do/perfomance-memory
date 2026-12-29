## Context

> **Историческая запись.** Значения оболочки ниже (холст, окно с рамкой/радиусом и внешними полями)
> относятся к этапу перехода на тёмный Overview. В [folders-premium-ux](../folders-premium-ux/proposal.md)
> оболочка позже переведена на **full-bleed** (100% × `100dvh`, без полей/рамки/радиуса; `.canvas` скрыт за
> непрозрачным окном); актуальное состояние — [docs/frontend.md](../../../docs/frontend.md).

Изменение реализовано в веб-слое; `packages/core`, `apps/api`, `apps/mcp`, `apps/backup`, compose и `.env` не
менялись. Ниже — решения, принятые и зафиксированные в коде. Мотивация и границы — `proposal.md` §1–2,
требования — `specs/*/spec.md`, данные и критерии — `proposal.md` §6–10.

Фактические точки опоры в репозитории:
- тема: `apps/web/src/styles/tokens.css` (единственный `:root` с `color-scheme: dark`), `tokens-fx.css`
  (геометрия окна, рейла, шапки, z-слои), `index.html` (`color-scheme: dark`, Inter 400/500/600,
  JetBrains Mono 400/500);
- оболочка: `apps/web/src/styles/shell.css`, `components/fx/PageBackdrop.tsx` (`.canvas` + сетка),
  `components/shell/Rail.tsx`, `components/Header.tsx`, `components/Footer.tsx`, `App.tsx`;
- Overview: `pages/HomePage.tsx`, `components/home/StatsCard.tsx`, `ActivityCalendar.tsx`, `FoldersCard.tsx`,
  `RecentCard.tsx`, `components/CaptureCard.tsx`, `styles/home.css`;
- временной ряд: `hooks/useRuleTimeline.ts`, `lib/activity.ts` (+`activity.test.ts`);
- модалки: `components/mcp/McpModal.tsx`, `components/home/MainFileCard.tsx` (`MainFileModal`),
  `components/onboarding/HowToCard.tsx` (`HelpModal`), `components/Modal.tsx`;
- иконки: `components/Icon.tsx`, `components/Decor.tsx`, `lib/assets.ts`, `assets/manifest.json`,
  `assets/missing.json`;
- конфигурация клиента: `lib/prefs.ts`, `lib/events.ts`, `lib/api.ts`, `hooks/useRoute.ts`;
- проверки: `apps/web/vitest.config.ts` (`environment: 'node'`, `src/**/*.test.ts`), существующие
  `lib/activity.test.ts`, `lib/clipboardRule.test.ts`, `lib/formatRuleForClipboard.test.ts`.

Ограничения проекта сохраняются: бизнес-логика в `packages/core`, web — тонкий слой; конфигурация только
`.env`; оформление и иконки — из склада CMS (свои SVG и lucide/heroicons запрещены); сырые цвета — только в
токенах/стилях; «не выдумывать данные».

## Goals / Non-Goals

**Goals:**
- тёмный Overview ref 1: холст, окно, рейл, шапка, карточки;
- одна тёмная тема; токены и типографика Inter с весами до 600;
- пять виджетов на существующих API; честные состояния загрузки/пусто/ошибки;
- сохранение всей прежней функциональности (захват, превью, папки, MCP, главный файл, подсказки, гигиена,
  экспорт/импорт, вход/выход);
- иконки только из CMS, отсутствующие — с заменами и записью в `missing.json`;
- адаптив и доступность; актуализация документации.

**Non-Goals:** светлая тема/переключатель; новые API, коллекции, env; новые зависимости; самодельные SVG;
пересъёмка скриншотов (выполнена позже в `folders-premium-ux`) и удаление старых ассетов в этом изменении.

## Decisions

1. **D1. Только тёмная тема; переключатель удалён.** Единственный `:root` в `tokens.css` —
   `color-scheme: dark`; `index.html` не содержит скрипта выбора темы; в `App.tsx`/`Header.tsx` нет
   состояния/кнопки темы. Тема не зависит от `localStorage` и системной настройки. Альтернатива —
   оставить светлую: тогда Overview, Folders и Login разъедутся с ref 1.

2. **D2. Токены Overview с алиасами под старые имена.** `tokens.css`: `--bg #080808`, `--surface #111113`,
   `--surface-2 #18191b`, `--border #242426`, `--border-strong #2a2a2c`, `--card-hover #1e1e1f`,
   `--active #26262a`, `--text #ffffff`, `--muted #7d7d7e`, `--muted-2 #9a9a9b`, `--blue #68a0f8`,
   `--green #48c880`, `--orange #ff812e`, `--yellow #f0c020`, `--yellow-2 #ffd128`, `--lavender #b898f8`,
   `--red #ff4040`, `--hatch-bg #1e1e1f`, `--hatch-line #2c2c2c`. Старые `--color-*`, `--role-*`,
   `--shadow-*: none`, `--radius-*`, `--text-*` сохранены алиасами/значениями, чтобы компоненты и
   `tailwind.config.ts` работали без переписывания. `tokens-fx.css`: `--radius-card 16px`, `--rail-w 57px`,
   `--header-h 60px`, `--window-radius 30px`, `--window-border 9px`, `--window-pad 64px`, z-слои; на ≤899 px —
   окно 24/6/12, шапка 54. Отдельной тёмной темы больше нет.

3. **D3. Типографика.** Inter подключён в `index.html` с весами 400/500/600 (700 не используется);
   JetBrains Mono 400/500 — для кода, ID и `PREFERENCES.md`. Токены: `--font-heading`/`--font-body` = Inter,
   `--font-mono` = JetBrains Mono; `--text-display 32px`, `--text-h1 23px`, `--text-h2 26px`,
   `--text-h3 14px`, `--text-lead 15px`, `--text-body 13px`, `--text-caption 10px`;
   `--weight-heading 600`, `--weight-body 400`, `--tracking-heading -0.02em`. H1 — 23 px/500, заголовки
   карточек — 14 px/500, крупные метрики — 32 px/500, подписи — 8–10 px. Вес выше 600 не используется.
   Manrope/Satoshi не добавлялись — новая загрузка ради того же эффекта.

4. **D4. Иконки и декор — только из CMS.** `Icon` (`components/Icon.tsx`) — CSS-маска `currentColor` из
   `assets/icons/*.svg`; `Decor` — маска из `assets/decor/*.svg`; глоб `lib/assets.ts` подключает только эти
   два каталога. `IconName` содержит реально существующие ключи; отсутствующие записаны в
   `assets/missing.json` и заменены: `home`→`project`, `bell`→`chat`, `logo`→`decor-1`, `sparkle`→`ai`,
   `arrow-up`→`upload`, `arrow-up-right`→`chevron-right` + `.icon--plain` + `.icon--diag` (↗, rotate −45°),
   `chevron-left`→`chevron-right` + `.icon--plain` + `.icon--flip` (rotate 180°; в Lightbox —
   `.lightbox__arrow--back`), `activity`→`clock`, `layers`→`project`. `.icon--plain` (`mask-size: 200%`)
   обрезает квадратную рамку ассета; `chevron-down` + `.icon--plain` — шеврон чипа пользователя.
   Это осознанная замена, а не новые SVG; если склад даст оригиналы — меняются только имя/файл/запись.
   Каталоги `icons3d`, `illustrations`, `backgrounds` и старые записи `manifest.json` остаются, но
   `lib/assets.ts` их не импортирует.

5. **D5. Оболочка: холст → окно → рейл + контент.** `App.tsx` рисует `.app-shell` с `PageBackdrop`
   (`.canvas` + `.canvas__grid`) и `.app-window` (рамка `--window-border` `#505050`, радиус
   `--window-radius`, фон `--bg`), внутри — `.app-rail` и `.app-pane` (`.app-header` + `main.app-main`).
   `main` скроллится внутри окна; `Footer` остаётся в `main`. На ≤899 px окно перестраивается в одну
   колонку, рейл уходит вниз. CSS — `shell.css`. Прежние aurora/3D-декор/стекло не используются.

6. **D6. Рейл — функция навигации, не декор.** `components/shell/Rail.tsx`: логотип `decor-1` (клик — на
   главную), «Обзор» (`project`), «Папки» (`folder`), внизу MCP (`plug`, `McpModal`), главный файл (`file`,
   `MainFileModal`) и выход (`logout`, только при `auth.required`). Активный пункт — белая плитка 36×36 r10,
   чёрная иконка; остальные `--muted`; `aria-label`, `title`, `aria-current="page"`. Отдельных проектов/списка
   проектов в рейле нет — проекты доступны через `FoldersPage`. На мобильном — нижняя строка (кнопки 34×34).

7. **D7. Шапка: заголовок, реальный поиск, профиль из сессии и подсказки.** `Header.tsx` получает
   `title` («Обзор»/«Папки»), `onSearch`, `onOpenHelp`, `onLogout`. Поиск — форма `role="search"`; Enter с
   непустым запросом вызывает `onSearch(q)`, `App` делает `navigate({ page: 'folders', path: null, q })`;
   `useRoute` кладёт `q` в query, `FoldersPage` принимает `query` и синхронизирует поле. Чип пользователя:
   email из `localStorage['pm.account']` (записывается в `Login` после успешного входа), имя — часть до `@`,
   fallback — «Личная память» / «профиль без входа»; это честный клиентский источник, сервер email не отдаёт.
   Меню чипа — ссылки студии/Telegram/контакта из `/api/status` и выход. Кнопка `.bell` (иконка `chat`)
   открывает `HelpModal`; точка `#FF812E` — `!hints.hidden && (!visited || !copied)`, где `visited` —
   `pm.visited.folders` (ставит `App` при переходе в папки), `copied` — `pm.mcp.copied` (ставит `McpModal`
   после копирования адреса). Постоянной «декоративной» точки нет.

8. **D8. Overview — пять виджетов в фиксированной сетке.** `pages/HomePage.tsx`: `StatsCard` (график),
   `ActivityCalendar`, `CaptureCard`, `FoldersCard` (донат), `RecentCard`. `home.css`: `.overview` grid с
   зазором 7 px; на ≥900 px 24 колонки: верх — график 17 + календарь 7, низ — карточка помощи, донат,
   последние правила по 8; сетка тянется на высоту `.app-main` (`grid-template-rows: 1.15fr / 1fr`).
   На <900 px — одна колонка в порядке chart → calendar → assist → donut → recent. Заголовки/метрики —
   из токенов; карточка `Card` — `#111113`/`#242426`/r16/без теней.

9. **D9. График — 12 периодов по `created_at`, HTML/CSS-столбцы.** `StatsCard.tsx` использует
   `useRuleTimeline()` и `lib/activity.ts`: `periodBins(items, mode)` строит 12 месяцев или 12 недель
   (недели с понедельника); источник — `GET /api/preferences` (`api.list({ limit: 500, cursor })`), не
   `/api/stats` и не папки. `useRuleTimeline` кэширует результат на модуле, читает до 10 страниц по 500
   (максимум 5000 правил) и перезагружается по `CHANGE_EVENT`. Метрика — `stats.total`; в заголовке —
   `bins[11]` и `bins[10]`, дельта периода; у выбранного столбца — значение и дельта к предыдущему
   (`deltaOf`/`deltaLabel`: `▲ +N%`, `▼ -N%`, `0`, абсолютный fallback). Ось Y — `niceMax`/`yTicks` (5
   подписей 8 px, без сетки). Столбцы — `<button class="chart__bar">` (HTML/CSS): невыбранные — фон
   `--hatch-bg` с диагональной штриховкой `--hatch-line`, выбранный — `--blue`; белая риска 10×2; радиус 9;
   высота по значению, минимум 6 px. Выбор — клик и `←`/`→`/`Home`/`End`, `aria-pressed` и `aria-label`.
   Кнопки `.round-btn` (`copy` — `HygieneModal`, `project` — `PlacementModal`), скелетон 12 баров,
   пусто при `total = 0`, текст ошибки. Хук экспортирует `TIMELINE_LIMIT = 5000` и возвращает
   `truncated: boolean` (устанавливается, если после 10-й страницы остался `next`); при `truncated` в шапке
   метрики показывается «последние 5000 правил» с `title` «График и календарь построены по последним
   загруженным правилам».

10. **D10. Календарь — реальные дни по `created_at`.** `ActivityCalendar.tsx` использует тот же
    `useRuleTimeline` и `dayCounts(items)`; сетка месяца Пн–Вс (`calendarMonth`), дни без правил — без
    заливки, с правилами — `--surface-2`, выбранный — `--blue` с тёмным текстом; пустые клетки —
    штриховка. По умолчанию выбран сегодняшний день и текущий месяц; навигация `←`/`→` по месяцам, вперёд
    нельзя дальше текущего. При переходе в другой месяц выбирается первое число (в текущем — сегодня).
    Нижняя строка — число правил выбранного дня и дельта к предыдущему дню (`deltaOf`). При `truncated` в
    `title` сводки добавляется « · последние 5000 правил». Скелетон 35 клеток, ошибка — текст. Это заменяет
    прежнее пустое состояние: API не изменился, активность считается из
    `created_at` существующего списка правил.

11. **D11. Донат — верхнеуровневые папки, не полярность.** `FoldersCard.tsx` берёт `api.folders()`, оставляет
    корневые узлы с `total_count > 0`, сортирует по убыванию, берёт топ-5 (цвета `#FF812E`, `#68A0F8`,
    `#B898F8`, `#48C880`, `#F0C020`) и добавляет «Другое» (`#3A3A3C`, сумма остальных). SVG-кольцо r48,
    stroke 17, center sum = сумма сегментов; легенда — кнопки, клик открывает папку (`onOpenFolder(path)`),
    для «Другое» — все папки; кнопка «Все папки». Инсайт — крупнейшая папка: «Больше всего правил — в „…“:
    N из M правил». Загрузка — скелетон кольца и легенды. Полярность осталась в донате только как
    «Индекс любви» в последних правилах.

12. **D12. Карточка помощи/захвата остаётся на Overview.** `CaptureCard.tsx` — не модалка: реальные `stats`
    (`total`, `like`, `dislike`, `folders`, `projects`) в сводке и мини-блоках «Правил»/«Папок», поле ввода,
    кнопка `upload`, `MicButton` (`mic`/`stop`), `PipelineSteps` и `PreviewModal`; логика — прежний
    `useCapture.ts` (`api.transcribe`, `api.preview`, `api.save`). Кнопка «Подсказки» в заголовке шлёт
    `HELP_OPEN_EVENT`; `HelpModal` — отдельная модалка. При `total = 0` — приглашение сказать первое правило.
    Мобильный док и отдельный hero больше не нужны: карточка входит в сетку одной колонкой.

13. **D13. Последние правила и «Индекс любви».** `RecentCard.tsx`: `api.list({ limit: 6 })`, «Индекс любви» —
    `scoreOf(like, dislike)` (0–100, 20 штрихов по 2×10, включено `round(score / 5)`, значение `score`);
    строки: `shortDate(updated_at)` + `relativeDay(updated_at)`, статус-пилюля полярности с точкой
    (зелёная/красная), `statement` с обрезкой, `strength/5`; клик — папка правила; «+» шлёт `FOCUS_MIC_EVENT`;
    футер «Все правила» ведёт в папки (`chevron-right` + `.icon--plain` + `.icon--diag`). Пустое
    состояние/скелетон/ошибка. Прежняя карточка проектов и
    общий заголовок карточек удалены; заголовки задаются в каждой карточке.

14. **D14. Модалки и сохранение функциональности.** `App.tsx` держит `mcpOpen`, `mainOpen`, `helpOpen` и
    слушает `MCP_OPEN_EVENT`/`HELP_OPEN_EVENT`; `McpModal` — адрес, копирование (`pm.mcp.copied`),
    `McpClientPanel`/`McpSteps`/`McpStatusColumn`/`McpCodeBlock`; `MainFileModal` — `api.exportMd()` и
    ссылка `/api/export.md`; `HelpModal` (в `HowToCard.tsx`) — шаги по `stats`/`pm.*`, скрытие/возврат
    подсказок, примеры (`FILL_CAPTURE_EVENT`). Гигиена — кнопки в `StatsCard`; экспорт/импорт — `SchemaActions`
    в `FolderTree`; `FoldersPage` и `Login` сохранены; `Login` после успеха пишет `pm.account`.
    Прежние MCP-бар/чип, ссылки в шапке, карточка проектов, иллюстрации и 3D-иконки со своими стилями
    удалены как неиспользуемые; внешние ссылки переехали в меню профиля.

15. **D15. Данные — существующие API; честные состояния.** Источники: `GET /api/stats`,
    `GET /api/preferences` (список и `q`), `GET /api/folders`, `GET /api/export.md`, `GET /api/status`.
    Бизнес-логика и контракты не менялись. Временной ряд читается до 5000 правил (10×500); `truncated`
    явно показывается в графике и календаре. При пустых/ошибочных ответах — пусто/ошибка/скелетон.
    Никаких LLM-сводок, фиктивных процентов/дней/уведомлений.

16. **D16. Движение, доступность, адаптив.** Фокус `1px solid #FFFFFF` (`base.css`), hover `--card-hover`,
    active `--active`, `::selection` — `--blue`/`#080808`. Анимации: `enter-up` 240 мс + stagger 36 мс,
    `skeleton-pulse` 1.1 с, `veil-in` 160 мс, `modal-in` 180 мс, `menu-in` 160 мс, `tip-in` 150 мс,
    `bar-grow` 260 мс (scaleY), `mic-pulse` 1.2 с ×3 (только `no-preference`). Все — `transform`/`opacity`;
    `skeleton-pulse` и `mic-pulse` — индикаторные анимации длиннее 300 мс.
    `prefers-reduced-motion: reduce` обнуляет длительности/отключает скролл (`base.css`). Адаптив: <900 px
    одна колонка + нижний рейл; ≤720 px скрыты поиск и текст/шеврон чипа; SVG-донат и сетка графика
    масштабируются, горизонтального скролла нет. `Icon`/`Decor` и кнопки сохраняют `aria-label`; модалки
    `Modal` — `role="dialog"`, `Esc`, возврат фокуса; `aria-current` у рейла; `aria-pressed` у выбора столбца/
    дня.

17. **D17. Документация — часть изменения.** `README.md`, `ARCHITECTURE.md`, `STRUCTURE.md`, `MAP.md`,
    `docs/frontend.md`, этот OpenSpec. `MAP.md` и `README.md` ссылаются на каждый файл `docs/`; в корне нет
    служебных отчётов; `CHANGELOG.md` и `CLAUDE.md` не менялись. Позже, в `folders-premium-ux`,
    `docs/screenshots/` пересняты под v2: 10 снимков (1440×900 и 390×844); README/MAP/STRUCTURE/docs/frontend
    ссылаются на новые файлы, старые шесть удалены.

18. **D18. Проверки и тесты.** Добавлен `apps/web/src/lib/activity.test.ts` (таблицы: месячные/недельные
    корзины, дельты, `niceMax`, `scoreOf`, дни, календарь, даты) — в существующем `vitest` (node,
    `src/**/*.test.ts`). Остальные тесты web прежние (`clipboardRule.test.ts`, `formatRuleForClipboard.test.ts`).
    Подтверждено лидом: `cd apps/web && npx tsc -p tsconfig.json --noEmit` exit 0, `npx vitest run` — 24 теста
    exit 0, `npx eslint src` exit 0, `npm run build -w @preference-memory/web` exit 0, `npm run lint` exit 0;
    скриншоты 1024×768, 1440×900, 390×844 и папок сняты и просмотрены, горизонтального скролла нет.

## Risks / Trade-offs

- **Временной ряд ограничен 5000 правилами** (`TIMELINE_LIMIT`); при усечении UI явно показывает «последние
  5000 правил» в графике и `title` календаря, но на больших базах агрегаты всё равно считаются по части
  данных. Серверная агрегация — возможное отдельное улучшение.
- **Иконки-замены** (`project` вместо дома, `chat` вместо колокольчика, `decor-1` вместо логотипа и др.)
  визуально отличаются от референса; это следствие отсутствия ассетов в CMS, а не ошибка вёрстки.
- **Email в шапке хранится в `localStorage`** (`pm.account`), потому что `/api/auth/me` его не отдаёт;
  после очистки хранилища — нейтральная подпись. Это клиентские данные, не секрет.
- **Индикаторные анимации** `.skeleton` (1.1 с, бесконечно) и `mic-pulse` (1.2 с ×3) длиннее исходного
  диапазона 150–300 мс; оставлены как индикаторы, `bar-grow` — 260 мс в диапазоне.
- **Старые ассеты (`icons3d`, `illustrations`, `backgrounds`)** остаются в репозитории и `manifest.json`,
  но не используются; удаление — отдельным изменением.
- **Страницы Folders/Login/модалки** переведены на тёмные токены, но их плотность и размеры шрифтов
  (8–10 px) требуют проверки на реальных экранах и при приёмке.
