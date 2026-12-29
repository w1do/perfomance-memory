## Purpose

Фактическая визуальная система UI/UX v2 «Тёмный премиум, проще и красивее»: та же тёмная палитра Overview,
крупнее типографика, больше воздуха, мягкая глубина без тяжёлых эффектов, живое движение 200–300 мс и
адаптив. Общие правила распространяются на Overview, экран «Папки», модалки, логин, карточку правила и
общие элементы; поведение и данные не меняются. Иконки — только из CMS-склада, цвета — через токены.
Фактические значения ниже сверены с `styles/tokens.css`, `tokens-fx.css`, `base.css`, `card.css`, `shell.css`,
`home.css`, `folders.css`, `components.css`, `controls.css`.

## ADDED Requirements

### Requirement: Тёмная палитра и токены
Система MUST сохранять тёмную палитру Overview из `apps/web/src/styles/tokens.css` (поверхности
`#080808`/`#111113`/`#18191b`, рамки `#242426`/`#2a2a2c`, текст `#ffffff`/`#9a9a9b`/`#7d7d7e`, акценты
`--blue`, `--green`, `--orange`, `--yellow`, `--yellow-2`, `--lavender`, `--red`, роли `--role-*`) и
`color-scheme: dark`; светлой темы/переключателя MUST NOT быть. Новые и изменённые цвета MUST задаваться
токенами `tokens.css`/`tokens-fx.css` или `color-mix()` из них; в TSX MUST NOT быть сырых
`#hex`/`rgb()`/`hsl()`. Тяжёлые тени, `backdrop-filter`/blur, неон и эмодзи в UI MUST NOT использоваться:
`box-shadow`/`backdrop-filter`/`text-shadow` в `styles/` и `components/` отсутствуют; `--shadow-*: none`.
Глубина — тонкие рамки, поверхности `--surface`/`--surface-2`/`--card-hover`/`--active`, акцентные подложки
`--role-*-soft`/`--color-accent-soft`. Единственное исключение из «цвета только через токены» — две
`rgba`-строки неиспользуемой диагональной сетки холста в `shell.css` (наследие v1; `.canvas` скрыт за непрозрачным окном). Hover карточек — `translateY(-2px)`
(220 мс) без тени.

#### Scenario: Палитра не изменилась
- **WHEN** сравниваются значения токенов `tokens.css`
- **THEN** цвета поверхностей, рамок, текста и акцентов те же; `color-scheme: dark`; переключателя темы нет

#### Scenario: Нет тяжёлых эффектов
- **WHEN** проверяются `styles/` и `components/`
- **THEN** нет `box-shadow`, `backdrop-filter`, `text-shadow`, неона и эмодзи; hover-подъём −2 px

#### Scenario: Сырые цвета
- **WHEN** ищутся `#hex`/`rgb()`/`hsl()` в `apps/web/src/**/*.tsx`
- **THEN** совпадений нет; в CSS сырые цвета — только две `rgba`-строки сетки в `shell.css`

### Requirement: Типографическая шкала
Система SHALL использовать фактические токены и размеры: `--text-h1: 30px` (H1 в шапке 30 px, на ≤899 —
28 px; `.login__title` 28 px); `--text-h3`/`--text-lead: 16px` (заголовки виджетов/карточек 16 px;
`.folder-card__name` 17 px; `.folder-hero__name` 26 px, 24 px на ≤899; `.empty-state__title` 18 px;
заголовок `.modal-panel` 18 px; `.drawer__title` 20 px); `--text-display: 40px` объявлен, метрики
рендерятся как 38 px (`.stat-chart__total`, `.mini-stat__value`, `.donut__sum`), в компактном Overview —
34 px; `--text-body: 14px`; `--text-caption: 12px` (фактические подписи 11–12 px; `.seg__count`, `.chart__*`
— 11 px). Литеральные `font-size` 8/9/10 px в `styles/` и `components/` MUST NOT встречаться (grep пуст);
в TSX сырых размеров 8–10 px нет. Веса — только 400/500/600; шрифты — Inter и JetBrains Mono; трекинг
заголовков `-0.015em`; метрики/счётчики — `tabular-nums`. `.eyebrow` 12, `.btn` 13, `.btn-sm` 12,
`.chip` 12, `.seg__item` 12, `.input` 13 (`.filterbar__input` 14), `.tip` 12, email в шапке 11, подвал 12.

