## Context

Изменение выполнено после `dashboard-overview-redesign` (статус «реализовано, на приёмке»): тёмный Overview был
перенесён почти 1:1, но пользователь отметил плотность, мелкую типографику, экран «Папки» как таблицу,
неудобные навигацию/фильтры и нехватку движения. Направление — **«Тёмный премиум, проще и красивее»**:
палитра Overview сохранена, от строгого 1:1 референса сознательно отошли ради воздуха, крупной типографики и
полировки; «Папки» переделаны на карточки папок + лёгкую навигацию + drawer с деревом. Фактическое состояние
сверено по рабочему дереву: `apps/web/src/pages/FoldersPage.tsx`, `components/FilterBar.tsx`,
`components/FolderTree.tsx`, `components/folders/*`, `components/PreferenceCard.tsx`,
`components/home/FoldersCard.tsx`, `styles/folders.css`, `home.css`, `shell.css`, `tokens.css`,
`tokens-fx.css`, `card.css`, `base.css`, `lib/folders.ts`, `hooks/useFolder*.ts`.

### Фактические точки опоры (после изменения)

- **Токены** — `apps/web/src/styles/tokens.css`: `--text-display: 40px`, `--text-h1: 30px`,
  `--text-h2: 26px`, `--text-h3: 16px`, `--text-lead: 16px`, `--text-body: 14px`, `--text-caption: 12px`,
  `--tracking-heading: -0.015em`, `--motion-duration: 240ms`, `--motion-duration-slow: 280ms`,
  `--motion-stagger: 40ms`; палитра Overview та же, `--shadow-*: none`.
  `tokens-fx.css`: `--radius-card: 18px`, `--rail-w: 60px`, `--header-h: 68px` (60 на ≤899),
  `--z-drawer: 45`, `--motion-duration-fast: 200ms`. После приёмки оболочка стала **full-bleed**:
  `.app-shell` без внешних полей/центрирования, `.app-window` — `inline-size: 100%`, `block-size: 100dvh`,
  без рамки и радиуса; вся геометрия окна (внешние поля, рамка, радиус) и её медиа-блоки удалены
  (в `tokens-fx.css` остался только `max-width: 899px` → `--header-h: 60px`).
  `.canvas` остаётся в DOM, но за непрозрачным окном не виден.
- **База и карточки** — `styles/base.css`: `:focus-visible` 2 px `var(--text)`, `.enter` 260 мс + stagger,
  `.veil-in` 200 мс, `.skeleton` 1.1 с, reduced-motion; `card.css`: `.card` padding 24/26,
  hover `translateY(-2px)` 220 мс.
- **Оболочка** — `styles/shell.css`: рейл 60 px (кнопки 42×42, логотип 30), шапка 68 (60 ≤899),
  H1 30 (`--text-h1`, 28 на ≤899), поиск 260×40 и 13 px, аватар 36, имя 13, email 11, меню 13, `.bell` 40,
  подвал 12, `.login-card` 390 px/padding 32/r22/заголовок 28, `.app-main` 20/28/28 (14/14/18 ≤899).
- **Overview** — `styles/home.css`: `.overview` gap 14 px; на ≥900 24 колонки, `auto`-ряды,
  `min-block-size: 100%`; метрики 38 px, подписи 11–13; компактный режим
  `@media (min-width: 900px) and (max-height: 820px)`: gap 12, padding карточек 16, метрики 34,
  `.donut__chart` `clamp(120px, 38%, 152px)`, скрыт `.assist__meta`, `recent__list` до 114 px.
  `components/home/FoldersCard.tsx` — `api.folders()`; `buildSegments` (топ-5 + «Другое»), SVG r48/stroke 15,
  интерактивные сегменты-круги (`role="button"`, Enter/Space), легенда-кнопки, пустое состояние с «Открыть
  папки», инсайт «Лидер — «…»: N из M правил». Футер «Все правила» в `components/home/RecentCard.tsx`
  (`chevron-right` + `.icon--plain`, без поворота) вызывает `onOpenAllRules` → `App.openAllRules` →
  `/folders?view=rules`; `.icon--diag` из `components.css` удалён.
- **Экран «Папки»** — `pages/FoldersPage.tsx`: пропсы `{ path, query, view, onSelect }`; состояние `filters`,
  `polarity`, `query`, `tab` (`'folders' | 'rules'`), `drawer`, `mainFile`; `useAsync(api.folders)`,
  ленивые `useAsync(api.facets(scope))` и `useAsync(api.list({ ...scope, q, limit: 200 }))` (только при
  `rulesActive` — папка, вкладка «Все правила», поиск или фильтры; иначе `null`); `sortFolders`,
  `folderTotals`, `findFolder`, `applyPolarity`; `useFolderPreviews`; `FolderCard`/`FolderHeaderCard`/
  `FolderDrawer`/`FilterBar`/`FolderTree`; `FolderCards`-компонента нет — сетка `.folder-grid` рендерится в
  `FoldersPage`. `hooks/useRoute.ts` экспортирует чистые `parseRoute(href)`/`routeUrl(route)` и `useRoute`;
  у маршрута папок есть `view?: 'rules'` (`?view=rules`), пустой `path=` → `null`, неизвестный `view`
  игнорируется; `App.tsx` передаёт `view` в `FoldersPage`.
  `components/FolderTree.tsx` — содержимое дерева без `Card`/переключателя: «Все правила»,
  `PREFERENCES.md`, `SchemaActions`, темы, «Проекты», drop папок/правил.
  `components/folders/FolderHeaderCard.tsx` — крошки, имя 26/24, `projectBadge`, `Badge` like/dislike по
  загруженным `items`, `node.total_count`, действия шапки.
  `components/FilterBar.tsx` — `RulesSearch`, сегмент полярности, «Только жёсткие», поповер
  `.filters__panel` (группы `domain`/`applies_to`/`constraint_metrics`/`tags`, до 10/12 значений), активные
  чипы, `count из total`.
  `components/folders/FolderDrawer.tsx` — модальный slide-over (портал в `.app-window`, слева 400 px/100%
  ≤899, focus-trap, `aria-modal`, `Esc`, подложка, `body.overflow`, `html[data-drawer]`, slide 240/veil 220,
  выход 220 мс); `components/folders/FolderCard.tsx` — карточка с 5 акцентами, `Icon folder`, превью 2
  правил, до 3 вложенных + `+N`, действия, drop папок/правил, `.enter` с `--i`.
  `components/folders/EmptyState.tsx` — `filtered`/`folder`/`nothing`/`root`.
  `hooks/useFolderActions.ts`, `hooks/useFolderPreviews.ts` (`Record<path, { items, error }>`),
  `hooks/useRoute.ts` (+ `useRoute.test.ts`), `lib/folders.ts` (+ `lib/folders.test.ts`), `App.tsx`/`HomePage.tsx`.
