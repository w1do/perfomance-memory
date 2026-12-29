# OpenSpec: folders-premium-ux

Статус: **реализовано, на приёмке**. Код в рабочем дереве; открытые пункты — ниже.

Направление, выбранное пользователем после приёмки тёмного Overview: **«Тёмный премиум, проще и красивее»**.
Тёмная палитра Overview сохраняется; от строгого 1:1 референса сознательно отошли ради воздуха, крупной
типографики и полировки. Экран «Папки» переделан на «карточки папок + лёгкую навигацию»: корневой сегмент
«Папки»/«Все правила», сетка карточек папок с превью правил, шапка папки с крошками, поповер фильтров,
сетка правил и slide-over drawer с деревом.

## Open questions / остаток

1. **Отсутствующие иконки CMS.** Склад не содержит `home`, `bell`, `logo`, `sparkle`, `arrow-up`,
   `arrow-up-right`, `chevron-left`, `activity`, `layers`; все девять записаны в
   `apps/web/src/assets/missing.json` и заменены существующими ассетами (см. `docs/frontend.md`). Новые
   элементы экрана «Папки» используют только существующие имена (`folder`, `folder-open`, `plus`, `pencil`,
   `trash`, `close`, `search`, `filter`, `chevron-right`, `file` и др.). Нужно запросить оригиналы в CMS-склад.
2. **Старые ассеты.** Каталоги `assets/icons3d/`, `assets/illustrations/`, `assets/backgrounds/` и их записи
   в `assets/manifest.json` остаются в репозитории, но `lib/assets.ts` их не подключает; решить судьбу
   отдельным изменением.
3. **Перенос правила перетаскиванием.** `FolderDrawer` модальный (подложка, фокус-ловушка), поэтому
   перетащить правило из сетки в дерево при открытом drawer нельзя. Drop-обработчики в `FolderTree` и
   `FolderCard` сохранены (`DRAG_FOLDER`/`DRAG_PREFERENCE`), карточка папки принимает drop правила, но
   строки превью на карточках не `draggable`, а в корневом списке правил нет видимых карточек папок.
   Фактический перенос правила — через `PreferenceEditor` (`folder_path`). Если drag правила в UI нужен —
   отдельное решение (немодальный drawer или иной источник перетаскивания).

## 1. Problem statement

`dashboard-overview-redesign` перенёс референс «Тёмный Overview (ref 1)» почти 1:1. Пользователь посмотрел
результат и отметил: UI/UX слишком плотный и мелкий; экран «Папки» выглядит скучно и как таблица; папки не
нравятся; неудобные навигация и фильтры; мало жизни и анимаций. Исходное состояние до этого изменения:

- **Плотность и мелкий текст.** `styles/home.css`: `.overview` gap 7 px, 38 литеральных `font-size`, подписи
  8–10 px, сетка фиксированной высоты `1.15fr / 1fr` и компактный `max-height: 760px`-хак;
  `styles/card.css` — padding 16/18 и hover `translateY(-1px)`; `tokens.css` — `--text-h1: 23px`,
  `--text-display: 32px`, `--text-body: 13px`, `--text-caption: 10px`; в шапке H1 23, email 9 px.
- **Экран «Папки» — таблица и две колонки.** `FolderTree` — постоянная sticky-колонка 260–340 px на ≥1024,
  `PolarityColumn` делит правила на «Люблю»/«Не люблю» (`.pref-columns`), карточек папок нет; счётчики
  like/dislike считались по загруженным `items`; `FilterBar` — одна горизонтально прокручиваемая строка
  чипов с первыми 8/10 значениями фасетов и без активных чипов-снятий.
- **Модалки, логин, контролы** — padding 18–24, подписи 10–11 px, кнопки/поля/чипы 10–11 px.
- **Движение** — 150–240 мс, почти без stagger и drawer-переходов.

## 2. Goals and non-goals

**Цели (достигнуты, см. §3 и AC):**

- **G1. Воздух и крупная типографика:** H1 30 px (28 px на ≤899), заголовки карточек 15–16 px, метрики
  34–38 px, body 14 px, подписи ≥11 px (фактически 11–12 px); в стилях больше нет `font-size` 8–10 px.
- **G2. Премиальная глубина без тяжёлых эффектов:** без теней, blur, неона и эмодзи; тонкие рамки,
  поверхности, акцентные подложки, hover-подъём `translateY(-2px)`.
- **G3. Живое движение:** 200–300 мс на `transform`/`opacity`, stagger появления, slide-over drawer,
  `prefers-reduced-motion`.
- **G4. Экран «Папки»:** сегмент «Папки»/«Все правила», сетка карточек с превью 2 реальных правил, шапка
  папки с крошками и счётчиками, сегмент полярности, чип «Только жёсткие», поповер фильтров с реальными
  фасетами и активными чипами, сетка правил, drawer с деревом и всеми прежними действиями.
- **G5. Карточка «Папки» на Обзоре:** крупнее донат и легенда, счётчики, клик открывает папку; данные —
  только `/api/folders`.
- **G6. Глобальная воздушность:** Overview, «Папки», модалки, логин, общие контролы и карточка правила — в
  одной обновлённой шкале.