#### Scenario: Заголовки и метрики
- **WHEN** измеряются вычисленные стили
- **THEN** H1 30 px (28 на ≤899), заголовки виджетов 16 px, метрики 38 px (34 в компактном Overview),
  body 14 px, подписи ≥11 px

#### Scenario: Нет 8–10 px
- **WHEN** ищутся `font-size: 8px|9px|10px` в `apps/web/src/styles` и `apps/web/src/components`
- **THEN** совпадений нет

#### Scenario: Веса и шрифты
- **WHEN** проверяются шрифты интерфейса
- **THEN** Inter 400/500/600 и JetBrains Mono; вес 700+ не используется

### Requirement: Отступы, воздух и оболочка
Система SHALL использовать фактические отступы: `.card` padding 24 px (26 px на ≥1200), радиус
`--radius-card: 18px`; `.modal-panel` padding 24 px, r20; `.login-card` 390 px, padding 32, r22, gap 18;
`.folder-card` padding 22 px (24 на ≥1200, 16 на ≤767); `.pref-card` padding 24 px (26 на ≥1200, 18 на
≤767); `.folder-hero` padding 22/24 px (18 на ≤899); `.folders-page` gap 18 px (14 на ≤767),
`.folders-panel` gap 16, `.folder-grid`/`.rules-grid` gap 14, `.overview` gap 14 px. Компактный Overview
`(min-width: 900px) and (max-height: 820px)`: gap 12, padding карточек 16, метрики 34, `.donut__chart`
120–152 px, скрыт `.assist__meta`, `.assist__summary` в одну строку, `.recent__list` до 114 px.
Геометрия оболочки — **full-bleed**: `.app-shell` без внешних полей и центрирования, `.app-window` —
`inline-size: 100%`, `block-size: 100dvh`, без рамки и радиуса; `--rail-w: 60px` (кнопки 42×42, 38 на ≤899;
логотип 30), `--header-h: 68px` (60 на ≤899); `.app-main` padding 20/28/28 (14/14/18 на ≤899); шапка
`.app-header` 28 px по бокам (16 на ≤899). Внешние поля, рамка и радиус окна и их медиа-блоки удалены.
`.canvas` остаётся в DOM, но за непрозрачным окном не виден.
**Согласованные отступления от исходного брифа:** рейл 60 вместо 57, шапка 68 вместо 60 (54), карточки
22–26/18/16 вместо единых 24–28; ранее принятые окно с рамкой/радиусом и внешние поля после приёмки
удалены полностью (full-bleed) — направление «проще и красивее», не дефект.

#### Scenario: Full-bleed
- **WHEN** открыта страница на 1440, 1024 и 390 px
- **THEN** `.app-shell` без внешних полей и центрирования, `.app-window` занимает 100% × `100dvh` без рамки
  и радиуса; рейл 60, шапка 68 (60 на ≤899); `.canvas` скрыт за непрозрачным окном

#### Scenario: Карточки и сетки
- **WHEN** измеряются `.card`, `.modal-panel`, `.folder-card`, `.pref-card`, `.overview`
- **THEN** значения соответствуют D3: 24/26, 24/r20, 22/24/16, 24/26/18, gap 14

#### Scenario: Компактный Overview
- **WHEN** viewport 1024×768 (min-width 900 и max-height 820)
- **THEN** активен компактный режим: gap 12, padding карточек 16, метрики 34, донат 120–152, `.assist__meta`
  скрыт, `.recent__list` до 114 px

### Requirement: Движение и reduced-motion
Система SHALL использовать только `transform`/`opacity` и длительности 200–300 мс: `.enter` — `enter-up`
260 мс + stagger 40 мс (`--i`; Card ограничивает индекс 8); `.veil-in` 200 мс; `modal-in` 220 мс; `menu-in`
200 мс; `tip-in` 180 мс; `bar-grow` 280 мс; `folders-panel-in` 240 мс; `pop-in` 200 мс; drawer — панель
`translateX(-100% → 0)` 240 мс, подложка 220 мс, размонтирование через 220 мс; hover/active кнопок, карточек,
строк, чипов — 200–220 мс; `.card[data-lift]`/`.folder-card:hover` — `translateY(-2px)` 220 мс. Анимировать
высоту/ширину/отступы, 3D/параллакс/неон/эмодзи MUST NOT. Индикаторные `.skeleton` (1.1 с, бесконечно) и
`.mic[data-first]` (`mic-pulse` 1.2 с ×3, только при `prefers-reduced-motion: no-preference`) сохранены.
При `prefers-reduced-motion: reduce` `base.css` обнуляет длительности/повторы (0.01 мс): карточки, drawer,
модалки и меню появляются сразу.