- **Карточка правила** — `components/PreferenceCard.tsx`: `pref-card` (padding 24/26/18, `statement` 16,
  детали 13, метаданные 12), `pref-card__head`/`pref-card__badges`/`pref-polarity`/`pref-level`/
  `pref-card__actions` (opacity 0.55 → 1 на hover/focus, при `hover: none` видимы), drag `DRAG_PREFERENCE`.
- **Общие контролы** — `components.css`: `.modal-panel` padding 24, r20, заголовок 18 (`Modal.tsx`),
  `modal-in` 220; eyebrow 12, btn 13/36, btn-sm 12/32, btn-icon 36, input 13, chip 12/32.
  `controls.css`: seg 12/30, seg__count 11, tip 12 (180 мс), tile 14, row-item 46.
- **Анимации** — `base.css` 260/40/200/1.1 с; `home.css` `bar-grow` 280; `folders.css` `folders-panel-in` 240,
  `pop-in` 200, drawer 240/220; `components.css` `modal-in` 220; `shell.css` `menu-in` 200; `controls.css`
  `tip-in` 180; `capture/mic.css` `mic-pulse` 1.2 с ×3. Hover/active — 200–220 мс.
- **Проверки** — `apps/web/vitest.config.ts` (node, `src/**/*.test.ts`), тесты `lib/activity.test.ts`,
  `lib/clipboardRule.test.ts`, `lib/folders.test.ts`, `lib/formatRuleForClipboard.test.ts`,
  `hooks/useRoute.test.ts` — 5 файлов, 37 тестов.

### Ограничения (унаследованы из CLAUDE.md и решений проекта)

- Бизнес-логика — в `packages/core`; `apps/api`/`apps/mcp` — тонкие слои. `packages/core`, `apps/api`,
  `apps/mcp`, `apps/backup`, `.env`, compose, контракты API в этом изменении не менялись.
- Оформление — только CMS-склад: `Icon`/`Decor`, сторонние наборы и свои SVG запрещены; нет ассета —
  пустой слот и запись в `assets/missing.json` с заменой.
- Цвета — через токены; в TSX сырых цветов нет. Единственное исключение вне токенов — две `rgba`-строки
  неиспользуемой диагональной сетки холста в `shell.css` (наследие v1; `.canvas` скрыт за окном).
- Данные — только существующие API; без выдуманных чисел; загрузка/пусто/ошибка явные.
- Новые npm-зависимости не добавлялись; новые файлы — без комментариев.

## Goals / Non-Goals

**Goals:** G1–G9 из `proposal.md` §2 — воздух и крупная типографика; глубина без тяжёлых эффектов; движение
200–300 мс; новый экран «Папки» с карточками/фильтрами/drawer; крупнее карточка «Папки» на Overview;
глобальная воздушность; сохранение функциональности; адаптив/доступность; ограничения проекта.

**Non-Goals:** NG1–NG7 из `proposal.md` §2 — палитра/темы, API/core/env, зависимости/иконки, новая
продуктовая функциональность, бизнес-логика, замена `prompt`/`confirm`. Пересъёмка `docs/screenshots/`
выполнена после приёмки, отдельным шагом (10 снимков v2 — см. D16).

## Decisions

### D1. Тёмная палитра сохраняется; глубина — без тяжёлых эффектов

Палитра `tokens.css` не менялась: поверхности `#080808`/`#111113`/`#18191b`, рамки `#242426`/`#2a2a2c`,
текст `#ffffff`/`#9a9a9b`/`#7d7d7e`, акценты `--blue`/`--green`/`--orange`/`--yellow`/`--lavender`/`--red`,
роли `--role-*`; `--shadow-*: none`, одна тёмная тема, переключателя нет. Тяжёлые тени, `backdrop-filter`
/blur, неон и эмодзи не используются: `grep` по `box-shadow|backdrop-filter|text-shadow` в `styles/` и
`components/` пуст. Глубина — тонкие рамки, поверхности `--surface`/`--surface-2`/`--card-hover`/`--active`,
акцентные подложки `--role-*-soft`/`--color-accent-soft`, `color-mix` из токенов, hover-подъём
`translateY(-2px)` без тени. В TSX нет `#hex`/`rgb()`/`hsl()`.

### D2. Типографическая шкала и фактические размеры

Фактические значения (проверено по CSS/TSX):

- H1: `--text-h1: 30px`; `.header__title` 30 px, на ≤899 — 28 px; `.login__title` 28 px.
- Заголовки виджетов/карточек: `.stat-chart__title`, `.donut__title`, `.assist__title`, `.recent__title`,
  `h2`/`h3` base — 16 px (`--text-h3`/`--text-lead: 16px`). Исключения по назначению: `.folder-card__name`
  17 px, `.folder-hero__name` 26 px (24 на ≤899), `.empty-state__title` 18 px, заголовок `.modal-panel`
  18 px, `.drawer__title` 20 px.
- Метрики: `.stat-chart__total`, `.mini-stat__value`, `.donut__sum` — 38 px; в компактном Overview
  (`min-width: 900px` и `max-height: 820px`) — 34 px. Токен `--text-display: 40px` объявлен, но метрики
  рендерятся через 38/34.
- Body 14 px (`--text-body`); подписи 11–12 px (`--text-caption: 12px`, `.seg__count` 11, `.chart__*` 11,
  `.donut__unit` 12, метаданные/футер 12); `.eyebrow` 12; `.chip` 12; `.btn` 13; `.input` 13
  (`.filterbar__input` 14); `.tip` 12.
- В `styles/` и `components/` не осталось `font-size` 8/9/10 px (grep пуст). В TSX сырых размеров ниже
  11 px нет. Шрифты — Inter 400/500/600 и JetBrains Mono; веса выше 600 не используются;
  `--tracking-heading: -0.015em`; счётчики/метрики — `tabular-nums`.

### D3. Отступы, воздух и оболочка; согласованные отступления от исходного брифа

- `.card` — padding 24 px, на ≥1200 — 26 px; радиус `--radius-card: 18px`; hover `translateY(-2px)`
  220 мс и рамка `--border-strong`. `.modal-panel` — padding 24 px, r20. `.login-card` — 390 px,
  padding 32, r22, gap 18.
- Карточки экрана «Папки»: `.folder-card` — 22 px (24 на ≥1200, 16 на ≤767); `.pref-card` — 24 px
  (26 на ≥1200, 18 на ≤767); `.folder-hero` — 22/24 px (18 на ≤899).