- **G7. Сохранение функциональности:** `PreferenceCard` (copy/edit/delete/вложения/история/Lightbox),
  `PREFERENCES.md`, экспорт/импорт схемы, поиск из шапки `?q=`, deep-link `?path=`, `pm:changed`,
  `EmptyState`, MCP/подсказки/гигиена, вход/выход.
- **G8. Адаптив и доступность:** 360/768/1024/1440 без горизонтального скролла; клавиатура,
  `focus-visible`, `aria`; `prefers-reduced-motion`.
- **G9. Ограничения проекта:** иконки только из CMS, цвета — токены, без новых npm-зависимостей, без
  изменений API/core/backup/compose/`.env`.

**Не цели:** новая палитра/светлая тема; новые API-эндпоинты, поля контрактов, коллекции Qdrant, env,
миграции; новые зависимости, сторонние иконки, свои SVG; пагинация списка правил, серверная агрегация,
новые виджеты; правка `CHANGELOG.md`/`CLAUDE.md`; замена `prompt`/`confirm`
на кастомные диалоги; изменение бизнес-логики `packages/core`.

## 3. Реализация (фактическое состояние)

- **Токены и типографика.** `styles/tokens.css`: `--text-display: 40px` (токен; метрики в виджетах —
  38 px, в компактном режиме 34 px), `--text-h1: 30px`, `--text-h2: 26px`, `--text-h3: 16px`,
  `--text-lead: 16px`, `--text-body: 14px`, `--text-caption: 12px`, `--tracking-heading: -0.015em`,
  `--motion-duration: 240ms`, `--motion-duration-slow: 280ms`, `--motion-stagger: 40ms`; палитра Overview,
  `--shadow-*: none`, Inter/JetBrains Mono и веса 400/500/600 сохранены. H1 в шапке — 30 px (28 px на
  ≤899). В `styles/*.css` не осталось `font-size` 8–10 px; в TSX нет сырых цветов.
- **Оболочка (full-bleed; после приёмки пользователь попросил «во всю ширину»).** `styles/tokens-fx.css`:
  `--radius-card: 18px`, `--rail-w: 60px`, `--header-h: 68px` (60 px на ≤899), `--z-drawer: 45`,
  `--motion-duration-fast: 200ms`; вся геометрия окна (внешние поля, рамка, радиус) и её медиа-блоки удалены
  (в `tokens-fx.css` остался только `max-width: 899px` → `--header-h: 60px`).
  `styles/shell.css`: `.app-shell` без внешних полей и центрирования, `.app-window` — `inline-size: 100%`,
  `block-size: 100dvh`, без рамки и радиуса, фон `--bg`; `.canvas` в DOM, но за непрозрачным окном не виден.
  `.app-main` padding 20/28/28 (14/14/18 на ≤899), рейл-кнопки 42×42 (38 на ≤899), логотип 30, поиск
  260×40/13 px, аватар 36, имя 13, email 11, `.bell` 40, меню 13, `.login-card` 390 px/32 px, заголовок
  логина 28, подвал 12. Прежние значения брифа (57/60/30/9, карточки 24–28) и промежуточный вариант с окном и
  внешними полями после приёмки заменены фактическим full-bleed состоянием.
- **Overview.** `styles/home.css`: `.overview` gap 14 px, на ≥900 — 24 колонки и `auto`-ряды с
  `min-block-size: 100%` (без фиксированных `1.15fr/1fr`); метрики 38 px, подписи 11–13 px, заголовки 16 px.
  Компактный режим `@media (min-width: 900px) and (max-height: 820px)`: gap 12, padding карточек 16,
  метрики 34, донат 120–152 px, скрывается `.assist__meta`, список последних — до 114 px. Пять виджетов и
  их данные/логика прежние; футер «Все правила» в `RecentCard` (`chevron-right` + `.icon--plain`, без
  поворота) вызывает `onOpenAllRules` → `App.openAllRules` → `/folders?view=rules` (`.icon--diag` из CSS
  удалён).
- **Карточка «Папки» (`FoldersCard`).** Только `api.folders()`: `buildSegments` (корни с `total_count > 0`,
  топ-5 + «Другое»), SVG-кольцо r48/stroke 15 (`clamp(124px, 41%, 164px)`), сумма 38 px, сегменты-круги
  доступны с клавиатуры (`role="button"`, `tabIndex=0`, Enter/Space) и кликом; легенда-кнопки (13 px,
  счётчик 12 px) открывают папку («Другое» — все папки); пустое состояние с кнопкой «Открыть папки»,
  инсайт «Лидер — «…»: N из M правил», скелетон, «Все папки». Данные — только `/api/folders`.