#### Scenario: Hover карточки
- **WHEN** курсор на `.folder-card` или `.card[data-lift]`
- **THEN** карточка поднимается на 2 px за 220 мс; тени нет

#### Scenario: Появление списка
- **WHEN** открывается экран «Папки» с карточками
- **THEN** карточки появляются с `enter-up` 260 мс и задержкой 40 мс на `--i`

#### Scenario: Reduced motion
- **WHEN** `prefers-reduced-motion: reduce`
- **THEN** анимации/переходы длятся 0.01 мс, drawer и модалки видны сразу, `mic-pulse` не объявляется

### Requirement: Карточка «Папки» на Обзоре
`components/home/FoldersCard.tsx` SHALL использовать только `GET /api/folders` (другие источники, включая
`/api/stats`, MUST NOT использоваться). Логика: корни с `total_count > 0` по убыванию, топ-5 + «Другое»
(сумма остальных), сумма в центре; клик по сегменту/легенде открывает папку (`onOpenFolder(path.join('/'))`,
«Другое» и «Все папки» — все папки via `null`). Фактическое оформление: SVG-кольцо r48/stroke 15,
`.donut__chart` `clamp(124px, 41%, 164px)`, `.donut__sum` 38 px (34 в компактном Overview); сегменты
`.donut__seg` — интерактивные круги (`role="button"`, `tabIndex=0`, клик и Enter/Space, `aria-label` с
именем и числом, `<title>`); легенда `.donut__item` — кнопки (min-height 32, точка 8 px, имя 13 px, счётчик
12 px `tabular-nums`, hover `--card-hover`); пустое состояние `.donut__empty` («Правил пока нет»/«Папок пока
нет», кнопка «Открыть папки») и скелетон; инсайт `.donut__insight` «Лидер — «…»: N из M правил» (ошибка
`api.folders` выводится там же). Выдуманных чисел/процентов MUST NOT быть.

#### Scenario: Клик по легенде и сегменту
- **WHEN** пользователь нажимает строку легенды или сегмент-круг
- **THEN** открывается соответствующая папка; запросы карточки — только `/api/folders`

#### Scenario: Больше пяти папок
- **WHEN** корневых папок с правилами 7
- **THEN** в донате 5 папок + «Другое» с реальной суммой; «Другое» открывает все папки

#### Scenario: Пусто
- **WHEN** в `/api/folders` нет корней с правилами
- **THEN** показано пустое состояние с кнопкой «Открыть папки», выдуманных сегментов нет

### Requirement: Overview и остальные экраны в едином стиле
Overview SHALL сохранять пять виджетов (`StatsCard`, `ActivityCalendar`, `CaptureCard`, `FoldersCard`,
`RecentCard`) и их данные/логику; изменения — типографика/отступы/движение, футер «Все правила» в
`RecentCard` ведёт на `/folders?view=rules` (иконка `chevron-right` + `.icon--plain`). Фактические размеры:
заголовки виджетов 16, метрики 38 (34 компакт), подписи 11–13, `.cal__cell` 12 (13 на ≤899),
`.assist__summary` 13, `.recent__name` 13, `.chart__y/x/pill` 11; `.overview` gap 14; компактный режим —
см. требование «Отступы, воздух и оболочка». Модалки: `.modal-panel` padding 24/r20, заголовок 18 px,
`modal-in` 220 мс; портал, `--z-modal`, `Esc`, возврат фокуса, `body.overflow` сохранены. Логин: карточка
390/32/r22/gap 18, заголовок 28, поля 13, eyebrow 12. `PreferenceCard`: `pref-card` padding 24/26/18,
`pref-card__statement` 16, `pref-card__details` 13, `pref-card__raw` 12, `pref-card__foot` 12,
`pref-polarity` 12, `pref-level` 12, `pref-card__actions` opacity 0.55 → 1 на hover/focus (при `hover: none`
— 1), действия/вложения/история/drag сохранены. Общие контролы: `.btn` 13/min 36, `.btn-sm` 12/min 32,
`.btn-icon` 36, `.chip` 12/min 32, `.seg__item` 12/min 30, `.seg__count` 11, `.row-item` 46/8 10,
`.tile` 14, `.code-block` 12, `.tip` 12 (180 мс). Новых виджетов, API-запросов и данных MUST NOT быть.