- Overview: `.overview` gap 14 px; на ≥900 — 24 колонки, `auto`-ряды и `min-block-size: 100%` (прежней
  фиксированной высоты `1.15fr / 1fr` нет). Компактный режим `(min-width: 900px) and (max-height: 820px)`:
  gap 12, padding карточек 16, метрики 34, `.donut__chart` 120–152 px, скрыт `.assist__meta`,
  `.assist__summary` в одну строку, `.recent__list` до 114 px. На 1024×768 он активен.
- Экран «Папки»: `.folders-page` gap 18 (14 на ≤767), `.folders-panel` gap 16, `.folder-grid`/`.rules-grid`
  gap 14; `.folder-grid` — min 360 (на 1440 full-bleed — 3 колонки), `.rules-grid` — min 390 (на 1440 — 3).
- Оболочка **full-bleed**: `.app-shell` без внешних полей и центрирования, `.app-window` — 100% × `100dvh`,
  без рамки и радиуса, фон `--bg`; `.canvas` в DOM, но скрыт за непрозрачным окном. `--rail-w: 60px`,
  `--header-h: 68px` (60 на ≤899), `--z-drawer: 45`. `rail__btn` 42×42 (38 на ≤899), логотип 30,
  `.search-pill` 260×40 (13 px), аватар 36, имя 13/email 11, меню 13, `.bell` 40 (иконка 18), подвал 12.
  `.app-main` — 20/28/28 (14/14/18 на ≤899); `.app-header` — 28 px по бокам (16 на ≤899).
- **Согласованные отступления и история.** Исходный бриф предполагал рейл 57 px, шапку 60 px (54), окно с
  рамкой/радиусом, карточки 24–28 px и внешние поля. В v2 приняты фактические значения: рейл 60, шапка 68
  (60 ≤899), карточки 22–26/18/16. После приёмки пользователь попросил «во всю ширину» — окно, рамка, радиус
  и внешние поля удалены полностью (full-bleed). Пилюля поиска/аватар/`.bell` увеличены (260×40, 36, 40).

### D4. Движение: 200–300 мс, только transform/opacity, reduced-motion

Фактические значения: `.enter` — `enter-up` 260 мс + stagger 40 мс (`--i`; у `Card` индекс ограничен 8,
у `FolderCard` — порядковый индекс корня); `card[data-lift]` — `translateY(-2px)` 220 мс; hover/active
кнопок/чипов/строк — 200 мс; `.veil-in` 200 мс; `modal-in` 220 мс; `menu-in` 200 мс; `tip-in` 180 мс;
`bar-grow` 280 мс; `folders-panel-in` 240 мс; `pop-in` 200 мс; drawer — transform 240 мс + подложка 220 мс
(выход с задержкой 220 мс). Анимируются только `transform`/`opacity`; 3D/параллакса/неона нет.
Индикаторные `.skeleton` (1.1 с, бесконечно) и `.mic[data-first]` (`mic-pulse` 1.2 с ×3, только при
`prefers-reduced-motion: no-preference`) сохранены. `prefers-reduced-motion: reduce` в `base.css` обнуляет
длительности/повторы (0.01 мс) — карточки, drawer, модалки и меню появляются сразу.

### D5. Корень «Папки» — сегмент «Папки» / «Все правила»; маршрут `?view=rules`

`hooks/useRoute.ts`: `FolderView = 'rules'`; `Route = { page: 'home' } | { page: 'folders'; path: string |
null; q?: string; view?: FolderView }`; чистые `parseRoute(href)` и `routeUrl(route)`. `parseRoute`: путь вне
`/folders` → home; `path` = `url.searchParams.get('path') || null` (пустой `path=` нормализуется в `null`);
`q` — непустой `searchParams.get('q')`; `view` — только `'rules'`, иначе `undefined`. `routeUrl`: home → `/`,
иначе `/folders` с параметрами `path`/`q`/`view` (пустые не пишутся). `useRoute` читает
`window.location.href`, слушает `popstate`, `navigate` делает `history.pushState` + `routeUrl` + `scrollTo(0)`.
`App.tsx` передаёт `view={route.view}` в `FoldersPage`; `pages/HomePage.tsx` принимает `openAllRules`, а
`components/home/RecentCard.tsx` в футере «Все правила» (`chevron-right` + `.icon--plain`, без поворота)
вызывает `onOpenAllRules` → `App.openAllRules` → `navigate({ page: 'folders', path: null, view: 'rules' })` →
`/folders?view=rules`. `.icon--diag` удалён из CSS.

`FoldersPage.tsx` принимает `view?: 'rules'`. Начальный `tab`: `view === 'rules' || initialQuery` → `'rules'`,
иначе `'folders'`. Выбор вкладки вызывает `syncViewParam`: «Все правила» — `history.replaceState` ставит
`view=rules`; «Папки» (`showFoldersTab`) — удаляет `view` и устаревший `q`, сбрасывает фильтры, поиск и
полярность. В корне активные поиск или фильтры (`hasActiveFilters`) переводят на «Все правила»; возврат на
корень из папки без `q`/фильтров — «Папки». `?q=` (из шапки) кладёт запрос в поле и открывает «Все
правила». **Поиск на странице — локальное состояние**: `setQuery` не меняет URL и `?q=`; синхронизация только
из `initialQuery` (из шапки) через `useEffect`. В корневой панели `.folders-controls`: `RulesSearch`
(локальный поиск, debounce 300 мс), «Дерево папок», `SchemaActions`, «Новая папка»; вкладка «Папки»
показывает `.folder-grid` с `FolderCard` (счётчики вкладок — из `folderTotals`), «Все правила» — `FilterBar`
(без второго поиска) и `.rules-grid`.

### D6. Карточки папок: данные, превью, действия, drag-drop

- **Данные.** Корни `tree` из `GET /api/folders`; `sortFolders`: непустые выше, по `total_count` убыванию,
  затем `localeCompare('ru')`. Показываются все корни (включая пустые). `folderTotals` считает папки,
  правила (сумма `total_count` корней) и проекты (дети корня «Проекты»). `total_count` включает вложенные
  (`packages/core/src/folders/tree.ts`); склонения — `plural`/`RULES` и `FOLDER_FORMS`/`PROJECT_FORMS`.
- **Превью.** `hooks/useFolderPreviews.ts` — один `Promise.all` по корням: `api.list({ folder: folderKey(node),
  limit: 2 })` → `GET /api/preferences?folder=…&limit=2` (фильтр по `folder_ancestors`, порядок
  `updated_at desc`); результат `Record<path, { items: Preference[]; error: boolean }>`: ошибка запроса
  отдельной папки даёт `{ items: [], error: true }`, и только эта карточка показывает «Не удалось загрузить
  правила», остальные работают. Скелетон — 2 строки, пусто — «Пока без правил». `previewLoading`
  вычисляется по отсутствию ключа в данных; `FolderCard` получает `preview`, `previewError`, `previewLoading`.