- **Корень «Папки».** `pages/FoldersPage.tsx`: `.folders-page`, шапка-сводка `folderTotals` (папки, правила,
  проекты), сегмент `.seg` (`role="group" aria-label="Вид"`) «Папки» (по умолчанию) / «Все правила» со
  счётчиками, `aria-pressed`. `hooks/useRoute.ts` экспортирует чистые `parseRoute(href)`/`routeUrl(route)`;
  у маршрута папок есть `path` (`?path=`, пустой `path=` → `null`), `q` (`?q=`) и `view?: 'rules'`
  (`?view=rules`; неизвестный `view` игнорируется). `App.tsx` передаёт `view` в `FoldersPage`; `view ===
  'rules'` или непустой `initialQuery` стартуют вкладку «Все правила». Выбор вкладки синхронизирует URL
  через `history.replaceState`: «Все правила» → `view=rules`, «Папки» → удаляются `view` и устаревший `q`,
  сбрасываются фильтры, поиск и полярность. `?q=` (в т.ч. из шапки) кладёт запрос в поле и открывает «Все
  правила»; активные поиск/фильтры в корне тоже открывают «Все правила». Корневая панель: `RulesSearch`,
  «Дерево папок», `SchemaActions`, «Новая папка». Поиск на странице — локальное состояние (debounce
  300 мс) и `?q=` не переписывает; при вводе на странице URL не меняется, а переключение вкладки синхронизирует
  `view` (`replaceState`). Запросы `api.list(... limit=200)`
  и `api.facets` ленивые (`rulesActive`: открыта папка, вкладка «Все правила», поиск или фильтры); в корне на
  «Папки» грузятся только дерево и превью карточек, счётчики вкладок — из дерева (`folderTotals`).
- **Карточки папок.** `components/folders/FolderCard.tsx`: `.folder-card.enter` с `--i` (stagger),
  5 акцентов, кнопка открытия с `Icon name="folder"`, именем (17 px), путём, бейджем проекта (`projectBadge`),
  счётчиком `total_count` (30 px, 26 на ≤767) и `plural`; превью 2 правил через `useFolderPreviews`
  (`api.list({ folder, limit: 2 })`, `Promise.all`, порядок API `updated_at desc`; скелетон/«Пока без
  правил»/ошибка по папке — `{ items, error }`, ошибка одной папки не ломает остальные); до 3 вложенных
  чипов + `+N`; действия «+»/переименовать/удалить (hover/focus-within и
  всегда при `hover: none`); drag `DRAG_FOLDER`, drop папок и правил; `canMoveFolder`; сетка `.folder-grid`
  `auto-fill minmax(min(360px, 100%), 1fr)`, gap 14 (на 1440 — 3 колонки). `hooks/useFolderActions.ts` — общие `act/create/rename/
  remove` (`prompt`/`confirm`, тосты) для карточек и дерева. `lib/folders.ts` — чистые помощники
  (`sortFolders`, `folderTotals`, `findFolder`, `findFolderById`, `canMoveFolder`, `pathCrumbs`,
  `applyPolarity`, `facetChips`, `hasActiveFilters`, `clearFacetFilters`, `projectBadge` и др.);
  `lib/folders.test.ts` — 8 тестов, `apps/web/src/hooks/useRoute.test.ts` — 5 тестов (всего web-тестов 37 в 5 файлах).
- **Шапка папки.** `components/folders/FolderHeaderCard.tsx`: крошки «Все папки → … → текущая»
  (`aria-label="Путь к папке"`, `aria-current="page"`, `chevron-right`), плитка `folder-open`, имя 26 px
  (24 на ≤899), бейдж проекта, `Badge` «люблю · N»/«не люблю · M» по загруженным правилам (`api.list ...
  limit=200`), общий счётчик — `node.total_count` (или сумма загруженных); действия: «Дерево папок»,
  `SchemaActions`, «Новая подпапка», переименовать, удалить. Распределение — только badges/числа, без
  полосы-диаграммы.
- **Фильтры и полярность.** `components/FilterBar.tsx`: `RulesSearch` (44 px, 14 px, очистка, debounce
  300 мс), сегмент полярности «Все/Люблю/Не люблю» со счётчиками и `aria-pressed` (клиентская фильтрация
  `applyPolarity`, в API `polarity` не уходит), чип «Только жёсткие» (`level: 'hard'`), кнопка «Фильтры»
  (`aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`, бейдж активных). Поповер `.filters__panel`
  (`role="dialog"`, `aria-label="Фильтры по фасетам"`): позиционируется скриптом относительно `.app-window`
  (`position: fixed`, ширина `min(420px, ширина приложения − 24)`, высота до 520 px и доступного места (CSS стартует с `min(70dvh, 520px)`), переворот вверх при нехватке места, фокус в
  панель, `Esc`/клик снаружи/кнопки «Закрыть»/«Готово»); группы `domain`, `applies_to`,
  `constraint_metrics` (ключ `metric`), `tags` с реальными `count` из `api.facets(scope)`; показываются
  первые 10 значений группы (12 для тегов); активные чипы-снятия (`aria-label="Снять фильтр …"`),
  «Сбросить всё»; счётчик `count из total`; `q` в `/api/facets` не уходит.
