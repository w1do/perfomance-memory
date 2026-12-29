# Интерфейс: оформление и анимации

## Оформление

Текущий интерфейс — единственная **тёмная тема** по референсу «Тёмный Overview (ref 1)» с полировкой UI/UX v2
«Тёмный премиум, проще и красивее». Светлой темы, переключателя темы и выбора темы из
`localStorage`/системы нет: `apps/web/index.html` задаёт `color-scheme: dark`, а `:root` в
`styles/tokens.css` содержит значения Overview. Шрифты — Inter (400/500/600) и JetBrains Mono (400/500),
подключены в `index.html`; Manrope/Satoshi не используются.

Текущее OpenSpec-изменение — [openspec/changes/folders-premium-ux/](../openspec/changes/folders-premium-ux/proposal.md)
(статус: реализовано, на приёмке); предыдущее — [dashboard-overview-redesign](../openspec/changes/dashboard-overview-redesign/proposal.md)
(реализовано, на приёмке). Скриншоты в `docs/screenshots/` — 10 снимков текущего full-bleed интерфейса v2: 1440×900
(`01-login.png` — вход, `02-overview.png` — «Обзор», `03-folders.png` — корень «Папки», `04-folder-rules.png` —
папка с правилами, `05-folders-tree.png` — дерево, `06-all-rules.png` — «Все правила» с фильтром,
`07-preview-modal.png` — превью, `08-mcp-connect.png` — MCP) и 390×844 (`09-mobile-folders.png`,
`10-mobile-overview.png`).

Ассеты: активные каталоги — `apps/web/src/assets/icons/` (Termicons line, Universal Icons line; 31 SVG) и
`apps/web/src/assets/decor/` (Type ornaments, `decor-1`/`decor-2`). Каталоги `icons3d/`, `illustrations/`,
`backgrounds/` остаются в репозитории, но `apps/web/src/lib/assets.ts` их не подключает. Пути склада —
в `assets/manifest.json`, отсутствующие иконки — в `assets/missing.json` (17 записей, включая девять
отсутствующих имён: `home`, `bell`, `logo`, `sparkle`, `arrow-up`, `arrow-up-right`, `chevron-left`,
`activity`, `layers`).