- **`FolderCard.tsx`.** `<article className="folder-card enter" style={{ '--i': index }}>`; `data-accent` —
  5 акцентов (`--blue`, `--green`, `--lavender`, `--orange`, `--yellow`); кнопка `.folder-card__open`
  (`aria-label="Открыть папку «…»"`) с плиткой `.folder-card__tile` (`Icon name="folder"`), именем
  `.folder-card__name` (17 px), путём `.folder-card__path` (родитель или «Верхний уровень»), бейджем
  `.project-badge` (`projectBadge`), счётчиком `.folder-card__count-value` (30 px, 26 на ≤767) и подписью
  `plural(total_count, RULES)`. Превью `.folder-card__preview`: строки `.folder-card__quote` с точкой
  полярности (зелёная/красная) и `statement` с обрезкой; загрузка/пусто/ошибка — `.folder-card__skeleton`/
  `.folder-card__empty`. Вложенные: `.folder-card__children` — первые 3 ребёнка (`sortFolders`) чипами
  `.folder-chip` (иконка `folder`, имя, `total_count`), остальные — `.folder-chip--more` `+N`. Подвал
  `.folder-card__foot`: подсказка «Открыть папку» и `.folder-card__actions` с кнопками «Новая подпапка»,
  «Переименовать», «Удалить» (`aria-label` с именем, `title`, `btn-icon`, «Удалить» — `btn-icon--danger`).
  Действия видны на hover/focus-within; при `hover: none` — всегда. Клик по карточке вне `button`/`a` и
  кнопка открытия вызывают `onOpen(path)`. Карточка `draggable` с `DRAG_FOLDER`; drop принимает
  `DRAG_FOLDER` и `DRAG_PREFERENCE` (`data-drop` — рамка `--blue` + пунктир, `data-dragging` — opacity 0.55/
  scale 0.985). Ошибки/успех — тосты.
- **Действия.** `hooks/useFolderActions.ts`: `act(fn, ok)` — тост; `create(parent)` — `prompt` →
  `api.createFolder(name, parent?.id ?? null)`; `rename(node)` — `prompt` → `api.updateFolder(id, { name })`;
  `remove(node)` — `confirm` (для непустой — с предупреждением и `force=true`) → `api.removeFolder`.
  Используются карточками, деревом и шапкой папки. `prompt`/`confirm` не заменялись.
- **Drop-обработчики в `FoldersPage.tsx`.** `dropFolder`: `findFolderById` + `canMoveFolder` (не на себя и
  не в потомка) → `api.updateFolder(folderId, { parent_id: target.id })` с тостом «Папка перенесена в
  «…»». `dropPreference`: `api.update(prefId, { folder_path: target.path })` с тостом «Правило перенесено в
  «…»». После мутаций `api` шлёт `pm:changed`, `useAsync` перезагружает дерево/список/фасеты/превью.
- **Сетка.** `.folder-grid`: `repeat(auto-fill, minmax(min(360px, 100%), 1fr))`, gap 14; на 360 — 1
  колонка, на 768 — 1–2 (по доступной ширине), на 1024 — 2, на 1440 — 3 (контент ~1324 px). Скелетоны `.folder-card--skeleton` (6 шт.).
  Пустое дерево — `EmptyState kind="root"`, ошибка — `.folders-error`, «Новая папка» — в корневой панели.

### D7. Экран папки: крошки, шапка, полярность, сетка правил

- **`FolderHeaderCard.tsx`.** `<header className="folder-hero" data-accent={path.length % 5}>`; крошки
  `nav aria-label="Путь к папке"` — кнопка «Все папки» (`onSelect(null)`), сегменты `pathCrumbs(path)` через
  `Icon chevron-right` (`.icon--plain`), текущая — `.crumbs__current` с `aria-current="page"`; плитка
  `.folder-hero__tile` (`folder-open`, 56 px); имя `.folder-hero__name` 26 px (24 на ≤899); бейдж проекта;
  `.folder-hero__meta`: `Badge role="like"` «люблю · N», `Badge role="dislike"` «не люблю · M» (по
  загруженным `items`, лимит 200) и `.folder-hero__total` — `node.total_count` + «правил в папке» (если
  узел не найден — сумма загруженных). Действия: «Дерево папок», `SchemaActions`, «Новая подпапка»,
  переименовать/удалить (`btn--icon-only`, `aria-label`, `btn--danger`). Полосы-диаграммы распределения нет —
  только badges/числа.
- **Полярность.** В `FilterBar` — `.seg` (`role="group" aria-label="Полярность"`) «Все/Люблю/Не люблю» со
  счётчиками `counts.like`/`counts.dislike`/сумма и `aria-pressed`; клиентская фильтрация
  `applyPolarity(items, polarity)` из `lib/folders.ts`; параметр `polarity` в API не отправляется.
  Счётчики — по загруженным `items` (уже с учётом `folder`/фильтров/`level`/`q`), при >200 правилах не полные.
- **Чип «Только жёсткие».** Переключаемый `.chip.filterbar__hard` (`aria-pressed`, `title`), ставит
  `level: 'hard'` в `api.list`; при снятии `level` очищается. Подпись в коде — «Только жёсткие» (не «Жёсткие»).
- **Сетка правил.** `.rules-grid`: `repeat(auto-fill, minmax(min(390px, 100%), 1fr))`, gap 14; на 1440
  full-bleed (контент ~1324 px) — 3 колонки; жёсткого ограничения нет. Карточки — `PreferenceCard` (copy/edit/delete, вложения/Lightbox, история,
  drag, `index={i}` и stagger до 8). Двухколоночной раскладки по полярности нет; `PolarityColumn`
  удалён, правила `.pref-columns`/`.pref-col*` удалены. `PreferenceEditor` по-прежнему меняет `folder_path`.
- **Состояния.** `EmptyState` — `filtered` («Сбросить фильтры»), `folder`, `nothing`, `root`; при загрузке
  `prefs.data === null` — `RuleSkeletons` (6), ошибка — `.folders-error` (`role="status"`); `filtered`
  учитывает поиск, фильтры и полярность. `pm:changed` перезагружает список, фасеты, дерево и превью.

### D8. Фильтры: поповер с реальными фасетами и активные чипы

- **`FilterBar.tsx`.** Экспортирует `RulesSearch` (поле `.filterbar__input` 44 px/14 px, `type="search"`,
  `aria-label`, кнопка очистки `.filterbar__clear`) и `FilterBar`: сегмент полярности, чип «Только жёсткие»,
  кнопка «Фильтры» (`.btn.btn-ghost.filters__toggle`, `aria-haspopup="dialog"`, `aria-expanded`,
  `aria-controls`, бейдж `.filters__badge` активных фасет-фильтров), счётчик `.filterbar__count`
  `count` + `из total`.