- **Правила.** Одна сетка `.rules-grid` (`auto-fill minmax(min(390px, 100%), 1fr)`, gap 14; на 1440
  full-bleed — 3 колонки, жёсткого ограничения нет).
  `PreferenceCard` сохранена (copy/edit/delete, вложения/Lightbox, история, drag, `pm:changed`); её
  оформление обновлено (padding 24/26/18, `statement` 16, детали 13, метаданные 12, действия видны на
  hover/focus и при `hover: none`). `EmptyState` — `filtered`/`folder`/`nothing`/`root`; при загрузке —
  скелетоны карточек/правил; ошибка — `.folders-error`. `pm:changed` перезагружает список, фасеты, дерево
  и карточки (`useAsync`).
- **Drawer и дерево.** `components/folders/FolderDrawer.tsx` — модальный slide-over: портал в
  `.app-window` (fallback `document.body`), `.drawer` absolute внутри окна, `--z-drawer: 45`, подложка
  `.drawer__veil`, панель слева 400 px (100% на ≤899), `role="dialog" aria-modal="true"
  aria-label="Дерево папок"`, `trapFocus`, `Esc`, кнопка закрытия, блокировка `body.overflow`,
  `html[data-drawer]`, возврат фокуса, `slide-in` 240 мс + veil 220 мс, выход с задержкой 220 мс.
  `components/FolderTree.tsx` — содержимое без `Card`/переключателя: «Все правила» (drop в корень),
  `PREFERENCES.md`, `SchemaActions`, темы, «Проекты», `+`/переименование/удаление через
  `useFolderActions`, drop папок/правил с `canMoveFolder`; выбор папки закрывает drawer; `PREFERENCES.md`
  закрывает drawer и открывает существующую модалку `api.exportMd(path)` поверх. `TreeNode` сохраняет
  `aria-current`, `aria-expanded`, hover/focus-действия, тач-доступность через `hover: none`.
- **Документация и скриншоты.** `docs/frontend.md` актуализирован под v2; `MAP.md`, `STRUCTURE.md`
  содержат новые файлы, `PolarityColumn` удалён из описаний; `README.md` обновлён (демо-примечание).
  `docs/screenshots/` пересняты после приёмки под full-bleed: 10 снимков v2 — `01-login.png`, `02-overview.png`,
  `03-folders.png`, `04-folder-rules.png`, `05-folders-tree.png`, `06-all-rules.png`, `07-preview-modal.png`,
  `08-mcp-connect.png` (1440×900), `09-mobile-folders.png`, `10-mobile-overview.png` (390×844); шесть
  старых снимков удалены. README, MAP, STRUCTURE и `docs/frontend.md` ссылаются на новые файлы.

## 4. Relevant files and symbols

| Файл | Символы/роль |
|---|---|
| `apps/web/src/styles/tokens.css`, `tokens-fx.css` | шкала типографики/движения; геометрия рейла/шапки и `--z-drawer`; full-bleed (токены окна/полей удалены) |
| `apps/web/src/styles/base.css`, `card.css`, `components.css`, `controls.css`, `shell.css`, `home.css`, `folders.css`, `attachments.css`, `mcp.css` | база/фокус/анимации; карточки; кнопки/поля/чипы/сегменты/тултипы; оболочка/шапка/логин; Overview; экран «Папки» (карточки, шапка, тулбар, поповер, сетка правил, drawer, дерево, empty-state); референсы; MCP |
| `apps/web/src/pages/FoldersPage.tsx` | корневой сегмент, `tab`, `filters`, `polarity`, `query`, `view`, `drawer`, `mainFile`, `folderTotals`, `sortFolders`, `useFolderPreviews`, `useFolderActions`, `dropFolder`, `dropPreference`, `rulesContent`, `foldersContent`, `syncViewParam`, ленивые `api.list`/`api.facets` (`rulesActive`) |
| `apps/web/src/hooks/useRoute.ts`, `apps/web/src/hooks/useRoute.test.ts` | `parseRoute`/`routeUrl`, `useRoute`, `view?: 'rules'`, нормализация пустого `path`; тест на 5 проверок |
| `apps/web/src/App.tsx`, `pages/HomePage.tsx`, `components/home/RecentCard.tsx` | `view` в `FoldersPage`; `openAllRules` → `/folders?view=rules`; футер «Все правила» без `.icon--diag` |
| `apps/web/src/components/FilterBar.tsx` | `RulesSearch`, `FilterBar`, `GROUPS`, `facetChips`, `applyPolarity` (через props), поповер `.filters__panel`, активные чипы |
| `apps/web/src/components/folders/FolderCard.tsx` | карточка папки, превью, вложенные чипы, действия, drop |
| `apps/web/src/components/folders/FolderHeaderCard.tsx` | `pathCrumbs`, `projectBadge`, badges счётчиков, действия шапки |
| `apps/web/src/components/FolderTree.tsx`, `components/folders/TreeNode.tsx` | дерево в drawer: «Все правила», `PREFERENCES.md`, `SchemaActions`, темы, «Проекты», действия и drop; строки дерева |
| `apps/web/src/components/folders/FolderDrawer.tsx` | портал/фокус-ловушка/Esc/подложка/анимация drawer |
| `apps/web/src/components/folders/EmptyState.tsx` | варианты `filtered`/`folder`/`nothing`/`root` |
| `apps/web/src/components/PreferenceCard.tsx` | карточка правила (copy/edit/delete, вложения, история, drag, `DRAG_PREFERENCE`) |
| `apps/web/src/hooks/useFolderActions.ts`, `useFolderPreviews.ts` | общие действия папок (`act/create/rename/remove`), пакетная загрузка превью (`api.list` limit 2; `Record<path, { items, error }>`) |
| `apps/web/src/lib/folders.ts`, `lib/folders.test.ts` | чистые помощники папок и их тесты |
| `apps/web/src/components/home/FoldersCard.tsx`, `styles/home.css` | донат/легенда/инсайт/пустое состояние; Overview и компактный режим |
| `apps/web/src/components/home/StatsCard.tsx`, `ActivityCalendar.tsx`, `CaptureCard.tsx`, `RecentCard.tsx`, `MainFileCard.tsx`, `plural.ts` | виджеты Overview; данные и логика прежние, обновлена типографика/отступы |
| `apps/web/src/components/Header.tsx`, `components/shell/Rail.tsx`, `components/Footer.tsx`, `components/Modal.tsx`, `components/Toasts.tsx`, `components/ui/*`, `components/preference/*`, `components/attachments/*`, `components/schema/*`, `components/hygiene/*`, `components/mcp/*`, `components/onboarding/HowToCard.tsx`, `components/preview/*` | шапка/рейл/подвал, модалки и общие компоненты в новой шкале; поведение сохранено |
| `apps/web/src/pages/Login.tsx`, `pages/HomePage.tsx` | логин и Overview в новой шкале |
| `apps/web/src/styles/roles.css`, `apps/web/src/assets/missing.json` | роли без изменений; список отсутствующих иконок |
| `docs/frontend.md`, `MAP.md`, `STRUCTURE.md`, `README.md`, `docs/screenshots/*.png` | документация v2 и 10 актуальных скриншотов |