#### Scenario: Overview 1440×900
- **WHEN** открыт Overview на 1440×900
- **THEN** пять виджетов на месте, данные прежние, gap 14, заголовки 16, метрики 38, подписи ≥11;
  компактный режим не активен

#### Scenario: Модалка
- **WHEN** открыта любая модалка (MCP, главный файл, помощь, предпросмотр, экспорт/импорт, гигиена)
- **THEN** padding 24, заголовок 18, тело 13–14, подписи ≥11, `Esc`/фокус-возврат работают как прежде

#### Scenario: Логин
- **WHEN** открыт экран входа
- **THEN** карточка 390/32/r22, заголовок 28, поля 13, eyebrow 12; бренд/декор прежние

### Requirement: Иконки только из CMS-склада
Система MUST использовать только `Icon` и `Decor` (CSS-маски из `apps/web/src/assets/icons/` и
`apps/web/src/assets/decor/`); сторонние наборы и самодельные SVG MUST NOT добавляться. Новые экраны
используют существующие `IconName` (`folder`, `folder-open`, `search`, `filter`, `plus`, `pencil`, `trash`,
`close`, `chevron-right`, `chevron-down`, `file`, `image`, `clock`, `copy`, `like`, `dislike`, `check` и др.);
декор — `decor-1`/`decor-2` в рейле/логине. `apps/web/src/assets/missing.json` содержит 17 записей, в т.ч.
девять отсутствующих имён (`home`, `bell`, `logo`, `sparkle`, `arrow-up`, `arrow-up-right`, `chevron-left`,
`activity`, `layers`) с заменами; в этом изменении новых записей не добавлялось. Если имя понадобится и его
нет в складе — поиск в CMS, при отсутствии: пустой слот `Icon`, замена существующим ассетом и запись в
`missing.json` с попытками поиска.

#### Scenario: Иконка папки
- **WHEN** карточка папки рисует иконку-плитку
- **THEN** используется `Icon name="folder"`, файл существует в `assets/icons/`, сторонних иконок нет

#### Scenario: Отсутствующий ассет
- **WHEN** интерфейсу нужна отсутствующая иконка
- **THEN** она занесена в `missing.json` с попытками поиска и заменена существующей; своя SVG не добавляется

#### Scenario: Проверка зависимостей
- **WHEN** проверяются `package.json`/`package-lock.json`
- **THEN** новых npm-зависимостей нет; в TSX нет импортов иконочных/анимационных библиотек

### Requirement: Адаптив и отсутствие горизонтального скролла
Интерфейс MUST работать на 360, 768, 1024 и 1440 px без горизонтального скролла страницы. Внешних полей и
рамки окна нет на всех ширинах (full-bleed). Брейкпоинты фактические: ≤899 (оболочка в одну колонку +
нижний рейл, `--header-h: 60px`, H1 28, `.app-main` 14/14/18, `.folder-hero` padding 18, имя 24,
`.drawer__panel` 100%), ≤767 (`.folders-page` gap 14, `.folder-card` padding 16/счётчик 26, `.pref-card`
padding 18), ≤720 (скрыты поиск-пилюля и текст/шеврон профиля). `.folder-grid` auto-fill 360: 1 колонка на
360, 1–2 на 768 (по доступной ширине), 2 на 1024, 3 на 1440; `.rules-grid` auto-fill 390: 1 колонка на
360/768, 2 на 1024, 3 на 1440.
Тулбар/чипы переносятся; поповер позиционируется скриптом в пределах `.app-window` (ширина `min(420px, ширина приложения − 24)`, высота до 520 px/доступного места); drawer на ≤899 — 100% ширины приложения. При `hover: none` действия карточек/строк/правил видны;
`@media (pointer: coarse)` с тач-целями ≥44 px есть только в `attachments.css`; в `folders.css` кнопки
действий 32–36 px (44 px не гарантируются). Все действия доступны с клавиатуры; `:focus-visible` — 2 px
`var(--text)`, offset 2; иконочные кнопки — `aria-label`; состояния не только цветом.