- **Поповер.** `.filters__panel` — `role="dialog" aria-label="Фильтры по фасетам"`,
  `tabIndex={-1}`; позиционируется `useLayoutEffect` по `getBoundingClientRect()` кнопки и `.app-window`
  (`position: fixed`; ширина `min(420, host.width - 24)`; высота ≤ 520 px и доступного места вокруг кнопки
  (CSS стартует с `min(70dvh, 520px)`); размещение под кнопкой или над ней; пересчёт по `resize`/`scroll`); `z-index: var(--z-drawer)`;
  `animation: pop-in 200ms`; фон `--surface-2`, r16, padding 14. При открытии фокус переводится в панель;
  закрытие — `Esc`, `pointerdown` вне `.filters`, кнопки «Закрыть фильтры»/«Готово». Возврат фокуса на
  кнопку-триггер не реализован.
- **Группы.** `GROUPS`: `domain` → «Домен», `applies_to` → «Кому», `metric` → фасет
  `constraint_metrics` → «Ограничения», `tags` → «Теги». Опции — `.chip` с `aria-pressed`, значением
  (`#` для тегов, `mono` для metric/applies_to) и `count`; показываются первые 10 значений (12 для тегов)
  из `facets[фасет]`; пусто — «Пока нет значений» (при `facets === null` — «Загружаю…»). Один активный
  фильтр на группу, повторный клик снимает. `api.facets(scope)` — `GET /api/facets` с `folder` и активными
  фильтрами (включая `level`), `q` не передаётся; core отдаёт `exact`-counts.
- **Активные чипы.** `facetChips(filters)` → `.chip.chip--active` с подписью группы, значением, иконкой
  `close`, `aria-label="Снять фильтр …"`; клик снимает; «Сбросить всё» (`onReset`) очищает фильтры, поиск
  и полярность. «Сбросить» в поповере — только фасет-фильтры (`clearFacetFilters`). «Только жёсткие» —
  отдельный переключаемый чип.

### D9. Drawer «Дерево папок» и `FolderTree`

- **`FolderDrawer.tsx`** — портал в `.app-window` (fallback `document.body`), `.drawer` — `position: absolute;
  inset: 0; z-index: var(--z-drawer)`, подложка `.drawer__veil` (`aria-label="Закрыть дерево папок"`,
  закрывает по клику), панель `.drawer__panel` слева `min(400px, 100vw)` (100% на ≤899), `role="dialog"`
  `aria-modal="true" aria-label="Дерево папок" tabIndex={-1}`. При открытии: фокус в панель, `Tab`/`Shift+Tab`
  зациклены (`trapFocus`), `Esc` закрывает, `body.overflow = hidden`, `document.documentElement.dataset.drawer
  = 'open'`; при закрытии — возврат фокуса на элемент, открывший drawer. Анимация: панель
  `translateX(-100% → 0)` 240 мс, подложка 220 мс; размонтирование через 220 мс после закрытия; reduced-motion
  обнуляет длительности. Заголовок `.drawer__title` 20 px, eyebrow «Навигация», кнопка закрытия
  `aria-label="Закрыть"`.
- **`FolderTree.tsx`** — содержимое `<nav aria-label="Папки" className="folders-tree">` без `Card`/переключателя:
  «Все правила» (`onSelect(null)`, `aria-current`, drop в корень), строка `PREFERENCES.md`
  (`onOpenMainFile`), `SchemaActions`, темы и группа «Проекты» (`isProjectsRoot`; пусто — «Проектов пока
  нет»), `+`/переименование/удаление через `useFolderActions`, drop `DRAG_FOLDER`/`DRAG_PREFERENCE`
  (`canMoveFolder`; для правила — `api.update(prefId, { folder_path: target.path })`). Подсказка
  «Перетащите правило на папку…». Выбор папки (`selectFromTree`) вызывает `onSelect` и закрывает drawer;
  `openMainFile` закрывает drawer и открывает модалку `api.exportMd(path ?? undefined)`.
- **`TreeNode.tsx`** — `.tree-row` min-height 42, `.tree-row__label` 40, `aria-current`, `aria-expanded` у
  раскрытия, `aria-label`/`title` у действий, hover/focus-actions и всегда при `hover: none`.
- **Ограничение.** Drawer модальный: подложка закрывает сетку, поэтому перетащить правило из сетки в
  дерево нельзя. Drop-обработчики правила в `FolderTree` и `FolderCard` сохранены, но строки превью на
  карточках не `draggable`. Перенос правила сейчас — через `PreferenceEditor` (`folder_path`).

### D10. Карточка «Папки» на Обзоре

`components/home/FoldersCard.tsx` — только `api.folders()` (без `api.stats` и других источников).
`buildSegments`: корни с `total_count > 0`, сортировка по убыванию, топ-5, «Другое» — сумма остальных;
сумма в центре; `onOpenFolder` открывает папку (`path.join('/')`), «Другое» и «Все папки» — все папки.
SVG-кольцо r48/stroke 15, `.donut__chart` `clamp(124px, 41%, 164px)`, `.donut__sum` 38 px (34 в компактном
Overview); `.donut__seg` — интерактивные круги (`role="button"`, `tabIndex=0`, клик и Enter/Space,
`aria-label` с именем и числом, `<title>`); легенда — кнопки `.donut__item` (min-height 32, точка 8, имя 13,
счётчик 12 `tabular-nums`), клик открывает папку. Пустое состояние `.donut__empty` («Правил пока нет»/
«Папок пока нет», кнопка «Открыть папки»), скелетон кольца/легенды, инсайт `.donut__insight`
«Лидер — «…»: N из M правил»; ошибка `api.folders` выводится в инсайт. Данные — только `/api/folders`,
без выдуманных чисел/процентов.

### D11. Остальные экраны, модалки, логин

- **Модалки** — `components/Modal.tsx`: заголовок 18 px (`text-[18px]`), `.modal-panel` padding 24, r20,
  `modal-in` 220 мс; портал, `--z-modal`, `Esc`, возврат фокуса и `body.overflow` сохранены; `Lightbox` —
  прежний, `--z-lightbox`.
- **Логин** — `.login-card` 390 px/padding 32/r22/gap 18, `.login__title` 28, поля `.input` 13, `.eyebrow` 12;
  бренд/декор `decor-1` прежние.
- **Шапка/рейл/подвал** — фактические значения из D3: H1 30/28, поиск 260×40/13, аватар 36, имя 13/email 11,
  меню 13, `.bell` 40, подвал 12; `.rail__btn` 42 (38 на ≤899), логотип 30.
