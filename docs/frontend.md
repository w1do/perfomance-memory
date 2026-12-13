# Интерфейс: оформление и анимации

## Оформление

Всё оформление взято из MCP-склада CMS: жанр `landing`, направление `landing-d1328fa3`, семейство `frost-01`
(«Иней»), пара шрифтов Inter + JetBrains Mono. Токены — в `apps/web/src/styles/tokens.css` и
`apps/web/tailwind.config.ts`; ассеты — в `apps/web/src/assets/` (пути склада — в `manifest.json`, чего не нашлось —
в `missing.json`).

**Авторы и лицензии наборов склада:** иконки Termicons (line) и Universal Icons (line); иллюстрации Tech; фоны
Hero Patterns — автор Steve Schoger ([heropatterns.com](https://heropatterns.com)), CC BY 4.0; фон Icon sheets
«coding»; декор Type ornaments; объёмные иконки CTA icons (extrude); фоны Platform (перспективные сетки, пятна,
орбиты). В интерфейсе подвал показывает только «Сделано для YouTube-канала W1DO_DIGITAL».

### Интерфейс: оформление и анимации

**Откуда токены.** Палитра, шрифты, радиусы, тени и длительности — из `palette_show("frost-01")`:
светлая тема в `apps/web/src/styles/tokens.css`, тёмная — в `tokens-dark.css`. Производные токены
(`--color-muted-strong` для AA на стекле, `--radius-card` 16px, `--motion-duration-fast`) и дословные записи
каталога градиентов `brand_storm` (`--grad-*`) — в `tokens-fx.css`. Компоненты используют только эти переменные
и классы Tailwind из `apps/web/tailwind.config.ts`; сырые цвета допустимы только в `tokens*.css`.

**Из чего собран экран.** Стили разбиты на небольшие файлы, индекс — `styles/app.css`:
`base.css` (оболочка, шапка-стекло после прокрутки), `components.css` и `controls.css` (кнопки, поля, чипы, вкладки
`.seg`, блоки кода, подсказки `.tip`, `.collapse`), `roles.css` (краска роли по `data-role`), `card.css` и
`card-fx.css` (карточка bento, бегущая обводка, подъём и свечение на hover), `icon3d.css` (объёмные иконки),
`backdrop.css` (сияние и сетка фона), `mcp.css` (MCP-полоса и чип в шапке), `motion.css` и `motion-run.css` (анимации).
React-примитивы: `components/ui/Card.tsx`, `components/ui/Tip.tsx`, `components/fx/Icon3D.tsx`,
`components/fx/PageBackdrop.tsx`.

**Как добавить 3D-иконку.**
1. Найдите объёмную иконку на складе CMS (`assets_search`, набор `decor-cta-icons`, стиль extrude) и положите файл
   в `apps/web/src/assets/icons3d/<имя>.svg`.
2. Добавьте запись в `apps/web/src/assets/manifest.json`: ключ `3d-<имя>`, путь склада, набор, подпись.
3. Добавьте имя в тип `Icon3DName` (`src/lib/assets.ts`) и используйте: `<Card icon3d="<имя>" tone="ui">` —
   иконка встанет в правый верхний угол и окрасится градиентом роли карточки; отдельно — `<Icon3D name="<имя>" />`.

**Где крутить прозрачности.** Всё в `tokens-fx.css`: пятна сияния (`--aurora-*-o`), сетка первого экрана
(`--grid-o`), стекло (`--glass-alpha`) и сплошные карточки (`--solid-alpha`), размеры 3D (`--s3d-*`),
z-слои (`--z-*`). Горошек экрана папок — `--texture-opacity` в `tokens*.css`.

**Движение.** Только эффекты из палитры frost-01: появление `fade-up` и `blur-in` (один раз, очередь 80 мс),
`draw`, постоянное движение (`border-run`, `float`, `sheen`, скан пола) — только у двух акцентов, hero и
PREFERENCES.md; фон — медленный `drift`/`breathe` пятен и сетки (только `transform`). Параллакс 3D — один
делегированный `pointermove` с rAF (`hooks/useAmbientMotion.ts`), только для мыши.

**Что отключает reduced motion.** При `prefers-reduced-motion: reduce` все `animation` не объявляются вовсе, переходы
мгновенные, фон и 3D стоят, параллакса нет, `sheen` и скан пола скрыты, у hero остаётся неподвижная дуга обводки;
весь контент виден сразу. На скрытой вкладке (`html[data-idle="paused"]`) все анимации стоят на паузе.
При `prefers-reduced-transparency` стекло становится сплошным, при `forced-colors` декор и 3D скрываются.

## Референсы в интерфейсе

Карточка правила (`components/PreferenceCard.tsx`) показывает полосу миниатюр между описанием и блоком «почему / так /
не так»: `components/attachments/AttachmentStrip.tsx` — до четырёх картинок и плитка «+N», у каждой
`loading="lazy"`, `decoding="async"`, явные `width`/`height` из метаданных и `alt` — подпись, а без неё «Референс N к
правилу «заголовок»». В нижней строке карточки рядом с действиями — счётчик с иконкой и числом вложений; клик по
миниатюре и по счётчику открывает Lightbox. У правила без картинок полосы и счётчика нет, вид карточки прежний.

`components/ui/Lightbox.tsx` — портал поверх страницы со своим слоем `--z-lightbox`, не `--z-modal`: картинка
`object-contain`, подпись, счётчик «2 / 5», `←`/`→`, `Esc`, кнопки с `aria-label`, фокус-ловушка и возврат фокуса на
элемент, который его открыл. Правило: **изнутри модалки Lightbox не открывается** — у `Modal` уже заняты `--z-modal`,
`html[data-modal]` и блокировка `body.overflow`, вложенные модалки конфликтуют; в `PreviewModal` превью остаются
локальными.

**Копирование правила.** Кнопка «Скопировать правило» в шапке карточки (`pref-card__actions`, третья `btn-icon`)
одним `ClipboardItem` отдаёт текст правила и первую картинку-референс: в ChatGPT, Claude.ai и Telegram вставка
приходит парой. Текст собирает `lib/formatRuleForClipboard.ts` (`ruleMarkdown`): «Правило: …», строка «люблю ·
жёстко», описание абзацем, «Ограничения:», «Область:», «Теги:», «Проект:», «Папка:», затем отдельными блоками
«Почему:», «Так:», «Не так:» из rationale правила и последний блок про референсы. Описание — `details`, а если он
пуст, то исходная фраза `raw_text` целиком, когда она отличается от заголовка; теги идут с решёткой через запятую
(`#astro, #feature-карточки`); один референс — строка «Референс: подпись» («без подписи», если её нет), несколько —
«Референсы: N — подпись; …» с заглушкой «референс K» вместо пустой подписи. Пустые поля и пустые блоки не
выводятся. Порядок вложений — как в карточке: копируется первый, остальные остаются подписями. Исходы и фолбэки —
`lib/clipboardRule.ts`: правило без картинок копируется только текстом; если
картинка не загрузилась или браузер не умеет `ClipboardItem`, приходит тост «Не удалось скопировать картинку —
скопирован текст» и работает текстовый фолбэк `lib/clipboardText.ts` (тот же, что у `useClipboard`); отказ обоих
путей — ошибка. Картинка передаётся в `ClipboardItem` промисом (требование Safari), перекодирование в PNG —
`pngBlobFromImage` в `lib/imagePrep.ts`; пока она тянется, кнопка `disabled` и `aria-busy` (`hooks/useCopyRule.ts`).
В Lightbox кнопка «Скопировать это изображение» кладёт в буфер только текущую картинку PNG, без текста. Тесты —
`apps/web/src/lib/*.test.ts`, прогон: `npm test -w @preference-memory/web`.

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
(`apps/web/src/lib/assets.ts`). Порядок для новой иконки тот же:

1. `assets_search` (стиль line, как у Termicons) → `assets_get` → файл в `apps/web/src/assets/icons/<имя>.svg`.
2. Запись в `apps/web/src/assets/manifest.json`: файл, путь склада, набор, подпись — как у соседних иконок.
3. Имя в тип `IconName` (`apps/web/src/lib/assets.ts`), в разметке — `<Icon name="<имя>" />`.
4. Ассета нет — пустой слот через `Icon` и запись в `apps/web/src/assets/missing.json` с испробованными запросами.
   Свои SVG и сторонние наборы (lucide, heroicons) запрещены.