**Авторы и лицензии наборов склада:** иконки Termicons (line) и Universal Icons (line); декор Type ornaments;
в репозитории также лежат прежние наборы Tech, Hero Patterns (Steve Schoger, [heropatterns.com](https://heropatterns.com),
CC BY 4.0), Platform и CTA icons (extrude), которые интерфейс сейчас не использует. В подвале —
«Сделано для YouTube-канала W1DO_DIGITAL».

### Токены

`apps/web/src/styles/tokens.css` — единственный файл значений темы (плюс производные в `tokens-fx.css`):

- поверхности: `--bg: #080808`, `--surface: #111113`, `--surface-2: #18191b`, `--border: #242426`,
  `--border-strong: #2a2a2c`, `--card-hover: #1e1e1f`, `--active: #26262a`;
- тексты: `--text: #ffffff`, `--muted-2: #9a9a9b`, `--muted: #7d7d7e`;
- акценты: `--blue: #68a0f8`, `--green: #48c880`, `--orange: #ff812e`, `--yellow: #f0c020`,
  `--yellow-2: #ffd128`, `--lavender: #b898f8`, `--red: #ff4040`; штриховка — `--hatch-bg: #1e1e1f`,
  `--hatch-line: #2c2c2c`;
- типографика: Inter/JetBrains Mono, `--text-display: 40px` (токен; метрики виджетов рендерятся 38 px, в
  компактном Overview — 34 px), `--text-h1: 30px` (28 px на ≤899), `--text-h2: 26px`, `--text-h3: 16px`,
  `--text-lead: 16px`, `--text-body: 14px`, `--text-caption: 12px`, `--weight-heading: 600`,
  `--tracking-heading: -0.015em`;
- движение: `--motion-duration: 240ms`, `--motion-duration-slow: 280ms`,
  `--motion-easing: cubic-bezier(0.2, 0.75, 0.25, 1)`, `--motion-stagger: 40ms`.

Старые имена (`--color-bg`, `--color-surface`, `--color-border`, `--color-text`, `--color-accent`, роли
`--role-*`, `--shadow-*` = `none`) оставлены алиасами, чтобы существующие компоненты и
`tailwind.config.ts` работали без переписывания. В TSX сырых цветов нет; в остальных CSS (вне
`tokens.css`/`tokens-fx.css`) сырые значения — только две `rgba`-строки неиспользуемой диагональной сетки
холста в `shell.css`.

`tokens-fx.css` — геометрия и слои: `--radius-card: 18px`, `--rail-w: 60px`, `--header-h: 68px`,
`--motion-duration-fast: 200ms`, `--z-drawer: 45` (ниже `--z-modal: 50`), `--z-dock: 30`, `--z-header: 40`,
`--z-lightbox: 55`, `--z-toast: 60`, `--z-tip: 70`; брейкпоинт `max-width: 899px` меняет только
`--header-h: 60px`. Приложение **full-bleed**: `.app-shell` без внешних полей и центрирования,
`.app-window` — `inline-size: 100%`, `block-size: 100dvh`, без рамки и радиуса; рамка, радиус и внешние поля
окна удалены (full-bleed).

### Из чего собран экран

Порядок импортов — `apps/web/src/styles/app.css`: `tailwindcss`, `tokens.css`, `tokens-fx.css`, `base.css`,
`shell.css`, `components.css`, `controls.css`, `attachments.css`, `roles.css`, `card.css`, `home.css`, `mcp.css`.

- `base.css` — типографика, `:focus-visible` (2 px `var(--text)`, offset 2), скроллбары, `.skeleton` (1.1 с),
  `.enter` (`enter-up` 260 мс + stagger), `.veil-in` 200 мс, reduced-motion (0.01 мс).
- `shell.css` — full-bleed оболочка `.app-shell`/`.app-window` (ширина 100%, высота `100dvh`, без рамки и
  радиуса, фон `#080808`), `.app-pane`, `.app-main` (padding 20/28/28; 14/14/18 на ≤899), рейл `.app-rail`
  (60 px; внизу на ≤899), шапка `.app-header` (68 px, 60 px ≤899; padding-inline 28, 16 ≤899), поиск
  `.search-pill` (260×40, 13 px), чип `.user` (аватар 36, имя 13, email 11; меню 13, `menu-in` 200 мс),
  кнопка `.bell` (40, иконка 18), логин (`.login-card` 390 px, padding 32, r22, gap 18; заголовок 28), подвал
  (12 px). `.canvas` с градиентом `#161616 → #272727 → #3E3E3E` и `.canvas__grid` остаются в DOM
  (`PageBackdrop`), но за непрозрачным окном не видны и как оформление не используются.
- `card.css` — карточка `.card`: padding 24 px (26 px на ≥1200), радиус `--radius-card` (18), hover
  `translateY(-2px)` 220 мс и рамка `--border-strong`, без теней; `.card-foot` gap 8 / padding-top 12.
- `components.css` / `controls.css` — `.modal-panel` (padding 24, r20, `modal-in` 220 мс), `.decor`, `.icon`,
  `.icon--flip`/`.icon--plain`, `.eyebrow` 12, `.btn` 13/min 36/padding 0 14, `.btn-sm`
  12/min 32, `.btn-icon` 36, `.input` 13/padding 10 12, `.chip` 12/min 32, `.seg`/`.seg__item` 12/min 30,
  `.seg__count` 11, `.row-item` 46/8 10, `.tile` padding 14, `.code-block` 12, `.tip` 12 (180 мс),
  `.collapse`.
- `roles.css` — краска роли по `data-role` (`like`, `dislike`, `ui`, `ai`, `mcp`, `service`, `enrich`, `net`,
  `accent`), значения — из `tokens.css`.
- `home.css` — сетка Overview и стили пяти виджетов: `.stat-chart`/`.chart*`, `.cal*`, `.assist*`, `.donut*`,
  `.recent*`, `.score-bars`, `.delta`, `.round-btn`, `.pill-btn`, `.skeleton`. Метрики 38 px (34 в компактном
  режиме), подписи/оси 11–13 px, заголовки виджетов 16 px; `.overview` gap 14 px.
- `folders.css` — экран «Папки» и всё UI/UX v2: `.folders-hero`, `.folders-tabs`/`.folders-controls`,
  `.folder-grid`/`.rules-grid`, `.folder-card*`, `.folder-hero*`, `.crumbs*`, `.filterbar*`, `.filters*`,
  `.empty-state*`, `.rule-skeleton`, `.pref-card*`/`.pref-polarity`/`.pref-level`, `.tree-*`, `.drawer*`.
- `mcp.css`, `attachments.css` — MCP-диалог, референсы.

React-примитивы: `components/ui/Card.tsx` (обёртка `.card` с `--i` для очереди появления),
`components/ui/Tip.tsx`, `components/ui/Lightbox.tsx`, `components/Modal.tsx` (портал, `--z-modal`, `Esc`, возврат фокуса,
блокировка скролла), `components/Icon.tsx`, `components/Decor.tsx`, `components/fx/PageBackdrop.tsx`
(рендерит невидимый `.canvas` + `.canvas__grid` за непрозрачным окном).

### Оболочка и Overview

`apps/web/src/App.tsx` после проверки входа рисует `.app-shell` → `PageBackdrop` и `.app-window`
(full-bleed: ширина 100%, высота `100dvh`, без рамки и радиуса): `Rail` (60 px, только иконки; кнопки 42×42,
логотип 30, на ≤899 — нижняя панель, кнопки 38), затем `.app-pane` с `Header` (68 px; 60 px на ≤899) и
`main.app-main` (скроллится). В `main` — `HomePage` для `/` или `FoldersPage` для `/folders`, ниже `Footer`.
Модалки `McpModal`, `MainFileModal` и `HelpModal` живут в `App` и открываются состоянием/событиями.

`pages/HomePage.tsx` — сетка `.overview` из пяти виджетов: `StatsCard` (график), `ActivityCalendar`,
`CaptureCard` (карточка помощи/захвата), `FoldersCard` (донат), `RecentCard`. На ≥900 px сетка 24 колонки:
верхний ряд — график (17 колонок) + календарь (7), нижний — помощь, донат и последние правила (по 8 колонок);
зазор 14 px, ряды автоматические, `min-block-size: 100%` (без фиксированных `1.15fr / 1fr`). На <900 px — одна
колонка в порядке: график, календарь, помощь, донат, последние правила. **Компактный режим**
`@media (min-width: 900px) and (max-height: 820px)`: gap 12, padding карточек 16, метрики 34, донат
120–152 px, скрыт `.assist__meta`, `.assist__summary` — одна строка, `.recent__list` до 114 px; на 1024×768
он активен.

- **График (`StatsCard`)** — заголовок «Правила» (16 px), крупная метрика `stats.total` (38 px; 34 px в
  компактном режиме, weight 500, tracking −0.02em), переключатель «Месяцы»/«Недели», 12 столбцов по
  `created_at` правил (месяцы — 12 последних месяцев, недели — 12 недель с понедельника; `lib/activity.ts`).
  Данные — `hooks/useRuleTimeline.ts`: `GET /api/preferences` страницами по 500, до 10 страниц
  (`TIMELINE_LIMIT = 5000`), кэш и перезагрузка по `CHANGE_EVENT`; при усечении (`truncated`) рядом с
  метрикой показывается «последние 5000 правил» с `title` «График и календарь построены по последним
  загруженным правилам». У выбранного столбца (по умолчанию последний) — значение, белая риска и пилюля
  дельты к предыдущему периоду/неделе (`deltaOf`/`deltaLabel`: `▲ +N%`, `▼ -N%` или абсолютная дельта, `0`).
  Ось Y — 5 подписей 11 px от `niceMax`/`yTicks`, без линий сетки. Невыбранные столбцы — штриховка
  `--hatch-bg`/`--hatch-line`, выбранный — `--blue`; столбцы — кнопки с `aria-pressed` и управлением
  стрелками/Home/End. Кнопки «Найти дубли» (`copy`) и «Распределить по папкам» (`project`) открывают
  `HygieneModal` и `PlacementModal`. На загрузке — 12 скелетонов, при ошибке — текст, при `total = 0` —
  пустое состояние. Столбцы — HTML/CSS-кнопки, `bar-grow` 280 мс.
- **Календарь (`ActivityCalendar`)** — месячная сетка Пн–Вс (`.cal__grid`), заголовок месяца 15 px с
  кнопками «Предыдущий/Следующий месяц» (`chevron-right` + `.icon--plain`; для «назад» ещё `.icon--flip`),
  следующий месяц недоступен дальше текущего. Дни с правилами (`dayCounts` по `created_at`) подсвечиваются,
  выбранный день — синий; пустые клетки месяца — штриховка. Подписи дней недели 11 px, клетки 12 px (13 px на
  ≤899). Нижняя строка: число правил выбранного дня и дельта к предыдущему дню; по умолчанию выбран
  сегодняшний день. При `truncated` в `title` сводки добавляется « · последние 5000 правил». На загрузке —
  35 скелетонов, при ошибке — текст.
- **Помощь/захват (`CaptureCard`)** — заголовок «Как я могу помочь?» (16 px) с иконкой `ai`, сводка из
  реальных `stats` (`total`, `like`, `dislike`, `folders`, `projects`), два мини-блока «Правил» и «Папок» с
  чипами и метриками 38 px (34 компакт), поле ввода «Напишите правило…», кнопка отправки (`upload`) и
  `MicButton`, статус и `PipelineSteps`. Логика — `components/capture/useCapture.ts` (Whisper → `preview` →
  `PreviewModal`), запись — `useRecorder`; кнопка «Подсказки» в заголовке шлёт `HELP_OPEN_EVENT`.
- **Донат (`FoldersCard`)** — карточка «Папки»: данные только `GET /api/folders`; SVG-донат r48/stroke 15 по
  верхнеуровневым папкам (`total_count` > 0, топ-5, если папок больше пяти — «Другое» с суммой остальных;
  цвета `--donut-1..5`, «Другое» — `--donut-other`), `.donut__chart` `clamp(124px, 41%, 164px)` (120–152 в
  компактном режиме), сумма 38 px (34 компакт). Сегменты `.donut__seg` — интерактивные круги
  (`role="button"`, `tabIndex=0`, Enter/Space, `aria-label`, `<title>`) и легенда-кнопки `.donut__item`
  (min-height 32, точка 8, имя 13, счётчик 12 `tabular-nums`) открывают папку (для «Другое» — все папки).
  Инсайт `.donut__insight`: «Лидер — «…»: N из M правил» (ошибка `api.folders` выводится там же). Пустое
  состояние `.donut__empty` с кнопкой «Открыть папки», скелетон кольца/легенды. Кнопка «Все папки» ведёт на
  `/folders`.
- **Последние правила (`RecentCard`)** — `GET /api/preferences?limit=6`; кнопка «+» шлёт `FOCUS_MIC_EVENT`.
  Вверху «Индекс любви» — `scoreOf(like, dislike)` = `round(like / (like + dislike) * 100)` из `/api/stats`,
  20 штрихов (заполнено `round(score / 5)`). Строка: дата (`shortDate`) + относительное время (`relativeDay`),
  статус-пилюля полярности с цветной точкой (зелёная/красная), `statement` (13 px) с обрезкой, `strength/5`
  (подсказка «Сила правила»). Клик по строке открывает папку правила. Футер «Все правила» с иконкой
  `chevron-right` + `.icon--plain` (без поворота) вызывает `onOpenAllRules` и открывает все правила —
  `/folders?view=rules`. Состояния: скелетон, ошибка, пусто.

### Экран «Папки» (UI/UX v2)

Файлы: `pages/FoldersPage.tsx`, `components/FilterBar.tsx`, `components/FolderTree.tsx`,
`components/folders/FolderCard.tsx`, `FolderDrawer.tsx`, `FolderHeaderCard.tsx`, `TreeNode.tsx`,
`EmptyState.tsx`, `components/PreferenceCard.tsx`, `hooks/useFolderActions.ts`, `useFolderPreviews.ts`,
`hooks/useRoute.ts` (+ `useRoute.test.ts`), `lib/folders.ts` (+ `lib/folders.test.ts`), `styles/folders.css`.

**Корень.** Шапка `.folders-hero` со сводкой `folderTotals` (папки, правила, проекты) и сегментом `.seg`
(`role="group" aria-label="Вид"`): «Папки» (по умолчанию) и «Все правила» со счётчиками, `aria-pressed`.
Панель `.folders-controls`: поиск `RulesSearch` (debounce 300 мс, очистка), «Дерево папок», `SchemaActions`,
«Новая папка». Маршрут разбирают чистые `parseRoute(href)`/`routeUrl(route)` из `hooks/useRoute.ts`: у
папок есть `path` (`?path=`, пустой `path=` нормализуется в `null`), `q` (`?q=`) и `view` (`?view=rules`);
неизвестный `view` игнорируется. `App.tsx` передаёт `view` в `FoldersPage`, шапка ищет через `/folders?q=…`,
футер «Все правила» в `RecentCard` идёт на `/folders?view=rules`. В корне `view === 'rules'` или непустой
`initialQuery` стартуют вкладку «Все правила»; выбор «Все правила» синхронизирует `view=rules` в URL
(`history.replaceState`), выбор «Папки» удаляет `view` и устаревший `q`, сбрасывает фильтры, поиск и
полярность. Активные поиск/фильтры в корне тоже переводят на «Все правила». **Ввод в поиске на странице —
локальное состояние и `?q=` не переписывает**; значение из шапки приходит как `initialQuery`. Вкладка
«Папки» — `.folder-grid` (`repeat(auto-fill, minmax(min(360px, 100%), 1fr))`, gap 14; 1 колонка на 360, 1–2 на 768 (по доступной ширине), 2 на
1024, 3 на 1440); «Все правила» — `FilterBar` без второго поля поиска и `.rules-grid`
(`repeat(auto-fill, minmax(min(390px, 100%), 1fr))`, gap 14; 1 колонка на 360/768, 2 на 1024, 3 на 1440). Запросы `api.list(... limit=200)` и `api.facets`
ленивые: они уходят только при `rulesActive` — открыта папка, активна вкладка «Все правила», есть поиск или
фильтры; в корне на «Папки» грузятся только дерево (`api.folders`) и превью карточек, а счётчики вкладок
берутся из дерева (`folderTotals`).

**Карточка папки (`FolderCard`).** `<article class="folder-card enter" style="--i: N">` с `data-accent` (5
акцентов: `--blue`, `--green`, `--lavender`, `--orange`, `--yellow`): кнопка `.folder-card__open`
(`aria-label="Открыть папку «…»"`) с плиткой `Icon name="folder"`, именем 17 px, путём-родителем (или
«Верхний уровень»), бейджем `.project-badge` (`projectBadge`), счётчиком `total_count` 30 px (26 px на ≤767)
и `plural`, превью 2 реальных правил (`.folder-card__preview`, точка полярности, обрезка `statement`;
скелетон из 2 строк, «Пока без правил», «Не удалось загрузить правила»), до 3 вложенных папок чипами
`.folder-chip` (иконка `folder`, имя, `total_count`) и `+N` — остальные. Подвал: подсказка «Открыть папку» и
действия «Новая подпапка», «Переименовать», «Удалить» (`btn-icon`, `aria-label`, `title`; удаление —
`btn-icon--danger`); видны на hover/focus-within и всегда при `hover: none`. Клик по карточке вне
`button`/`a` открывает папку. Карточка `draggable` (`DRAG_FOLDER`); drop принимает `DRAG_FOLDER` (смена
`parent_id`, проверка `canMoveFolder` — не на себя и не в потомка) и `DRAG_PREFERENCE` (смена `folder_path`),
цель подсвечивается `[data-drop]`, перетаскиваемая — `data-dragging`. Превью грузит `useFolderPreviews`:
`Promise.all` по корням, `api.list({ folder, limit: 2 })` (порядок `updated_at desc`); результат хука —
`Record<path, { items, error }>`: ошибка запроса отдельной папки даёт `{ items: [], error: true }`, и только
эта карточка показывает «Не удалось загрузить правила», остальные папки работают. Действия —
`useFolderActions` (`prompt`/`confirm`, `api.createFolder`/`updateFolder`/`removeFolder`, тосты); «Новая
папка» — в корневой панели.

**Шапка папки (`FolderHeaderCard`).** `.folder-hero` с `data-accent` по длине пути: крошки
`nav aria-label="Путь к папке"` («Все папки» → `onSelect(null)`, `pathCrumbs` через `chevron-right` +
`.icon--plain`, текущая с `aria-current="page"`), плитка `folder-open` 56 px, имя 26 px (24 px на ≤899),
бейдж проекта, `Badge` «люблю · N»/«не люблю · M» по загруженным правилам (`api.list ... limit=200`) и
`.folder-hero__total` — `node.total_count` (или сумма загруженных), действия: «Дерево папок», `SchemaActions`,
«Новая подпапка», переименовать, удалить. Полосы-диаграммы распределения нет — только badges/числа.

**Полярность, «Только жёсткие», правила.** В `FilterBar`: сегмент `.seg` «Все/Люблю/Не люблю» со счётчиками
загруженных правил (`aria-pressed`, `role="group" aria-label="Полярность"`), клиентская фильтрация
`applyPolarity` (`polarity` в API не уходит); чип «Только жёсткие» (`level: 'hard'` уходит в `api.list`);
счётчик `.filterbar__count` `count из total`. Правила: `api.list({ ...scope, q, limit: 200 })`, где
`scope = { ...filters, folder }`; существующий лимит 200 без пагинации. Сетка — `.rules-grid`, карточки
`PreferenceCard` (padding 24/26/18, `pref-card__statement` 16, детали 13, метаданные/футер 12,
`pref-polarity`/`pref-level` 12, `pref-card__actions` opacity 0.55 → 1 на hover/focus и 1 при `hover: none`;
copy/edit/delete, вложения/Lightbox, история, drag сохранены). Счётчики like/dislike и полярность считаются
по загруженным правилам (с учётом фильтров/`q`), при >200 правилах они неполные; общий счётчик шапки —
`node.total_count`.

**Фильтры-поповер.** Кнопка «Фильтры» (`.filters__toggle`, `aria-haspopup="dialog"`, `aria-expanded`,
`aria-controls`, бейдж `.filters__badge` активных) открывает `.filters__panel` (`role="dialog"
aria-label="Фильтры по фасетам"`): группы «Домен» (`domain`), «Кому» (`applies_to`), «Ограничения»
(`metric` → фасет `constraint_metrics`), «Теги» (`tags`); опции `.chip` с `aria-pressed`, значением (`#` для
тегов, `mono` для metric/applies_to) и реальным `count` из `GET /api/facets` для scope (`folder` + активные
фильтры, включая `level`; `q` не передаётся). Показываются первые 10 значений группы (12 для тегов); пусто —
«Пока нет значений» (`facets === null` — «Загружаю…»). Один активный фильтр на группу, повторный клик
снимает. Панель позиционируется скриптом относительно `.app-window`: `position: fixed`, ширина `min(420px, ширина приложения − 24)`, высота до 520 px и доступного места вокруг
кнопки (CSS стартует с `min(70dvh, 520px)`), под кнопкой или над ней при нехватке места, пересчёт по resize/scroll,
`z-index: var(--z-drawer)`, `pop-in` 200 мс; фокус при открытии переходит в панель. Закрытие — `Esc`, клик
вне `.filters`, кнопки «Закрыть фильтры»/«Готово»; возврат фокуса на кнопку не реализован. Активные фильтры —
`.chip.chip--active` с подписью группы, значением, иконкой `close` и `aria-label="Снять фильтр …"`; «Сбросить
всё» очищает фильтры, поиск и полярность.

**Drawer и дерево.** Кнопка «Дерево папок» (в корне и в `FolderHeaderCard`) открывает `FolderDrawer`:
портал в `.app-window` (fallback `document.body`), `.drawer` — `position: absolute; inset: 0;
z-index: var(--z-drawer)`; подложка `.drawer__veil` (`aria-label="Закрыть дерево папок"`, закрывает по клику);
панель `.drawer__panel` слева `min(400px, 100vw)` (100% на ≤899), `role="dialog" aria-modal="true"
aria-label="Дерево папок"`; фокус в панель, `Tab`/`Shift+Tab` зациклены (`trapFocus`), `Esc` и кнопка
«Закрыть» закрывают, `body.overflow = hidden`, `html[data-drawer]`, возврат фокуса на открывший элемент.
Анимация: панель `translateX(-100% → 0)` 240 мс, подложка 220 мс, размонтирование через 220 мс; заголовок
`.drawer__title` 20 px, eyebrow «Навигация». `FolderTree` — содержимое `<nav aria-label="Папки">` без
`Card`/переключателя: «Все правила» (`onSelect(null)`, drop в корень, `aria-current`), `PREFERENCES.md`
(`onOpenMainFile`), `SchemaActions`, темы, «Проекты» (`isProjectsRoot`, пусто — «Проектов пока нет»),
`+`/переименование/удаление через `useFolderActions`, drop папок/правил с `canMoveFolder`; `.tree-row`
min-height 42, `.tree-row__label` 40. Выбор папки закрывает drawer и вызывает `onSelect`; `PREFERENCES.md`
закрывает drawer и открывает модалку `api.exportMd(path ?? undefined)` поверх. **Ограничение:** drawer
модальный, а строки превью на карточках не `draggable`, поэтому перетащить правило из UI в дерево или на
карточку нельзя; drop-обработчики `DRAG_PREFERENCE` в `FolderTree`/`FolderCard` сохранены, перенос правила
сейчас — через `PreferenceEditor` (`folder_path`).

**Состояния и данные.** `EmptyState` — `.empty-state` (padding 48/24, радиус `--radius-card` 18 px, заголовок 18 px, текст 13 px),
варианты `filtered` («Сбросить фильтры»), `folder`, `nothing`, `root`; при загрузке — `.folder-card--skeleton`
(6) / `RuleSkeletons` (6), ошибка — `.folders-error`; `folder-grid`/`rules-grid` — скелетоны; `pm:changed`
(`CHANGE_EVENT`) перезагружает список, фасеты, дерево, карточки и превью через `useAsync`. Новых
эндпоинтов/полей нет; фасеты — `GET /api/facets` (`exact` в core); `limit=200` и `limit=2` для превью;
счётчики like/dislike — по загруженным правилам, не по полному `total_count`.

### Шапка и рейл

`components/Header.tsx`: H1 (для главной «Обзор», для папок «Папки») `--text-h1` 30 px weight 500, на ≤899 —
28 px; поиск-пилюля 260×40 `--surface-2` с `Icon name="search"` и 13 px (Enter ведёт на `/folders?q=…`,
маршрут читает `q`/`view` — `hooks/useRoute.ts` (`parseRoute`/`routeUrl`), `pages/FoldersPage.tsx`); чип пользователя — аватар 36 px с первой
буквой имени, имя 13 px и email 11 px `--muted`. Email берётся из `localStorage` (`pm.account`), куда его
записывает `Login` после успешного входа; без него — «Личная память» / «профиль без входа» (сервер email в
`/api/auth/me` не отдаёт). Меню чипа (13 px): «Сайт студии», «Группа в Telegram», «Связаться со мной»
(ссылки из `/api/status`) и «Выйти». Круглая кнопка 40 px `.bell` с иконкой `chat` 18 px открывает
`HelpModal`; оранжевая точка `#FF812E` показывается, пока подсказки не скрыты и пользователь ещё не открывал
папки (`pm.visited.folders`) или не скопировал MCP-адрес (`pm.mcp.copied`).

`components/shell/Rail.tsx`: логотип — `Decor name="decor-1"` (30 px); кнопки-иконки 42×42 (38×38 на ≤899)
«Обзор» (`project`), «Папки» (`folder`), внизу — «Подключение MCP» (`plug`), «Главный файл PREFERENCES.md»
(`file`) и «Выйти» (`logout`, если вход обязателен). Активный пункт — белая плитка r12 с чёрной иконкой,
остальные `--muted`; `aria-label`, `title`, `aria-current="page"`. На ≤899 px рейл становится нижней
горизонтальной панелью.

### Иконки и missing.json

Иконка — CSS-маска `currentColor` из `assets/icons/<имя>.svg` через `Icon`; декор — маска из
`assets/decor/<имя>.svg` через `Decor`. Класс `.icon--plain` (`mask-size: 200%`) обрезает квадратную рамку
ассета; `.icon--flip` — поворот. Новые элементы v2 используют существующие имена: `folder`,
`folder-open`, `search`, `filter`, `plus`, `pencil`, `trash`, `close`, `chevron-right`, `chevron-down`,
`file`, `image`, `clock`, `copy`, `like`, `dislike`, `check`, `project`, `code`, `ai`, `fish`, `plane`, `food`,
`chat`, `plug`, `logout`, `upload`, `lock`. В `missing.json` — 17 записей, включая `home`, `bell`, `logo`,
`sparkle`, `arrow-up`, `arrow-up-right`, `chevron-left`, `activity`, `layers`; для них используются замены
(см. OpenSpec `dashboard-overview-redesign`). Запросить оригиналы в CMS-складе — открытый пункт.

Порядок для новой иконки (такой же, как раньше):

1. `assets_search` (стиль line, как у Termicons) → `assets_get` → файл в `apps/web/src/assets/icons/<имя>.svg`.
2. Запись в `apps/web/src/assets/manifest.json`: файл, путь склада, набор, подпись — как у соседних иконок.
3. Имя в тип `IconName` (`apps/web/src/lib/assets.ts`), в разметке — `<Icon name="<имя>" />`.
4. Ассета нет — пустой слот через `Icon` и запись в `apps/web/src/assets/missing.json` с испробованными
   запросами. Свои SVG и сторонние наборы (lucide, heroicons) запрещены.

Для декора (`assets/decor/`) — тот же порядок через `Decor` и `decorUrl`; сейчас используется `decor-1` в
рейле и на входе. Каталоги `icons3d/`, `illustrations/`, `backgrounds/` не подключены, их судьба — отдельное
решение.

### Движение

Анимации/переходы — 180–300 мс, только `transform`/`opacity`: `.enter` — `enter-up` 260 мс + stagger 40 мс
(`--i`; у `Card` индекс ограничен 8); hover/active кнопок, карточек, строк, чипов — 200–220 мс; `.card[data-
lift]` и `.folder-card:hover` — `translateY(-2px)` 220 мс; `modal-in` — opacity + translateY/scale 220 мс;
`menu-in` — 200 мс; `tip-in` — 180 мс; `bar-grow` — 280 мс; `folders-panel-in` — 240 мс; `pop-in` — 200 мс;
drawer — панель 240 мс, подложка 220 мс, размонтирование через 220 мс; `.veil-in` — 200 мс. Индикаторные
`.skeleton` (1.1 с, бесконечно) и `.mic[data-first]` (`mic-pulse` 1.2 с ×3) длиннее 300 мс и оставлены как
индикаторы; `mic-pulse` объявляется только при `prefers-reduced-motion: no-preference`. Hover-фон
`--card-hover`, active `--active`; фокус — `:focus-visible { outline: 2px solid var(--text); outline-offset:
2px }` (`base.css`), у кругов доната — утолщение обводки (`stroke-width: 19`); у поиска/полей — 1 px
`var(--text)`. Тяжёлых теней, `backdrop-filter`, неона и эмодзи нет.

При `prefers-reduced-motion: reduce` `base.css` обнуляет длительности анимаций/переходов (0.01 мс) и
отключает плавный скролл; drawer, модалки, карточки и меню появляются сразу.

### Адаптив

- **Full-bleed:** внешних полей и рамки окна нет на всех ширинах; `.app-window` — 100% × `100dvh`.
  `max-width: 899px` — оболочка в одну колонку + нижний рейл, `--header-h: 60px`, H1 28, `.app-main`
  14/14/18, `.folder-hero` 18, имя 24, кнопки рейла 38; `max-width: 767px` — `.folders-page` gap 14,
  `.folder-card` padding 16/счётчик 26, `.pref-card` padding 18; `max-width: 720px` — поиск-пилюля скрыта, у
  чипа пользователя скрыты имя, email и шеврон (остаётся аватар).
- `.folder-grid` auto-fill 360: 360 — 1 колонка, 768 — 1–2 (по доступной ширине), 1024 — 2, 1440 — 3.
  `.rules-grid` auto-fill 390: 360/768 — 1, 1024 — 2, 1440 — 3. Тулбар `.folders-controls`, `.filterbar__row`, `.filterbar__active`
  переносятся; поиск `flex: 1 1 280px` (min 220).
- Поповер фильтров — у кнопки внутри `.app-window` (ширина `min(420px, ширина приложения − 24)`, высота до 520 px/доступного места, скролл внутри);
  drawer: 400 px на ≥900, 100% ширины приложения на ≤899.
- Overview: <900 — одна колонка (chart → calendar → assist → donut → recent); ≥900 — 24 колонки; на
  1024×768 активен компактный режим (см. выше).
- Горизонтального скролла страницы нет на 360/768/1024/1440; длинные строки обрезаются/переносятся, легенды и
  списки скроллятся внутри своих блоков. При `hover: none` действия карточек/строк/правил видны;
  `@media (pointer: coarse)` с тач-целями ≥44 px есть только в `attachments.css`; в `folders.css` кнопки
  действий 32–36 px (44 px не гарантируются).

## Референсы в интерфейсе

Карточка правила (`components/PreferenceCard.tsx`) показывает полосу миниатюр между описанием и блоком «почему / так /
не так»: `components/attachments/AttachmentStrip.tsx` — до четырёх картинок и плитка «+N», у каждой
`loading="lazy"`, `decoding="async"`, явные `width`/`height` из метаданных и `alt` — подпись, а без неё «Референс N к
правилу «заголовок»». В нижней строке карточки (`.pref-card__foot`) — путь, счётчик вложений
(`.pref-card__attachments`), история (`.pref-card__history`) и дата (`formatDate(p.updated_at)`); клик по
миниатюре и по счётчику открывает Lightbox. У правила без картинок полосы и счётчика нет, вид карточки прежний.

`components/ui/Lightbox.tsx` — портал поверх страницы со своим слоем `--z-lightbox`, не `--z-modal`: картинка
`object-contain`, подпись, счётчик «2 / 5», `←`/`→`, `Esc`, кнопки с `aria-label`, фокус-ловушка и возврат фокуса на
элемент, который его открыл. Правило: **изнутри модалки Lightbox не открывается** — у `Modal` уже заняты `--z-modal`,
`html[data-modal]` и блокировка `body.overflow`, вложенные модалки конфликтуют; в `PreviewModal` превью остаются
локальными.

**Копирование правила.** Кнопка «Скопировать правило» — первая `btn-icon` в `.pref-card__actions` (далее
редактирование и удаление) — одним `ClipboardItem` отдаёт текст правила и первую картинку-референс: в ChatGPT,
Claude.ai и Telegram вставка приходит парой. Текст собирает `lib/formatRuleForClipboard.ts` (`ruleMarkdown`):
«Правило: …», строка «люблю · жёстко», описание абзацем, «Ограничения:», «Область:», «Теги:», «Проект:»,
«Папка:», затем отдельными блоками «Почему:», «Так:», «Не так:» из rationale правила и последний блок про
референсы. Описание — `details`, а если он пуст, то исходная фраза `raw_text` целиком, когда она отличается от
заголовка; теги идут с решёткой через запятую (`#astro, #feature-карточки`); один референс — строка «Референс:
подпись» («без подписи», если её нет), несколько — «Референсы: N — подпись; …» с заглушкой «референс K» вместо
пустой подписи. Пустые поля и пустые блоки не выводятся. Порядок вложений — как в карточке: копируется первый,
остальные остаются подписями. Исходы и фолбэки — `lib/clipboardRule.ts`: правило без картинок копируется только
текстом; если картинка не загрузилась или браузер не умеет `ClipboardItem`, приходит тост «Не удалось скопировать
картинку — скопирован текст» и работает текстовый фолбэк (тот же, что у `useClipboard`); отказ обоих путей —
ошибка. Картинка передаётся в `ClipboardItem` промисом (требование Safari), перекодирование в PNG —
`pngBlobFromImage` в `lib/imagePrep.ts`; пока она тянется, кнопка `disabled` и `aria-busy` (`hooks/useCopyRule.ts`).
В Lightbox кнопка «Скопировать это изображение» кладёт в буфер только текущую картинку PNG, без текста. Тесты —
`apps/web/src/lib/*.test.ts` и `apps/web/src/hooks/useRoute.test.ts` (5 файлов, 37 тестов), прогон:
`npm test -w @preference-memory/web`.

`components/preference/PreferenceEditor.tsx` — секция «Референсы» после «Пояснения»: сетка миниатюр, удаление и поле
подписи применяются сразу (`PATCH …/:attId`), кнопка «Добавить» (`accept` на PNG, JPEG, WebP, GIF), приём
перетаскиванием и вставка из буфера (`Ctrl+V`/`Cmd+V` слушателем на секции, `document` не перехватываем), состояние
загрузки и ошибки на плитке. При достижении `ATTACH_MAX_PER_RULE` кнопка недоступна и объясняет лимит.

`components/PreviewModal.tsx` — при создании правила файлы держатся локально (`File[]` + object URL, освобождение при
закрытии), загрузка идёт после сохранения на вернувшийся `preference.id`, до трёх параллельных. Сбой части загрузок
правило не откатывает: тост «Правило сохранено, N из M картинок не загружены», догрузка — в редакторе; если
сохранение вернуло только проект, картинки не грузятся. Пакетная загрузка шлёт одно событие `CHANGE_EVENT`
(`request(..., { silent: true })`), иначе список правил перезапрашивался бы после каждой картинки.

Подготовка файла — `apps/web/src/lib/imagePrep.ts` (`prepareImage`): PNG/JPEG/WebP с длинной стороной больше 1600 px
или размером больше лимита уменьшаются и перекодируются через `canvas` (заодно уходят EXIF и GPS), GIF отправляется
как есть, неподдерживаемый тип отсекается до отправки. Пакетная загрузка — `apps/web/src/lib/uploadAttachments.ts`
(до трёх параллельных, одно событие обновления в конце), подписи `alt`, адреса картинок для Lightbox и подсказки
лимитов — `apps/web/src/lib/attachments.ts`. Числа в интерфейсе — только подсказка: истина на сервере
(`ATTACH_MAX_PER_RULE`, `ATTACH_MAX_MB` в `.env`), серверная проверка остаётся обязательной. На узких экранах сетка
миниатюр переносится (`grid-template-columns: repeat(auto-fill, minmax(96px, 1fr))`), тач-цели не меньше 44×44, тап
открывает Lightbox.

**Иконка референсов.** В карточке и в счётчике — иконка `image`: файл `apps/web/src/assets/icons/image.svg`
(склад `termicons-line`, `Design/Line/Image Import ou-lc.svg` — плоской «Image» в наборе нет, взята соседняя того
же стиля), запись с ключом `image` в `apps/web/src/assets/manifest.json`, имя в типе `IconName`
(`apps/web/src/lib/assets.ts`). Порядок для новой иконки тот же, что выше.