- **`PreferenceCard`** — новые классы: `pref-card` (padding 24/26/18, gap 12, полоса `::before` 2 px),
  `pref-card__head`, `pref-card__badges`, `pref-polarity` (12 px), `pref-level` (12 px), `pref-card__actions`
  (opacity 0.55 → 1 на hover/focus, при `hover: none` — 1), `pref-card__statement` 16 px (3 строки),
  `pref-card__details` 13, `pref-card__raw` 12, `pref-card__tags`, `pref-card__foot` (12 px). Действия
  copy/edit/delete, вложения/Lightbox, история, drag (`DRAG_PREFERENCE`) сохранены.
- **Общие контролы** — `.eyebrow` 12; `.btn` 13/min 36/padding 0 14; `.btn-sm` 12/min 32; `.btn-icon` 36;
  `.input` 13/padding 10 12; `.chip` 12/min 32/padding 0 12; `.seg__item` 12/min 30/padding 0 12;
  `.seg__count` 11; `.tip` 12 (180 мс); `.row-item` min 46/padding 8 10; `.tile` padding 14; `.code-block` 12.
- **Overview** — 5 виджетов и данные прежние; обновлены только типографика/отступы/движение: заголовки 16,
  метрики 38 (34 компакт), подписи 11–13, gap 14; `.cal__cell` 12 (13 на ≤899), `.assist__summary` 13,
  `.recent__name` 13, `.chart__x/y/pill` 11; `StatsCard`/`ActivityCalendar`/`CaptureCard`/`RecentCard`
  сохраняют логику и состояния.

### D12. Адаптив 360/768/1024/1440

- Full-bleed на всех ширинах: внешних полей/рамки окна нет. Порог оболочки: ≤899 — одна колонка + нижний
  рейл, шапка 60, H1 28, `.app-main` 14/14/18; ≤767 — `.folders-page` gap 14, карточки 16/18, имя папки 24,
  счётчик 26; ≤720 — скрыты поиск-пилюля и текст/шеврон профиля.
- **Карточки папок**: `.folder-grid` auto-fill min 360: 1 колонка на 360, 1–2 на 768 (по доступной ширине),
  2 на 1024, 3 на 1440. **Правила**: `.rules-grid` auto-fill min 390: 1 колонка на 360/768, 2 на 1024,
  3 на 1440. Карточка папки
  на ≤767: padding 16, счётчик 26.
- **Тулбар и поповер**: `.folders-controls`/`.filterbar__row`/`.filterbar__active` переносятся; поиск
  `flex: 1 1 280px` (min 220); поповер позиционируется скриптом внутри `.app-window`, ширина `min(420, ширина приложения − 24)`,
  высота ≤520 px/доступного места, скролл внутри; на мобильном остаётся поповером у кнопки (не bottom-sheet).
- **Drawer**: на ≤899 — 100% ширины окна; на ≥900 — 400 px; портал в `.app-window`.
- **Overview**: <900 — одна колонка (chart → calendar → assist → donut → recent); ≥900 — 24 колонки,
  компактный режим при высоте ≤820.
- Горизонтального скролла нет на 360/768/1024/1440 (скриншоты); длинные строки обрезаются/переносятся,
  легенды/списки скроллятся внутри. При `hover: none` действия карточек/строк видны; `@media (pointer:
  coarse)` с тач-целями ≥44 px есть только в `attachments.css`; в `folders.css` кнопки действий 32/36 px
  (не гарантируют 44 px).

### D13. Доступность и клавиатура

- `:focus-visible { outline: 2px solid var(--text); outline-offset: 2px }` (`base.css`); `.donut__seg:
  focus-visible` — утолщение обводки (19); `.search-pill:focus-within` и `.input:focus-visible` — рамка
  1 px `var(--text)`.
- Сегменты «Папки/Все правила» и «Полярность» — `role="group"` + `aria-pressed`; кнопка «Фильтры» —
  `aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`; поповер — `role="dialog"` с фокусом в панели;
  drawer — `aria-modal`, focus-trap, `Esc`, возврат фокуса; дерево — `aria-current`, `aria-expanded`;
  иконочные кнопки — `aria-label`/`title`; декоративные иконки — `aria-hidden`; счётчики дублируются
  текстом; состояния не только цветом; `aria-live` у тостов; drag-drop не единственный путь (кнопки,
  `PreferenceEditor`). Возврат фокуса после закрытия поповера не реализован.
- Действия карточек и дерева доступны с клавиатуры (Tab/Enter); drag-drop — только мышью/указателем.

### D14. Иконки: только CMS-склад

Новые иконки не добавлялись. Используются существующие `IconName`: `folder`, `folder-open`, `search`,
`filter`, `plus`, `pencil`, `trash`, `close`, `chevron-right`, `chevron-down` (`.icon--plain` для
разделителей), `file`, `image`, `clock`, `copy`, `like`, `dislike`, `check`, `project`, `code`, `ai`, `fish`,
`plane`, `food`, `chat`, `plug`, `logout`, `upload`, `lock`. Плитка папки — `Icon name="folder"`; декор —
`Decor` (`decor-1`, `decor-2`) в рейле/логине. `assets/missing.json` содержит 17 записей, в т.ч. девять
иконок `home`, `bell`, `logo`, `sparkle`, `arrow-up`, `arrow-up-right`, `chevron-left`, `activity`, `layers`
с заменами. Собственных SVG и сторонних наборов нет.

### D15. Данные, API, `pm:changed` и ограничения выборки

| Что | Источник (существующий) | Правило |
|---|---|---|
| Дерево, карточки, вложенные | `GET /api/folders` → `tree` | все корни; `sortFolders` (непустые выше, `total_count`, имя); `total_count` включает вложенные; `folderTotals` для сводки |
| Превью 2 правил | `useFolderPreviews` → `api.list({ folder, limit: 2 })` | `Promise.all` по корням; порядок API `updated_at desc`; `{ items, error }` по папке: ошибка одной папки показывает «Не удалось загрузить правила» только в её карточке; скелетон |
| Правила | `api.list({ ...scope, q, limit: 200 })`; `scope = { ...filters, folder }` | только активные; запрос ленивый — при `rulesActive` (открыта папка, вкладка «Все правила», поиск или фильтры); лимит 200; `q` — локальный/`?q=` из шапки; `polarity` клиентская (`applyPolarity`); пагинации нет |
| Счётчики like/dislike | загруженные `items` (до 200, с учётом `folder`/фильтров/`level`/`q`) | не по полному `total_count`; при >200 правилах распределение неполное; общий счётчик шапки — `node.total_count` |
| Фасеты | `api.facets(scope)` → `GET /api/facets` | запрос ленивый — только при `rulesActive`; `exact` в core; `q` не передаётся; показ до 10 значений (12 тегов); реальные `count` |
| Маршрут | `hooks/useRoute.ts` (`parseRoute`/`routeUrl`), `App.tsx`, `FoldersPage.tsx` | `?path=`, `?q=`, `?view=rules` (только `rules`); пустой `path=` → `null`; tab синхронизирует `view` (`replaceState`), «Папки» чистит `view` и `q` |
| Действия | `api.createFolder`, `api.updateFolder`, `api.removeFolder`, `api.update`, `api.remove`, `api.exportMd` | `useFolderActions`; `prompt`/`confirm`, тосты; `canMoveFolder` для папок |
| Обновление | `CHANGE_EVENT` = `pm:changed` | `useAsync` перезагружает список, фасеты, дерево, карточки, превью |
| Главный файл | `GET /api/export.md` | модалка `Modal`; из дерева drawer закрывается и открывает модалку поверх |
| Схема | `SchemaActions`/`ExportModal`/`ImportModal` | корневая панель, шапка папки, дерево; сценарий не менялся |