## 5. Визуальный контракт (фактический)

| Элемент | Значение |
|---|---|
| Тёмная палитра | без изменений: `--bg #080808`, `--surface #111113`, `--surface-2 #18191b`, `--border #242426`, `--text #ffffff`, `--muted #7d7d7e`, `--muted-2 #9a9a9b`, акценты `#68a0f8/#48c880/#ff812e/#f0c020/#ffd128/#b898f8/#ff4040`; `--shadow-*: none`; светлой темы нет |
| Типографика | Inter 400/500/600 + JetBrains Mono; H1 30 px (28 на ≤899); заголовки виджетов/карточек 16 px (`.folder-card__name` 17, `.empty-state__title`/модалка 18, `.drawer__title` 20, имя папки 26/24 на ≤899); метрики 38 px (34 в компактном Overview); body 14 px; подписи 11–12 px; tracking −0.015em; в CSS нет 8–10 px |
| Оболочка | full-bleed: `.app-shell` без полей/центрирования, `.app-window` 100% × `100dvh`, без рамки и радиуса; `--radius-card: 18px`; `--rail-w: 60px` (кнопки 42×42, логотип 30); `--header-h: 68px` (60 на ≤899); `.app-main` 20/28/28 (14/14/18 на ≤899); `.canvas` в DOM, но скрыт |
| Шапка | H1 30/28; поиск 260×40, 13 px; аватар 36, имя 13, email 11; меню 13 (min-width 220); `.bell` 40, иконка 18; подвал 12 |
| Карточки | `.card` padding 24 (26 на ≥1200), hover `translateY(-2px)` 220 мс; `.modal-panel` padding 24, r20, заголовок 18, `modal-in` 220 мс; `.login-card` 390 px, padding 32, r22, заголовок 28; `.folder-card` padding 22 (24 ≥1200, 16 ≤767); `.pref-card` padding 24 (26 ≥1200, 18 ≤767); `.folder-hero` padding 22/24 (18 на ≤899) |
| Overview | `.overview` gap 14 px, на ≥900 24 колонки, `auto`-ряды + `min-block-size: 100%`; метрики/суммы 38 px; подписи 11–13 px; компактный режим `(min-width: 900px) and (max-height: 820px)`: gap 12, padding карточек 16, метрики 34, донат 120–152 px, скрыт `.assist__meta`, `recent__list` до 114 px |
| Донат «Папки» | SVG r48, stroke 15, `.donut__chart` `clamp(124px, 41%, 164px)`; сумма 38 px (34 в компактном); сегменты — интерактивные круги (`role="button"`, Enter/Space); легенда — кнопки (min-height 32, точка 8, имя 13, счётчик 12); пустое состояние + «Открыть папки»; инсайт «Лидер — «…»: N из M правил» |
| Экран «Папки» | `.folders-page` gap 18 (14 ≤767); `.folder-grid` `auto-fill minmax(min(360px, 100%), 1fr)`, gap 14 (на 1440 — 3 колонки); `.rules-grid` `auto-fill minmax(min(390px, 100%), 1fr)`, gap 14 (на 1440 — 3 колонки, ограничения нет); `FolderCard` — 5 акцентов, имя 17, счётчик 30 (26 ≤767), превью 13, до 3 вложенных чипов; `.folder-hero` имя 26 (24 ≤899), плитка 56; `EmptyState` — 4 вида, padding 48/24, заголовок 18 |
| Фильтры | `RulesSearch` 44 px/14 px; поповер `.filters__panel` (fixed, ширина `min(420px, ширина приложения − 24)`, высота до 520 px/доступного места (CSS стартует с `min(70dvh, 520px)`), r16, padding 14, `pop-in` 200 мс, `z-drawer`), группы `domain`/`applies_to`/`constraint_metrics`/`tags`, до 10 значений (12 тегов), активные чипы, «Сбросить всё» |
| Drawer | портал в `.app-window`; `.drawer` absolute inset 0, `--z-drawer: 45`; панель слева 400 px (100% ≤899); slide 240 мс, veil 220 мс, выход 220 мс; `aria-modal`, focus-trap, Esc, подложка, `body.overflow`, `html[data-drawer]`; заголовок 20 px; `TreeNode` min-height 42, label 40 |
| Движение | `enter-up` 260 мс + stagger 40 мс; hover/active 200–220 мс; `card[data-lift]` −2 px/220 мс; `modal-in` 220; `menu-in` 200; `tip-in` 180; `bar-grow` 280; `folders-panel-in` 240; `pop-in` 200; `.skeleton` 1.1 с; `mic-pulse` 1.2 с ×3; `prefers-reduced-motion` → 0.01 мс |
| Фокус | `:focus-visible { outline: 2px solid var(--text); outline-offset: 2px }` |
| Запреты | нет `box-shadow`/`backdrop-filter`/`text-shadow` в стилях и компонентах; в TSX нет `#hex`/`rgb`/`hsl`; единственные сырые цвета вне токенов — две `rgba`-строки неиспользуемой сетки холста в `shell.css` (наследие v1) |