#### Scenario: 360 px
- **WHEN** открыт любой обновлённый экран на 360 px
- **THEN** одна колонка, горизонтального скролла нет, действия видны (при `hover: none`), 44 px не
  гарантируются вне `attachments.css`

#### Scenario: 768 / 1024 / 1440
- **WHEN** открыты Overview и «Папки» на этих размерах
- **THEN** сетки перестраиваются: на 768 — 1–2 колонки папок и 1 колонка правил, на 1024 — 2 и 2, на 1440 —
  3 и 3; контент не выходит за пределы приложения, горизонтального скролла нет; на 1024×768 Overview в
  компактном режиме

#### Scenario: Клавиатура
- **WHEN** пользователь проходит Tab по обновлённым элементам
- **THEN** фокус видим на кнопках/сегментах/чипах/полях, все действия достижимы, подсказки/`aria-label` на месте

### Requirement: Ограничения реализации и документация
Изменение MUST затрагивать только `apps/web/src` и документацию; `packages/core`, `apps/api`, `apps/mcp`,
`apps/backup`, `.env`, `docker-compose.yml`, контракты API, `package.json`/`package-lock.json` (зависимости)
MUST NOT меняться (проверено: `git status` без этих путей, `git diff --stat -- package.json
apps/web/package.json package-lock.json` пуст). Новые файлы (`FolderCard.tsx`, `FolderDrawer.tsx`,
`useFolderActions.ts`, `useFolderPreviews.ts`, `folders.ts`, `useRoute.test.ts`) — без комментариев. Проверки:
`npx tsc -p tsconfig.json --noEmit` — exit 0; `npx vitest run` — 5 файлов/37 тестов, exit 0; `npx eslint src` — exit 0;
`npm run build -w @preference-memory/web` — exit 0; `npm run lint` — exit 0. Документация MUST описывать
фактическое состояние: `docs/frontend.md` (v2, без «в работе»), `MAP.md`/`STRUCTURE.md` (новые файлы,
`PolarityColumn` удалён), `README.md` (демо-примечание). После приёмки `docs/screenshots/` пересняты под v2:
10 снимков — `01-login.png`, `02-overview.png`, `03-folders.png`, `04-folder-rules.png`,
`05-folders-tree.png`, `06-all-rules.png`, `07-preview-modal.png`, `08-mcp-connect.png` (1440×900),
`09-mobile-folders.png`, `10-mobile-overview.png` (390×844); старые шесть снимков удалены, README/MAP/
STRUCTURE/docs/frontend ссылаются на новые файлы.

#### Scenario: Границы изменений
- **WHEN** проверяется `git diff --stat`
- **THEN** изменены только `apps/web/src/**`, `docs/**`, `MAP.md`, `STRUCTURE.md`, `README.md`,
  `openspec/changes/folders-premium-ux/**`; core/api/mcp/backup/compose/.env и зависимости не тронуты

#### Scenario: Нет комментариев в новом коде
- **WHEN** проверяются новые файлы
- **THEN** комментариев (`//`, `/*`, `<!--`) нет

#### Scenario: Проверки
- **WHEN** выполнены команды проверок
- **THEN** все exit 0; `npx vitest run` — 5 файлов/37 тестов; скриншоты `/tmp/pm-v2-overview-1024x768.png`,
  `pm-v2-folders-root-1024x768.png`, `pm-v2-folder-rules-1024x768.png`, `pm-v2-folder-drawer-1024x768.png`,
  `pm-v2-folders-root-390x844.png`, `pm-v2-overview-1440x900.png`, `pm-v2-all-rules-1024x768.png` сняты и
  просмотрены; в `docs/screenshots/` — 10 актуальных файлов v2 (см. выше)

#### Scenario: Документация
- **WHEN** документация обновлена
- **THEN** `docs/frontend.md`, `MAP.md`, `STRUCTURE.md`, `README.md` описывают v2, ссылаются на
  `openspec/changes/folders-premium-ux/` и на 10 новых файлов `docs/screenshots/`, не упоминают `PolarityColumn`
  как существующий; старых имён скриншотов нет; пути и ссылки проверены скриптом