Новых эндпоинтов/полей нет; `packages/core`, `apps/api`, `apps/mcp`, `apps/backup`, `.env`, compose,
`package.json`/`package-lock.json` не менялись.

### D16. Ограничения реализации, проверки и документация

- Изменения только в `apps/web/src` и документации; новые npm-зависимости не добавлялись; новые файлы
  (`FolderCard.tsx`, `FolderDrawer.tsx`, `useFolderActions.ts`, `useFolderPreviews.ts`, `folders.ts`,
  `useRoute.test.ts`) — без комментариев.
- Проверки: в `apps/web` — `npx tsc -p tsconfig.json --noEmit` exit 0, `npx vitest run` — 5 файлов/37 тестов
  exit 0 (перепроверено), `npx eslint src` exit 0; в корне — `npm run build -w @preference-memory/web` exit 0,
  `npm run lint` exit 0 (по отчёту лида).
- Скриншоты: приёмочные снимки в `/tmp/pm-v2-*.png` сняты и просмотрены, горизонтального скролла нет;
  после приёмки `docs/screenshots/` пересняты под v2 — 10 файлов: `01-login.png`, `02-overview.png`,
  `03-folders.png`, `04-folder-rules.png`, `05-folders-tree.png`, `06-all-rules.png`, `07-preview-modal.png`,
  `08-mcp-connect.png` (1440×900), `09-mobile-folders.png`, `10-mobile-overview.png` (390×844). Старые
  шесть файлов удалены; README, MAP, STRUCTURE и `docs/frontend.md` ссылаются на новые файлы.
- Документация: `docs/frontend.md` переписан под v2 (без «в работе»); `MAP.md`, `STRUCTURE.md`, `README.md`
  актуализированы; ссылки и пути проверены скриптом.

## Files

**Создано:**

| Файл | Роль |
|---|---|
| `apps/web/src/components/folders/FolderCard.tsx` | Карточка папки: иконка `folder`, имя/путь, `projectBadge`, счётчик, превью 2 правил, до 3 вложенных + `+N`, действия, drop папок/правил, `enter`-stagger |
| `apps/web/src/components/folders/FolderDrawer.tsx` | Модальный slide-over: портал в `.app-window`, подложка, focus-trap, `aria-modal`, `Esc`, возврат фокуса, анимация 240/220 |
| `apps/web/src/hooks/useFolderActions.ts` | `act`/`create`/`rename`/`remove` для карточек, дерева и шапки (`prompt`/`confirm`, `api.*`, тосты) |
| `apps/web/src/hooks/useFolderPreviews.ts` | Пакетная загрузка превью 2 правил (`api.list` limit 2, `Promise.all`, per-key `{ items, error }`) |
| `apps/web/src/hooks/useRoute.test.ts` | 5 тестов `parseRoute`/`routeUrl` (path/q/view, пустой `path=`, round-trip) |
| `apps/web/src/lib/folders.ts` | Чистые помощники: `folderKey`, `isProjectsRoot`, `isProjectFolder`, `projectBadge`, `sortFolders`, `folderTotals`, `findFolder`, `findFolderById`, `canMoveFolder`, `pathCrumbs`, `applyPolarity`, `facetChips`, `hasActiveFilters`, `clearFacetFilters`, формы склонений |
| `apps/web/src/lib/folders.test.ts` | 8 vitest-тестов чистых помощников |

**Изменено (основное):**

| Файл | Роль в изменении |
|---|---|
| `apps/web/src/pages/FoldersPage.tsx` | Корневой сегмент, `tab`/фильтры/полярность/поиск, корневая панель, сетка `FolderCard`, `FilterBar` + `.rules-grid`, `FolderDrawer`, `FolderTree`, модалка `PREFERENCES.md`, drop-обработчики |
| `apps/web/src/components/FilterBar.tsx` | `RulesSearch`, сегмент полярности, «Только жёсткие», поповер фасетов, активные чипы, счётчик `count из total` |
| `apps/web/src/components/FolderTree.tsx` | Содержимое дерева без `Card`/переключателя: «Все правила», `PREFERENCES.md`, `SchemaActions`, темы, «Проекты», действия и drop |
| `apps/web/src/components/folders/FolderHeaderCard.tsx` | Крошки, имя 26/24, like/dislike и `total_count`, действия шапки |
| `apps/web/src/components/folders/TreeNode.tsx` | Строки дерева 42/40, `aria-current`/`aria-expanded`, hover/focus-действия и `hover: none` |
| `apps/web/src/components/folders/EmptyState.tsx` | `filtered`/`folder`/`nothing`/`root`; сброс только у `filtered` |
| `apps/web/src/components/PreferenceCard.tsx` | Новые классы `pref-card__*`, `pref-polarity`, `pref-level`; типографика/отступы; действия и drag сохранены |
| `apps/web/src/components/home/FoldersCard.tsx` | Крупнее донат, интерактивные сегменты, легенда, пустое состояние, инсайт; только `/api/folders` |
| `apps/web/src/components/home/StatsCard.tsx`, `ActivityCalendar.tsx`, `CaptureCard.tsx`, `MainFileCard.tsx`, `plural.ts` | Типографика/отступы Overview; данные и логика прежние |
| `apps/web/src/components/home/RecentCard.tsx`, `apps/web/src/hooks/useRoute.ts`, `apps/web/src/App.tsx`, `apps/web/src/pages/HomePage.tsx` | Футер «Все правила» → `openAllRules` → `/folders?view=rules` (`.icon--diag` удалён); `parseRoute`/`routeUrl`, `view` в `FoldersPage`; `useRoute.test.ts` — 5 тестов |
| `apps/web/src/components/Header.tsx`, `components/shell/Rail.tsx`, `components/Footer.tsx`, `pages/Login.tsx`, `pages/HomePage.tsx` | Шапка/рейл/логин/компоновка в новой шкале; геометрия оболочки из `tokens-fx.css` |
| `apps/web/src/components/Modal.tsx`, `Toasts.tsx`, `components/ui/Card.tsx`, `Tip.tsx`, `Lightbox.tsx`, `components/Badges.tsx`, `Level.tsx`, `Field.tsx`, `ConstraintEditor.tsx` | Общая шкала; поведение сохранено |
| `apps/web/src/components/preference/PreferenceEditor.tsx`, `PreferenceHistory.tsx`, `Rationale.tsx`, `components/attachments/*`, `components/schema/*`, `components/hygiene/*`, `components/mcp/*`, `components/onboarding/HowToCard.tsx`, `components/preview/*`, `components/CaptureCard.tsx` | Типографика/отступы через общие стили; сценарии не менялись |
| `apps/web/src/styles/tokens.css`, `tokens-fx.css`, `base.css`, `card.css`, `components.css`, `controls.css`, `shell.css`, `home.css`, `folders.css`, `attachments.css`, `mcp.css`, `roles.css` | Новая шкала/отступы/движение/адаптив/drawer/поповер; палитра и роли без изменений |
| `apps/web/src/assets/missing.json` | Без изменений в этом изменении (17 записей, включая 9 отсутствующих иконок) |
| `docs/frontend.md`, `MAP.md`, `STRUCTURE.md`, `README.md` | Документация v2; ссылки и пути проверены |