## 6. Данные

| Что | Источник | Правило |
|---|---|---|
| Дерево, карточки, вложенные | `GET /api/folders` → `tree` | все корни, `sortFolders` (непустые выше, `total_count`, имя); `total_count` включает вложенные; `folderTotals` для сводки |
| Превью 2 правил | `useFolderPreviews` → `api.list({ folder, limit: 2 })` | `Promise.all` по корням; порядок API `updated_at desc`; результат `{ items, error }` по папке, ошибка одной папки не ломает остальные; скелетон |
| Правила | `api.list({ ...scope, q, limit: 200 })`; `scope = { ...filters, folder }` | только активные; запрос ленивый — при `rulesActive` (папка, вкладка «Все правила», поиск, фильтры); лимит 200; `q` — локальный поиск/`?q=` из шапки; `polarity` — клиентская `applyPolarity`; `limit` не менялся |
| Счётчики | загруженные `items` (`like`/`dislike`); `node.total_count` папки | like/dislike — по выборке (до 200) и с учётом фильтров/`q`; при >200 не полные; `total_count` — из дерева |
| Фасеты | `api.facets(scope)` → `GET /api/facets` | запрос ленивый — только при `rulesActive`; `exact` в core; `q` не передаётся; реальные `count`; показ до 10/12 значений на группу |
| Действия | `api.createFolder`, `api.updateFolder`, `api.removeFolder`, `api.update`, `api.remove`, `api.exportMd` | `useFolderActions`; `prompt`/`confirm`, тосты; `canMoveFolder` для папок |
| Обновление | `CHANGE_EVENT` = `pm:changed` | `useAsync` перезагружает список, фасеты, дерево, карточки и превью |
| Главный файл | `GET /api/export.md` (`api.exportMd(path ?? undefined)`) | модалка `Modal`; из дерева drawer закрывается и открывает модалку поверх |
| Схема | `SchemaActions`/`ExportModal`/`ImportModal` | в корневой панели, шапке папки и дереве; сценарий не менялся |

Новых эндпоинтов/полей нет; `packages/core`, `apps/api`, `apps/mcp`, `apps/backup`, `.env`, compose не
менялись. Выдуманных чисел/папок/правил нет.

## 7. Доступность, движение, адаптив

- Сегменты — `role="group"` + `aria-pressed`; поповер — `role="dialog"`, `aria-expanded`/`aria-controls`,
  фокус в панель при открытии; drawer — `role="dialog"`, `aria-modal="true"`, focus-trap, `Esc`, возврат
  фокуса; иконочные кнопки — `aria-label`/`title`; `aria-current` в крошках и дереве; `aria-expanded` у
  раскрытия дерева; состояния не только цветом; drag-drop — не единственный путь (кнопки действий,
  `PreferenceEditor`); при `hover: none` действия видны; тач-цели ≥44 px — в `attachments.css` для
  `pointer: coarse` (в `folders.css` при `hover: none` только показ действий).
- Движение — только `transform`/`opacity`; `prefers-reduced-motion: reduce` обнуляет длительности и
  отключает `mic-pulse` (объявлен только при `no-preference`).
- Адаптив: full-bleed на всех ширинах (внешних полей/рамки окна нет); 899 (мобильная оболочка, рейл вниз,
  шапка 60, заголовок 28, main 14/14/18, имя папки 24), 767 (`.folders-page` gap 14, карточки 16/18,
  счётчик 26), 720 (скрыты поиск и текст профиля). `.folder-grid` (min 360) — 1 колонка на 360, 1–2 на 768 (по доступной ширине), 2 на 1024, 3 на
  1440; `.rules-grid` (min 390) — 1/1/2/3 колонки на 360/768/1024/1440. Горизонтального скролла нет на
  360/768/1024/1440 (скриншоты);
  длинные строки обрезаются/переносятся, внутренние списки/легенды скроллятся.
- Компактный Overview включается при `min-width: 900px` и `max-height: 820px` (сознательное сжатие:
  padding 16, метрики 34, скрытие `.assist__meta`); на 1024×768 он активен.

## 8. Критерии приёмки

- **AC1. Палитра и оболочка.** Тёмные токены Overview сохранены; светлой темы нет; приложение full-bleed:
  `.app-shell` без полей/центрирования, `.app-window` 100% × `100dvh`, без рамки и радиуса; токены
  внешние поля, рамка и радиус окна удалены; рейл 60, шапка 68 (60 ≤899), карточка r18; `--z-drawer: 45`.
- **AC2. Типографика.** H1 30 (28 ≤899); заголовки виджетов/карточек 16 (исключения: `.folder-card__name`
  17, `.empty-state__title`/заголовок модалки 18, `.drawer__title` 20, имя папки 26/24 на ≤899); метрики 38
  (34 в компактном Overview); body 14; подписи 11–12; `font-size` 8–10 px в стилях отсутствуют; веса ≤600;
  Inter/JetBrains Mono.
- **AC3. Отступы.** `.card` 24/26; `.folder-card` 22/24/16; `.pref-card` 24/26/18; `.modal-panel` 24;
  `.login-card` 32; `.overview` gap 14; сетки папок/правил gap 14; компактный Overview — см. AC6.
- **AC4. Глубина и движение.** Нет `box-shadow`/`backdrop-filter`/`text-shadow`/неона/эмодзи; hover
  `translateY(-2px)`; `enter-up` 260 + stagger 40; `modal-in` 220; drawer 240/220; reduced-motion → 0.01 мс.
- **AC5. Корень «Папки».** Сегмент `.seg` «Папки»/«Все правила» (по умолчанию «Папки», `aria-pressed`,
  счётчики `folderTotals`); `?path=` открывает папку; `?q=` из шапки открывает «Все правила» с запросом;
  `?view=rules` (и футер `RecentCard`) открывает вкладку «Все правила»; переключение вкладки синхронизирует
  `view` в URL (`replaceState`), «Папки» удаляет `view` и устаревший `q`, сбрасывает фильтры/поиск/полярность;
  активные поиск/фильтры в корне → «Все правила»; ввод в поиске на странице URL не переписывает. Запросы
  `api.list`/`api.facets` ленивые (`rulesActive`).
- **AC6. Карточки папок.** Все корни `/api/folders` (`sortFolders`), `Icon folder` + 5 акцентов, имя 17,
  путь, `projectBadge`, счётчик `total_count` (30/26) + `plural`, превью 2 правил (`limit=2`, скелетон/
  пусто/ошибка), до 3 вложенных + `+N`, действия create/rename/remove (`useFolderActions`,
  `prompt`/`confirm`, тосты), drag папок и drop папок/правил (`canMoveFolder`), «Новая папка» в корне,
  скелетоны/ошибка/`EmptyState root`; `FolderCard` — `enter` stagger.
- **AC7. Экран папки.** Крошки «Все папки → …» (`aria-current`), имя 26/24, `Badge` like/dislike по
  загруженным (limit 200), общий счётчик `node.total_count`, действия (дерево, схема, подпапка,
  переименовать, удалить); сегмент полярности со счётчиками и клиентской фильтрацией; чип «Только жёсткие»
  (`level=hard`); `.rules-grid` auto-fill 390 (на 1440 — 3 колонки, жёсткого лимита нет);
  `PreferenceCard` сохранена; `EmptyState` 4 вида; скелетоны/ошибка; `pm:changed` обновляет всё.
- **AC8. Фильтры.** Поповер `role="dialog"` с группами `domain`/`applies_to`/`constraint_metrics`/`tags`
  и реальными `count` из `/api/facets(scope)` (до 10/12 значений), позиционирование относительно
  `.app-window` (ширина `min(420px, ширина приложения − 24)`, высота ≤520 px/доступного места, переворот, фокус в панель, Esc/клик снаружи/кнопки);
  активные чипы снимают фильтр; «Сбросить всё» очищает фильтры, поиск и полярность; счётчик
  `count из total`; `q` в `/api/facets` не уходит.
- **AC9. Drawer.** Кнопка «Дерево папок» в корне и шапке папки; `FolderDrawer` — портал в `.app-window`,
  absolute, `--z-drawer`, слева 400 px (100% ≤899), `aria-modal`, focus-trap, Esc, подложка, крестик,
  `body.overflow`, `html[data-drawer]`, возврат фокуса, slide 240/veil 220/выход 220; `FolderTree` — «Все
  правила», `PREFERENCES.md` (закрывает drawer, открывает модалку), `SchemaActions`, темы, «Проекты»,
  действия, drop папок/правил; выбор папки закрывает drawer; правило перетащить в модальный drawer из UI
  нельзя (открытый пункт).