**Удалён:** компонент `PolarityColumn` (двухколоночная раскладка заменена сегментом полярности и одной
сеткой).

**Не менялось:** `hooks/useAsync.ts`, `hooks/useDebounced.ts`,
`hooks/useRuleTimeline.ts`, `hooks/useCopyRule.ts`, `lib/api.ts`, `lib/types.ts`, `lib/assets.ts`,
`lib/prefs.ts`, `lib/events.ts`, `components/Icon.tsx`, `components/Decor.tsx`, `components/fx/PageBackdrop.tsx`,
`components/schema/SchemaActions.tsx` (используется как есть), `apps/web/index.html`, `apps/web/tailwind.config.ts`,
`apps/web/package.json`, `package.json`, `package-lock.json`. `packages/core`, `apps/api`, `apps/mcp`,
`apps/backup`, `.env`, `docker-compose.yml` — без изменений.

## Risks / Trade-offs

- **Лимит 200 правил.** `api.list({ ...scope, q, limit: 200 })` без пагинации. Счётчики like/dislike в шапке
  и сегменте полярности считаются по загруженным `items` (с учётом фильтров/`q`), а не по полному
  `total_count`; при >200 правилах распределение и клиентская фильтрация полярности неполные. Общий счётчик
  папки — `node.total_count` — полный; карточки — по дереву. Ограничение не маскируется.
- **Превью — выборка `limit=2`.** `useFolderPreviews` делает по одному запросу на корневую папку
  (`Promise.all`, порядок `updated_at desc`); при сбое отдельного запроса его папка получает
  `{ items: [], error: true }` и карточка показывает «Не удалось загрузить правила», остальные работают.
  При большом числе корней — N параллельных запросов и повтор по `pm:changed`.
- **Перенос правила перетаскиванием.** Drawer модальный (подложка + focus-trap), поэтому перетащить правило
  из сетки в дерево нельзя. Drop-обработчики `DRAG_PREFERENCE` в `FolderTree` и `FolderCard` сохранены, но
  строки превью на карточках не `draggable`; в корне «Папки» нет видимых правил, а во вкладке «Все правила»
  — карточек папок. Фактический перенос правила — через `PreferenceEditor` (`folder_path`). Нужно решение,
  если drag правила в UI обязателен.
- **Поиск на странице не пишет `?q=`, но вкладка пишет `view`.** `?q=` из шапки читается как `initialQuery`
  (и открывает «Все правила»); ввод в поиске на странице меняет только локальное состояние, URL не
  обновляется. Переключение вкладки синхронизирует `view` (`replaceState`): «Все правила» → `view=rules`,
  «Папки» удаляет `view` и устаревший `q`. Поиск с страницы после перезагрузки теряется; `?view=rules`
  сохраняется. Ленивые запросы: `api.list`/`api.facets` уходят только при `rulesActive`, в корне на «Папки»
  — только `api.folders` и превью.
- **Компактный Overview.** При `min-width: 900px` и `max-height: 820px` уменьшаются отступы/метрики
  (padding 16, метрики 34, донат 120–152) и скрывается `.assist__meta`, список последних ограничен 114 px.
  Это осознанный компромисс, чтобы не было плотной прокрутки на 1024×768; на 1440×900 режим не активен.
- **Сетка правил.** `auto-fill` с минимумом 390 px: в full-bleed на 1440 — 3 колонки; жёсткого ограничения
  нет — на более широком экране auto-fill добавит четвёртую.
- **Фасеты в поповере.** Показываются первые 10 значений (12 для тегов), как и раньше; остальные значения
  недоступны из UI, хотя `api.facets` отдаёт до 100. Счётчики реальные.
- **Возврат фокуса поповера.** При открытии фокус переводится в панель; при закрытии по `Esc`/клику
  возврат фокуса на кнопку «Фильтры» не реализован (фокус теряется на body).
- **Тач-цели.** `@media (pointer: coarse)` с 44 px есть только в `attachments.css`; в `folders.css` действия
  карточек/строк 32–36 px, при `hover: none` они видны, но 44 px не гарантированы.
- **Drawer и окно.** На ≥900 drawer 400 px слева перекрывает часть контента; на ≤899 — 100% окна.
  Модальность — сознательный выбор ради фокуса/доступности; цена — недоступность drag правила.
- **Старые ассеты.** `apps/web/src/assets/icons3d/`, `illustrations/`, `backgrounds/` не подключены
  в `lib/assets.ts`, но остаются в репозитории; решение — отдельно. Скриншоты `docs/screenshots/`
  обновлены до v2 (10 снимков).
- **Иконки.** В `missing.json` остаются 9 отсутствующих имён; новые экраны используют только существующие
  имена. Запрос оригиналов в CMS-склад — открытый пункт.

## Проверка

- Все пути в `Files` существуют (сверено по рабочему дереву); `PolarityColumn` удалён.
- Команды проверок и скриншотов — в `tasks.md` §6; результаты подтверждены: 5 файлов/37 тестов, все exit 0.
- Ссылки в `docs/frontend.md`, `MAP.md`, `STRUCTURE.md`, `README.md` и OpenSpec проверены скриптом.