- **AC10. Overview «Папки».** Только `/api/folders`; донат крупнее (`clamp(124px, 41%, 164px)`, stroke 15,
  сумма 38), кликабельные сегменты-круги (`role="button"`, Enter/Space) и легенда-кнопки открывают папку
  («Другое» — все); инсайт «Лидер — …», пустое состояние с «Открыть папки», скелетон, «Все папки»;
  компактный режим `max-height: 820px` описан в AC3/§5.
- **AC11. Остальные экраны.** Overview (5 виджетов, данные прежние), модалки (заголовок 18, padding 24),
  логин (390/32, H1 28), шапка/рейл/подвал, `PreferenceCard` (включая новые классы `pref-card__*`,
  `pref-polarity`, `pref-level`) — в новой шкале; поведение сохранено.
- **AC12. Адаптив и доступность.** 360/768/1024/1440 без горизонтального скролла; карточки папок
  auto-fill 360 (1 на 360, 1–2 на 768, 2 на 1024, 3 на 1440), правила auto-fill 390 (1 на 360/768,
  2 на 1024, 3 на 1440); поповер/drawer не выходят за пределы приложения; `focus-visible` 2 px; aria/клавиатура;
  `hover: none` — действия видны.
- **AC13. Ограничения.** Иконки только `Icon`/`Decor`; новых иконок нет (9 отсутствующих в `missing.json`);
  цвета — токены (raw rgba только неиспользуемая сетка холста в `shell.css`); новых npm-зависимостей нет; в новых файлах нет
  комментариев; `packages/core`, `apps/api`, `apps/mcp`, `apps/backup`, `.env`, compose не изменены.
- **AC14. Проверки.** `cd apps/web && npx tsc -p tsconfig.json --noEmit` — exit 0;
  `npx vitest run` — 5 файлов / 37 тестов, exit 0; `npx eslint src` — exit 0;
  `npm run build -w @preference-memory/web` — exit 0; `npm run lint` — exit 0 (подтверждено лидом; vitest
  перепроверен). Скриншоты 1024×768, 1440×900, 390×844 (Overview, корень «Папки», папка с правилами,
  открытое дерево, «Все правила») сняты и просмотрены; горизонтального скролла нет.
- **AC15. Документация, скриншоты и full-bleed.** `docs/frontend.md` описывает фактическое состояние v2 (без «в работе»);
  `MAP.md`, `STRUCTURE.md` содержат новые файлы и не упоминают `PolarityColumn`; `README.md` и `MAP.md`
  ссылаются на 10 новых файлов `docs/screenshots/`; старые шесть снимков и ссылки на них удалены; ссылки и
  пути проверены скриптом; `docs/frontend.md`, `MAP.md`, `STRUCTURE.md` описывают full-bleed и скрытый
  `.canvas`.

## 9. Файлы, затронутые изменением (фактически)

Создано: `apps/web/src/components/folders/FolderCard.tsx`, `FolderDrawer.tsx`,
`apps/web/src/hooks/useFolderActions.ts`, `useFolderPreviews.ts`, `apps/web/src/lib/folders.ts`,
`lib/folders.test.ts`, `apps/web/src/hooks/useRoute.test.ts`, `openspec/changes/folders-premium-ux/`.

Удалён компонент `PolarityColumn` (двухколоночная раскладка заменена сегментом полярности и одной сеткой).

Изменено: `apps/web/src/pages/FoldersPage.tsx`, `components/FilterBar.tsx`, `components/FolderTree.tsx`,
`components/PreferenceCard.tsx`, `components/folders/TreeNode.tsx`, `components/folders/FolderHeaderCard.tsx`,
`components/folders/EmptyState.tsx`, `components/home/FoldersCard.tsx`, `components/home/RecentCard.tsx`,
`hooks/useRoute.ts`, `App.tsx`, `pages/HomePage.tsx`; стили и общие компоненты —
`styles/tokens.css`, `tokens-fx.css`, `base.css`, `card.css`, `components.css`, `controls.css`, `shell.css`,
`home.css`, `folders.css`, `attachments.css`, `mcp.css`, `roles.css`; `components/home/*`,
`components/Header.tsx`, `components/shell/Rail.tsx`, `components/Footer.tsx`, `components/Modal.tsx`,
`components/Toasts.tsx`, `components/ui/*`, `components/preference/*`, `components/attachments/*`,
`components/schema/*`, `components/hygiene/*`, `components/mcp/*`, `components/onboarding/HowToCard.tsx`,
`components/preview/*`, `pages/Login.tsx`, `pages/HomePage.tsx`; документация — `docs/frontend.md`, `MAP.md`,
`STRUCTURE.md`, `README.md`, `docs/screenshots/*.png`. `packages/core`, `apps/api`, `apps/mcp`, `apps/backup`, `.env`,
`docker-compose.yml`, `package.json`/`package-lock.json` (зависимости) не менялись.
