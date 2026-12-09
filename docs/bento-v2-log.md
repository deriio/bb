# BB v2 Bento — Журнал реализации, вопросов и улучшений

> Живой документ по ветке `feat/ui-v2-bento` (база: `main`, стабильная веха `ui-v1` сохранена).
> Обновляется после каждого этапа, чтобы в конце пройтись по всем пунктам вместе и докрутить до релиза.

---

## 1. Что уже сделано

### Этап 1 — Ядро Bento + Уровень 1 («Офис») + Верхний компас и Пульс ✅
- **Дизайн-система:** создан [DESIGN.md](../DESIGN.md) (стиль A1 Precision Graphite, 3-уровневый фрактальный Bento, математика сетки `4/6/8/10/12` колонок, контракт виджетов, правила `emil-design-eng`).
- **Шрифт и токены:** подключён `@fontsource-variable/onest`, добавлен `apps/app/src/components/bento/bento.css` с маппингом на существующие CSS-переменные v1 (`--canvas`, `--surface-raised`, `--border`, `--primary`, `--radius`) и `@container`-правилами.
- **Движок сетки и состояние (`apps/app/src/lib/bento/`):**
  - `types.ts`, `grid-math.ts` (+ 6 юнит-тестов) — расчёт ступеней `xs4 / sm6 / md8 / lg10 / xl12`, `clamp(124px, 14vh, 160px)`, reflow и `cycleTileSize`.
  - `atoms.ts`, `enabled-atom.ts` — раздельный кэш раскладок по scope/tier (`bb.bento.layouts.v1`) и безопасный тумблер `Bento v2 / Classic` (`bb.bento.enabled`).
  - `office-catalog.ts` — каталог виджетов Офиса и дефолтные раскладки.
- **UI-компоненты (`apps/app/src/components/bento/`):**
  - `BentoTileShell.tsx` (+ тест) — единая 1px-оболочка, `<Icon />`, кнопка `↗`, режим редактирования, per-tile `ErrorBoundary` с кнопкой «Починить агентом».
  - `BentoGrid.tsx` — `ResizeObserver` + `@dnd-kit` drag-to-reorder.
  - `BentoTopCompass.tsx` + `BentoPulsePopover.tsx` — верхний компас `40px` и живой Пульс поверх всех проектов (`desktopAttentionThreads`).
  - `OfficeBentoView.tsx` — Уровень 1 «Офис» на реальных данных BB (Проекты, Пульс, Недавние, Плагины, Быстрые действия).
- **Интеграция:** `App.tsx`, `AppLayout.tsx`, `AppSidebar.tsx`, `app.css`.
- **Проверки:** `oxlint` 0 ошибок, `tsc6 --noEmit` 0 ошибок в новом коде, `vitest` 75/75, `build` зелёный, скриншот на `http://127.0.0.1:21961` без runtime-ошибок.

### Этап 2 — Уровень 2 («Кабинет проекта») + Плагинный контракт `bentoWidgets` и авто-адаптер ✅
- **Фикс Этапа 1:** `office-quick-actions` на `md8` расширен до `4×1` (`office-catalog.ts`), нижний ряд Офиса теперь смыкается ровно.
- **Контракт плагинов (`packages/plugin-sdk` + `apps/app/src/lib/plugin-slots.ts`):** добавлен декларативный слот `bentoWidget(registration)` (`id`, `title`, `icon`, `scopes`, `sizes`, `minCols`, `openTarget`, `render`) без ломающих изменений для существующих плагинов.
- **Авто-адаптер плагинов (`plugin-widgets.ts`, `PluginBentoWidgetBody.tsx`):** все установленные `navPanel`-плагины без собственного виджета автоматически получают A1-плитку с иконкой плагина и переходом `↗` в полную вкладку.
- **Уровень 2 («Кабинет проекта»):** `ProjectBentoView.tsx` + `project-catalog.ts` на маршруте `/projects/:projectId` со своей раскладкой (`project:<projectId>`) и виджетами `Сессии проекта`, `Пульс проекта`, `Плагины`, `Быстрые действия` + каталог плагинных виджетов.
- **Навигация `Офис ↔ Проект ↔ Полная вкладка плагина`:** клик по проекту в Офисе ведёт в `/projects/:projectId`; в `BentoTopCompass` добавлен 1-кликовый переключатель проектов и кнопка `← Назад в Bento` на страницах `/plugins/:pluginId/*`.
- **Проверки:** `oxlint` 0 ошибок, `packages/plugin-sdk` 453/453 тестов, `apps/app` 159/159 тестов, `tsc6 --noEmit` 0 новых ошибок, `build` зелёный.

### Этап 3 — Уровень 3 («Стол сессии» + поток «Новый тред») ✅
- **Хранение режима сессии и наследование от проекта (`apps/app/src/lib/bento/session-stage.ts`, `atoms.ts`):** добавлен `BentoSessionMode = "chat" | "split" | "artifact"` в `bentoSessionStageAtom` (`bb.bento.sessionStage.v1`) с `projectDefaults`, `threadOverrides` и чистыми хелперами `resolveSessionMode`, `setSessionMode`, `setProjectDefaultSessionMode`, `clearSessionModeOverride` (+ юнит-тесты `session-stage.test.ts`).
- **3-уровневый Компас + переключатель режимов (`BentoTopCompass.tsx`, `BentoSessionArtifactBar.tsx`):** на маршрутах тредов отображаются хлебные крошки `Офис › <Проект ▾> › <Заголовок треда>` (с быстрым переходом в проект и поповером переключения проекта), сегментированный переключатель `Диалог` | `Сплит` | `Артефакт` с кнопкой закрепления режима по умолчанию для проекта, доступ к `Пульсу` и тумблеру `Классика / Bento`. Тяжёлый левый сайдбар скрыт на Уровне 3 в режиме Bento, классический режим v1 полностью сохранён.
- **Связка со столом треда (`ThreadDetailView.tsx`, `AppLayout.tsx`):**
  - `Диалог` (`chat`) — фокус на разговоре, боковая панель скрыта;
  - `Сплит` (`split`) — сцепленный 2-слотовый стол (диалог + боковая панель / вкладки плагинов, открывает панель если была закрыта);
  - `Артефакт` (`artifact`) — панель артефакта разворачивается на всю ширину с сохранением состояния диалога и компактной нижней панелью возврата (`← Вернуться к диалогу` / `Сплит`).
  - Горячие клавиши (`panel.toggle`, `panel.fullScreen.toggle`, `panel.close`), `CommandPalette` и `NotificationCenter` сохранены и синхронизируются с режимом Bento.
- **Исправлен `+ Новый тред` из Офиса и Проекта (`openNewThread.ts`, `useOpenNewThread.ts`, `compose-route.ts`, `App.tsx`, `LegacyProjectComposeRedirect.tsx`):** явный параметр `?compose=1` открывает реальный `SplitWorkspaceRoute` / `RootComposeView` с предвыбранным `projectId` при запуске из кабинета проекта, 3-уровневым компасом (`Офис › <Проект> › Новый тред`) и кнопкой `← Назад в Bento`.

### Этап 4 — Финальная полировка, оптимизация бандла и скилл для виджетов ✅
- **Оптимизация boot-бандла без FOUC:**
  - `@fontsource-variable/onest` и `bento.css` вынесены из глобального `apps/app/src/app.css` в ленивые модули Bento (`BentoTopCompass.tsx`, `OfficeBentoView.tsx`, `ProjectBentoView.tsx`, `BentoSessionArtifactBar.tsx`), при этом 6-строчное правило скрытия левого сайдбара (`[data-bento-office="true"]`, `[data-bento-hide-sidebar="true"]`) оставлено в `app.css` для мгновенного первого рендера без мерцания. Начальный CSS `index-*.css` сократился с `335 KB raw (41 KB brotli)` до `322 KB raw (39 KB brotli)` (`-13 KB raw / -2 KB brotli`), а `bento-*.css` (`12 KB raw / 2.7 KB brotli`) грузится асинхронно только с Bento-экранами.
  - Создан лёгкий модуль `apps/app/src/lib/bento/stage-atoms.ts` (`lastBentoRouteAtom`, `bentoSessionStageAtom`) с реэкспортом из `atoms.ts`; `AppLayout.tsx`, `ThreadDetailView.tsx` и `useResolvedBentoSessionMode.ts` переведены на него. Это убрало `office-catalog.ts` и `atoms.ts` из boot JS-чанка: boot payload снизился с `1768.4 KB raw / 439.5 KB brotli` до `1765.0 KB raw / 439.2 KB brotli` (`-3.4 KB raw / -0.3 KB brotli`).
  - Итоговый замер `node scripts/check-bundle-budget.mjs`: `PluginFrontend` (`215.2 / 254.0 KB brotli`), `ThreadPage` (`490.1 / 681.6 KB brotli`) и `NewThreadPage` (`260.1 / 421.4 KB brotli`) уверенно в бюджете; по boot payload остаётся дельта `+37.0 KB raw / +9.2 KB brotli` относительно порога `bundle-budget.json` (`1728.0 KB / 430.0 KB`), в основном за счёт предсуществующего на `main` коммита `040269e34` (`ThemeBackdrop.tsx`, `theme-builder.ts`, `sidebarFocusMode.ts`).
- **Скилл для агентов (`.agents/skills/bb-bento-widgets/SKILL.md`):** создан компактный гайд с контрактом `app.slots.bentoWidget(...)` (`id`, `title`, `icon`, `scopes`, `sizes`, `minCols`, `openTarget`, `render`), моделью изоляции (`BentoTileShell` + `BentoTileErrorBoundary` + `PluginSlotMount`), правилами `@container bento-tile`, CSS-токенами BB (`--surface-raised`, `--border`, `--primary`, `--radius`), `<experimental_Icon />` без эмодзи, правилами движения `emil-design-eng` (`--bb-ease-out`, GPU-only `transform`/`opacity`, `:active { transform: scale(0.97) }`, без `transition: all`) и минимальным TypeScript/React-примером с `defineRpcContract` + `experimental_useRpcQuery`.
- **Финальные проверки:**
  - `oxlint`: 0 предупреждений и 0 ошибок на всех 36 Bento/изменённых файлах `apps/app` и 3 изменённых runtime/contract файлах `packages/plugin-sdk`.
  - `pnpm exec tsc6 --noEmit` (`apps/app`): 0 новых ошибок (только 3 предсуществующие ошибки на `main`).
  - `vitest`: `apps/app` — 13/13 файлов (75/75 тестов, включая `app.css.test.ts`, `vite-font-preload.test.ts`, `ThreadDetailView.bento.test.tsx`, `AppLayout.test.tsx`, `AppSidebar.test.tsx`); `packages/plugin-sdk` — 44/44 файлов (453/453 тестов).
  - `pnpm --filter @bb/app build`: сборка зелёная (`precompressed 479 files`).

### Этап 5 — Чат-оркестраторы Офиса и Проекта + macOS SVG-папки проектов + предвыбор проекта в `+ Новый тред` ✅
- **Фиксация стабильной вехи `ui-v2-core`:** на ветке `feat/ui-v2-bento` создан чистый коммит `ed3430e3b` с тегом `ui-v2-core`.
- **Предвыбор проекта в `+ Новый тред` (`useOpenNewThread.ts`, `RootComposeView.tsx`, `BentoTopCompass.tsx`, `ProjectBentoView.tsx`, `compose-route.test.tsx`):** вызов `useOpenNewThread()` из `/projects/:projectId` (включая `Personal` / `proj_personal`) автоматически подставляет активный проект в `RootComposeView` и хлебные крошки, при этом ручная смена проекта в выпадающем списке композера работает свободно и не сбрасывается.
- **Чат-оркестратор Офиса и Проекта (`BentoOrchestratorWidget.tsx`, `stage-atoms.ts`, `office-catalog.ts`, `project-catalog.ts`, `OfficeBentoView.tsx`, `ProjectBentoView.tsx`, `BentoOrchestratorWidget.test.tsx`):**
  - Встроенный живой Bento-виджет `Глава офиса` (`office-orchestrator`) на Уровне 1 и `Оркестратор проекта` (`project-orchestrator`) на Уровне 2 с полем ввода прямо в плитке, привязкой постоянного треда в `bentoOrchestratorThreadsAtom`, ротацией сводок (статус внимания, активные сессии, последний ответ ИИ с уважением `prefers-reduced-motion` и паузой по hover) и переходом `↗` / кликом по превью в полный тред.
- **Кастомные macOS-папки проектов с SVG-маской (`ProjectFolderCard.tsx`, `project-folder-skins.ts`, `project-folder-skins.test.ts`, `OfficeBentoView.tsx`, `ProjectsIndexView.tsx`, `bento.css`):**
  - Объёмные папки с `clipPath` (`objectBoundingBox`) для язычка и передней створки, светотенью, подписью снизу, счётчиком сессий + точкой внимания/активности, звёздочкой Избранного и поповером настройки: 7 встроенных материалов/текстур, загрузка собственного фото/текстуры с автоматическим сжатием, 8 эмблем-иконок и мгновенное сохранение в `bentoProjectFolderSkinsAtom`.

### Этап 6 — Живые субагенты и Split Chats на Уровне 3 + Пресеты кабинета проекта ✅
- **Живая кнопка дочерних сессий / субагентов на Уровне 3 (`BentoThreadSplitControls.tsx`, `BentoTopCompass.tsx`, `BentoThreadSplitControls.test.tsx`):**
  - В шапке треда при наличии дочерних сессий (`parentThreadId === threadId`) автоматически появляется живая пилюля `Субагент` / `Субагенты · N` с цветовой индикацией статуса (работает / ждёт ответа / готово).
  - При 1 дочерней сессии клик сразу открывает её справа в сплите поверх нативного `SplitThreadArea` (`openThread` + `splitLayoutAtom`), при 2+ — открывает список дочерних сессий с выбором, какую открыть справа для наблюдения и прямого вмешательства в диалог.
- **Два параллельных чата рядом — Split Chats (`BentoThreadSplitControls.tsx`):**
  - В шапке Уровня 3 добавлена кнопка `Рядом` (`Columns2`) с поповером поиска по сессиям (`Этот проект` / `Все проекты`), кнопкой `+ Новый` для открытия нового треда сразу справа, бейджем числа открытых панелей и кнопкой `1 окно` для быстрого возврата из сплита.
- **Пресеты кабинета проекта (`project-presets.ts`, `project-presets.test.ts`, `atoms.ts`, `BentoTopCompass.tsx`):**
  - Добавлены 4 архетипа кабинета проекта: **`Код`**, **`Дело`**, **`Студия`**, **`Гибрид`** с автоматическим масштабированием 2D-сетки под любую ступень (`xs4..xl12`), сохранением выбора в `bentoProjectPresetsAtom` (`bb.bento.projectPresets.v1`) и 1-кликовым переключением в поповере `Виджет` в режиме `Сетка`.

### Этап 7 — Серверная синхронизация `ui-preferences`, чистый Glass-слой и проверка всех ширин ✅
- **Синхронизация раскладок и настроек Bento с сервером (`packages/domain/src/ui-preferences.ts`, `apps/app/src/lib/bento/stage-atoms.ts`, `apps/app/src/lib/bento/atoms.ts`):**
  - Зарегистрированы 4 серверных ключа с Zod-схемами: `bento.layouts`, `bento.favoriteProjects`, `bento.projectPresets`, `bento.orchestratorThreads`.
  - Атомы переведены на `createSyncedPreferenceAtom` с мгновенным локальным `lastKnown`-кэшем в `localStorage` (0ms first paint без мерцания + синхронизация между окнами и устройствами через `UiPreferencesSync`).
- **Чистый Glass-слой поверх Bento-плиток (`apps/app/src/lib/themes/theme-builder.ts`, `apps/app/src/components/bento/bento.css`):**
  - В режиме обоев/стекла `.bb-bento-tile`, `.bb-bento-compass` и `.bb-bento-popover` получают аккуратный frosted `backdrop-filter: blur(...) saturate(135%)`, полупрозрачную поверхность и 1px specular-кромку без неон-слопа; добавлена поддержка `@media (prefers-reduced-transparency: reduce)`.
- **Адаптивность всех ширин (`1000px` / `1440px` / `1920px`) и фикс дефолтных ступеней (`OfficeBentoView.tsx`, `ProjectBentoView.tsx`):**
  - На визуальной проверке поймана и исправлена потеря дефолтов `sm6`/`lg10`/`xl12` при пустом серверном объекте `bento.layouts` (`{ ...DEFAULT_*_TIER_LAYOUTS, ...layouts[scopeKey] }`) — теперь все ступени (`xs4..xl12`) заполняют сетку ровно от края до края.
  - Замер `check-bundle-budget.mjs`: `boot payload` снизился до `1741.4 KB raw / 434.0 KB brotli` (`+13.4 KB / +4.0 KB` к до-v2 порогу), все 3 lazy-closure (`PluginFrontend`, `ThreadPage`, `NewThreadPage`) уверенно в бюджете.

### Этап 8 — «Нужно от меня» + быстрый инбокс, 2-уровневая «Память проекта» и Роли внутри проекта ✅
- **Колонка «Нужно от меня» в Tasks + секреты в карточке + быстрый инбокс:**
  - В `plugins/tasks` добавлен статус `needs_me` (`schema.ts` миграция v9, `contract.ts`, `store.ts`, `BOARD_STATUSES` первым на доске), поля `requesterThreadId` и `secretRequest` (`--needs-me`, `--secret`, `--env` в `bb tasks create`).
  - Карточки `needs_me` работают как блокировщики без «в работе»: кнопка «Готово» (или встроенная форма ввода секретов с записью в `.env` через `mode: 0o600` без попадания значений в БД и чат) переводит задачу в `done` и автоматически уведомляет поставивший задачу тред (`threads.send` с `steer-if-active`).
  - В `BentoTopCompass` добавлен `BentoQuickInboxPopover` (`+ Идея`, хоткей `⌘⇧I`) для мгновенного сброса идей и багов в `backlog` через `quickInboxCreate`.
- **2-уровневая «Память проекта» (`plugins/custom-instructions/project-memory.ts`, `BentoProjectAnchorWidget.tsx`):**
  - Файлы проекта `.bb/anchor.md` (цель и текущая фаза), `.bb/plan.md` (план и прогресс) и `.bb/decisions.md` (журнал решений: что, где и почему).
  - Авто-инжект через `contributeInstructions` добавляет только краткий якорь (~180 токенов) и протокол обращения к `plan.md`, `decisions.md` и `bb tasks`.
  - В Кабинете проекта добавлена плитка `Якорь проекта` (`project-anchor`) с инлайн-редактированием цели/фазы, созданием шаблонов в 1 клик и редактором `План (.bb/plan.md)` / `Решения (.bb/decisions.md)`.
- **Роли внутри проекта (`plugins/custom-instructions/roles.ts`, `BentoRolePicker.tsx`):**
  - Добавлены 5 базовых ролей (`Партнёр / Стратег`, `Архитектор`, `Разработчик`, `Дизайнер UI`, `QA / Ресерчер`) + `Универсал` и редактор своих ролей (инструкция, приоритетные скиллы, опциональная модель).
  - Выбор роли встроен в строку ввода `BentoOrchestratorWidget` и в `NewThreadComposer`, с автоматическим подмешиванием инструкций роли на старте и сохранением `threadId -> roleId` через `setThreadRole`.
- **Проверки:** `plugins/tasks` — 35/35 файлов (455/455 тестов), `plugins/custom-instructions` — 5/5 тестов, `apps/app` Bento — 8/8 файлов (31/31 тестов), `oxlint` — 0 ошибок и 0 предупреждений на всех изменённых файлах, `pnpm --filter @bb/app build` — зелёный.

---

## 2. Что стоит обсудить вместе после сборки каркаса

- **Правки с живого теста — Приоритет #2 (полиш-проход выполнен ✅):**
  1. ✅ **Свободный ресайз перетягиванием за уголок (drag-resize handle) + снятие потолка по строкам:** добавлен тактильный handle в правом нижнем углу (`BentoTileShell.tsx`, `data-testid="bento-resize-handle-..."`, `bento.css`) с live-прилипанием по сетке (`minCols..tierCols - x + 1` и `minRows..6`); в `grid-math.ts`, `office-catalog.ts` и `project-catalog.ts` снят потолок строк (`office-quick-actions` и `project-quick-actions` получили `[[4, 1], [3, 1], [6, 1], [2, 2], [2, 3]]` с `align-content: start` и адаптацией `@container` без растягивания кнопок).
  2. ✅ **Кнопка «Автолайаут» (мгновенная плотная упаковка сетки без дыр):** добавлен детерминированный алгоритм `autoLayoutPlacements(placements, widgetsById, tierCols)` в `grid-math.ts` (горизонтальные полосы с суммой ровно `tierCols`, уважением `minCols`/`minRows`, без дыр и зубцов за <1мс) и кнопка `Автолайаут` (`data-testid="bento-autolayout-btn"`) в `BentoTopCompass.tsx` в режиме `Сетка`.
  3. ✅ **Кнопки истории «← / →» (Назад / Вперёд) в шапке вместо «← Назад в Bento»:** кнопка «← Назад в Bento» полностью удалена из `BentoTopCompass.tsx`; слева перед хлебными крошками добавлены компактные монохромные стрелки `←` / `→` (`data-testid="bento-nav-back"`, `data-testid="bento-nav-forward"`, `navigate(-1)` / `navigate(1)`) с `scale(0.97)` и тултипами «Назад» / «Вперёд».
  4. ✅ **Свободная 2D-расстановка плиток по координатам `(x, y)` (без принудительного прилипания к верху):** `BentoTilePlacement` расширен `x?: number; y?: number;`, старые раскладки без `(x, y)` автоматически гидратируются в `grid-math.ts` (`hydratePlacements2D`, `moveTileTo2D`, `resizeTileTo2D`); в `BentoGrid.tsx` и `bento.css` убран `grid-auto-flow: dense`, плитки рендерятся по явным `gridColumn`/`gridRow`, перетаскивание двигает плитку на любые `(x, y)` (включая пустые строки-разделители) и сдвигает вниз только реально пересекающиеся плитки, а в режиме `Сетка` отображается фоновая сетка ячеек (`Math.max(6, maxBottomRow + 2) × cols`) и live-превью привязки.
  5. ✅ **Экран «Все проекты» (`/projects`) + Избранные на виджете Офиса:** добавлен `bentoFavoriteProjectIdsAtom` (`bb.bento.favoriteProjects.v1`), создан экран `ProjectsIndexView.tsx` на маршруте `/projects` (поиск, `+ Добавить проект`, звёздочка Избранного, счётчик тредов, индикатор внимания, вход в `/projects/:projectId` в 1 клик); в `OfficeBentoView.tsx` и `office-catalog.ts` `↗` ведёт на `/projects`, виджет показывает избранные проекты (до 5 шт., с дефолтом первых 5 при пустом списке) и кнопку `Все проекты →`.
  6. ✅ **Единый чистый хром на вкладках плагинов (`/plugins/*`, `/skills/*`, `/projects`):** в `AppLayout.tsx` `BentoTopCompass` и `data-bento-hide-sidebar="true"` (без `SidebarTriggerOverlay`) расширены на `/projects`, `/plugins/*` и `/skills/*`; в `SplitThreadArea.tsx` (`NonThreadPaneContent`) и `PluginPanelView.tsx` при активном `BentoCompassActiveContext` скрыта дублирующая пилюля заголовка (`[data-header-pill="center"]`) с сохранением функциональных кнопок действий плагина, а `BentoTopCompass` показывает `Офис › Все проекты` / `Офис › Навыки` / `Офис › <Плагин>`.
- **Правки с живого теста (приоритет #1 — полиш-проход выполнен ✅):**
  1. ✅ **Парящая правая панель в Сплите:** убраны внешняя граница `border-l` на плавающем острове (`[data-secondary-panel-island]`, `left`/`right`/`top`/`bottom` по `0.5rem`) и сквозная вертикальная полоса `PanelResizeHandle` в состоянии покоя (показывается только короткий центрированный pill-индикатор при hover/drag).
  2. ✅ **Упрощение Уровня 3 и удаление дубля заголовка:** убран тройной переключатель `Диалог | Сплит | Артефакт` и нижний оверлей `BentoSessionArtifactBar`; в `BentoTopCompass` добавлен чистый тумблер правой панели «Панель»; в `ThreadDetailHeader` / `SplitWorkspaceSecondaryPanelHost` скрыта дублирующая плавающая пилюля заголовка треда (`[data-header-pill="center"]`) и дубль кнопки панели, а меню действий `...` перенесено в правую группу.
  3. ✅ **Возврат из «Классики» в Bento:** добавлена кнопка `Bento` (`GridView`, тултип «Вернуться в Bento») прямо внутрь свёрнутого плавающего фокус-острова левого сайдбара (`AppSidebar.tsx`, `col-start-1 row-start-2`), при сохранении кнопки в футере развёрнутого сайдбара.
  4. ✅ **Выбор размера плитки в режиме `Сетка` + `Enter` / `Esc` для «Готово»:** кнопка `w×h` заменена на origin-aware Radix `Popover` со всеми допустимыми размерами (`w <= tierCols`, `w >= minCols`, `h >= minRows`) и отметкой активного; нажатие `Escape` или `Enter` (вне открытого поповера/диалога и полей ввода) чисто завершает режим редактирования, а фокус триггера размера сбрасывается после выбора.
  5. ✅ **Системная защита от обрезания и сжатия внутри плиток (`minRows` + `h=1` compact-режим + safe-area):** добавлен `minRows` в `BentoWidgetMeta`, `PluginBentoWidgetRegistration` (`plugin-sdk`), `grid-math.ts` и каталоги; `.bb-bento-tile-body` получил `min-height: 0; overflow-y: auto; overflow-x: hidden;`; `BentoTileErrorBoundary` и `AutoAdaptedPluginBentoWidgetBody` получили однострочный горизонтальный compact-режим при `rows === 1` / `height === 1`.
  6. ✅ **Запрет на растягивание кнопок (`БЫСТРЫЕ ДЕЙСТВИЯ` + `SKILL.md`):** `.bb-bento-quick-grid` переведён на `align-items: start; align-content: start;`, кнопки действий зафиксированы на `38px` (`h-[38px]`) с иконкой, текстом и опциональным хоткеем справа; `sizes` для `office-quick-actions` и `project-quick-actions` ограничены однострочными (`h = 1`); правила `minRows`, `h=1 vs h>=2` и фиксированной высоты кнопок задокументированы в `.agents/skills/bb-bento-widgets/SKILL.md`.
- ✅ **Живой просмотр и перехват дочерних сессий / субагентов (Уровень 3):** реализовано в Этапе 6 (`BentoThreadSplitControls.tsx` — живая пилюля дочерних сессий в шапке треда, клик открывает дочернюю сессию справа в сплите).
- **Кастомизация слотов на Уровне 3 («Стол сессии»):** оставить на будущее возможность базово настраивать слоты внутри сессии (например, диалог + 2 стековых слота справа: встроенный браузер сверху и дерево файлов снизу) — окончательный формат определим после реального опыта работы в v2.
- ✅ **Две параллельные сессии рядом на одном экране (Split Chats):** реализовано в Этапе 6 (`BentoThreadSplitControls.tsx` — кнопка `Рядом` в шапке Уровня 3 с выбором сессии из этого проекта или всех проектов, `+ Новый` и возвратом в `1 окно`).
- **Визуальная полировка самих виджетов:** сейчас виджеты собраны как чистый функциональный каркас A1. Нужно отдельно проработать их «начинку» (плотность, интерактивные микро-контролы, графики/индикаторы, читаемость при пустых состояниях).
- ✅ **Кастомные тактильные macOS-папки для проектов:** реализованы в Этапе 5 (`ProjectFolderCard.tsx` + `project-folder-skins.ts` — SVG-маска с язычком и передней створкой, 7 встроенных текстур, загрузка своего фото, 8 эмблем и подпись снизу; используется в Офисе и на `/projects`).
- ✅ **Чаты-оркестраторы на уровне Офиса и на уровне Проекта:** базовая реализация готова в Этапе 5 (`BentoOrchestratorWidget.tsx` — встроенный виджет на сетке Офиса и Проекта с полем ввода, ротацией сводок и разворотом в полный чат по `↗`). Дальше при желании можно расширить до плагина/внешних каналов (Telegram / Mobile).
- ✅ **Пресеты (Архетипы проектов):** реализованы в Этапе 6 (`Код`, `Дело`, `Студия`, `Гибрид` в `project-presets.ts` и поповере `Виджет` в режиме `Сетка`).
- ✅ **Синхронизация раскладок с сервером:** реализована в Этапе 7 (`bento.layouts`, `bento.favoriteProjects`, `bento.projectPresets`, `bento.orchestratorThreads` в `ui-preferences.ts` + `createSyncedPreferenceAtom` с `lastKnown`-кэшем).
- ✅ **Стекло (Glass) и темы v1:** реализовано в Этапе 7 (`theme-builder.ts` + `bento.css` — чистый frosted Glass для плиток, компаса и поповеров с уважением `prefers-reduced-transparency`).

---

## 3. Технический бэклог / что улучшить дальше

- **Boot payload (`+37.0 KB raw / +9.2 KB brotli` сверх `1728.0 KB / 430.0 KB` в `bundle-budget.json`):** в Этапе 4 `bento.css` + `@fontsource-variable/onest` перенесены в ленивые Bento-чанки (`-13 KB raw / -2 KB brotli` в `index-*.css`), а `office-catalog.ts` и `atoms.ts` выведены с boot-пути через `stage-atoms.ts` (`-3.4 KB raw / -0.3 KB brotli` в boot JS). Основной остаток сверх порога тянется из предсуществующего на `main` коммита `040269e34` (`ThemeBackdrop.tsx`, `theme-builder.ts`) — нужно решить, выносить ли `theme-builder.ts` / тяжёлые темы за lazy import или пересмотреть порог в `bundle-budget.json` на базе `main`.
- **Визуальное тестирование на всех ширинах:** прогнать скриншоты на `1000px` (`sm6`), `1440px` (`md8`), `1920px` (`lg10`) и проверить адаптивность `@container` внутри каждой плитки.
- **3 предсуществующих TS-ошибки на `main`:** `FilePreview.test.tsx`, `useLiveFileOpenTargets.ts`, `theme-builder.ts` (не из нашей ветки — не трогаем без отдельного запроса).

## 2026-12-06 — Quick Inbox и активный проект

- Проверены рабочий diff, три последних коммита и история `BentoTopCompass.tsx`. В незакоммиченном подключении Quick Inbox использовалось необъявленное имя `activeProjectId`. Точка `BentoTopCompass-CYlKZ3qY.js:8:38707` совпала с передачей этого имени в минифицированном чанке.
- В `apps/app/src/components/bento/BentoTopCompass.tsx` Quick Inbox получает `effectiveProjectId`. Для обычного маршрута он приходит из `useRouteState`, для Bento Compose применяется ID из URL или выбор `useRootComposeProjectId`. Отсутствие ID преобразуется в `null` на границе пропса и соответствует nullable-полю RPC.
- Oxlint `no-undef` с глобалами браузера и Node.js прошёл на 35 изменённых TypeScript-файлах. Общий линт выявил 8 ошибок в четырёх других файлах. Штатный Turbo остановился на сетевой проверке pnpm 9.15.0, а `tsrs` недоступен на macOS x64. Резервный `tsc6` прошёл для Node-конфига приложения и Custom Instructions, выявил 7 диагностик в приложении и 4 в Tasks. В исправленном компоненте диагностик нет. Отдельная production-сборка приложения и сборка Tasks завершились с кодом 0.
- Первая проверка в Chrome подтвердила передачу ID, но дала 404 для RPC без установленного Tasks и ошибки CORS от стороннего daemon на порту 38887. Повтор на изолированном сервере `127.0.0.1:43962` с собственным daemon `43963`, установленным Tasks и двумя QA-проектами прошёл. Chrome загрузил `BentoTopCompass-DbxZrNyM.js`. Quick Inbox вернул HTTP 200 в четырёх сценариях: старт без проекта, Alpha, переключение через шапку на Beta и возврат на главную без проекта. В запросах были соответственно `null`, `proj_compass_alpha`, `proj_compass_beta` и `null`. Ошибок консоли и необработанных исключений — 0.
- Открытая работа — устранить отдельные диагностики линта и типов перед запуском полного зелёного CI.

## 2026-12-06 — Релиз GG Desktop 0.50.2

- Версии `@bb/desktop` и `bb-app` подняты до 0.50.2. В релизную ветку `release/gg-0.50.2` включены рабочие правки Bento, Tasks и Custom Instructions. Локальные заметки об окружении оставлены вне релизного коммита.
- Первая установленная сборка исправила Bento, но журнал Electron показал обращение к `get-bb/bb` за автообновлением 0.51.0. Загрузка arm64 на Intel остановилась с `No files provided`. Стабильный фид в конфигурации упаковщика и рантайме переключён на `deriio/bb/releases/latest/download/`, ночной канал сохранил свой адрес.
- На macOS x64 штатный Turbo с pnpm 9.15.0 завершил 66/66 задач сборки. После правки фида три набора тестов Electron прошли 44/44. Установлена финальная `/Applications/GG.app` версии 0.50.2. Сервер ответил на `/health`, SHA-256 отданного чанка совпал с чанком в пакете. Chrome открыл Quick Inbox без ошибок страницы и консоли. Предыдущая GG 0.50.1 сохранена в `/tmp/gg-previous-app.VJWcmn/GG.app`.
- macOS DMG и ZIP собраны без подписи Developer ID и нотариализации. Размеры и SHA-512 обоих файлов совпали с `latest-mac.yml`.
- Финальный исходник релиза — `05d7b10f02bd939297f06a057bf61fe122a0d56a`. [GitHub Actions Windows x64](https://github.com/deriio/bb/actions/runs/47606541768) завершился успешно за 7 мин 7 с. Первый прогон отменён очередью после запуска финального. EXE размером 189 634 230 байт сверен с SHA-512 из `latest.yml`. Запуск под Windows не проверен.
- [GG Desktop 0.50.2](https://github.com/deriio/bb/releases/tag/v0.50.2) опубликован как Latest с 10 файлами. GitHub подтвердил релизный коммит и загрузку всех файлов. Публичный адрес `latest/download` возвращает обе YAML-метадаты и обе JSON-версии, побайтово совпадающие с подготовленными файлами.

---

### Этап 9 — 3-device Bento с приоритетами внимания и саморасширение BB без пересборки ✅

- **Общий 3-device движок Bento (`packages/domain/src/bento.ts`, subpath `@bb/domain/bento`):**
  - Единая 2D-логика раскладок для `desktop` (`8` колонок, >= 1180px), `tablet` (`6` колонок, 640–1179px) и `mobile` (`2` колонки, < 640px) с миграцией legacy-ключей `xs4..xl12` без потери кастомных и плагинных плиток.
  - Введены `mobilePriority` (`1 | 2 | 3 | 4 | "hidden"`) и `mobileSize` (`[1|2, h]`), детерминированный `autoLayoutMobileByPriority`, синхронное добавление виджетов across-devices через `addWidgetToScopeLayouts` при сохранении независимых координат/удалений на каждом устройстве.
  - В `apps/app/src/components/bento/` (`OfficeBentoView.tsx`, `ProjectBentoView.tsx`, `BentoGrid.tsx`, `BentoTopCompass.tsx`, `bento.css`) удалён поломанный spread-дефолтов, добавлен превью-переключатель `Десктоп | Планшет | Телефон` в режиме редактирования, компактная мобильная шапка (`< 640px`) и touch resize-handle.
- **Серверная синхронизация всех состояний Bento (`packages/domain/src/ui-preferences.ts`, `apps/app/src/lib/bento/`):**
  - Добавлены ключи `bento.notes`, `bento.mediaCovers`, `bento.projectFolderSkins`, `bento.orchestratorModels`, `bento.sessionStage` с сохранением мгновенного localStorage last-known кэша и однократной миграцией (`createMigratingLegacyStore`).
- **Контракт виджетов и статический каталог без пересборки (`@get-bb/plugin-sdk`, `@bb/plugin-build`, `@bb/server`):**
  - `PluginBentoWidgetRegistration` расширен опциональными полями `description`, `projectIds`, `mobilePriority`, `mobileSize`; `plugin-widgets.ts` фильтрует `projectIds` на уровне проекта и ставит разумные мобильные приоритеты по умолчанию.
  - В `packages/plugin-build/src/extract-ui-catalog.ts` реализован zero-dep сканер `.slots.bentoWidget`, `.slots.navPanel` и модульных определений виджетов (`dist/app.meta.json`), а `@bb/server` (`app-bundle.ts`) и `@bb/server-contract` публикуют `bentoWidgets` и `navPanels` в `GET /api/v1/plugins`.
- **CLI, скиллы и zero-install контейнер саморасширения (`apps/cli`, `plugins/bb-guide`, `plugins/custom-instructions`):**
  - Добавлена core-команда `bb bento` (`widgets`, `layout show|add|remove|set|auto-layout|preset`, `notes show|add|toggle|set-text|clear`, `init-extensions`), зарегистрированная в `CORE_COMMAND_GROUPS` и `RESERVED_BB_CLI_COMMANDS`.
  - В `bb bento init-extensions` реализован локальный плагин `~/.bb/bento-widgets` (`user-bento-widgets`) с копированием актуальных `.d.ts` типов SDK, симлинком `node_modules/zod` из хост-рантайма (работает без `npm install`), `proxyPluginRpc` для вызова RPC других плагинов и поддержкой `--install` / `--sync-types`.
  - Расширен CLI `bb instructions roles|memory` (`plugins/custom-instructions/server.ts`) с фиксом парсера `- **Цель:** ...` в `project-memory.ts`; включён `experimental_discoverable: true` в `custom-instructions`, `tasks`, `automations` и `prompt-library`.
  - Добавлен глобальный скилл `bb-workspace-architect` (`plugins/bb-guide/skills/bb-workspace-architect/SKILL.md`), включая обязательное правило запроса подтверждения пользователя перед установкой непроверенных сторонних плагинов из `bb-community`, и обновлена шпаргалка в `BentoOrchestratorWidget.tsx`.
- **Проверки:**
  - `oxlint` (70 затронутых файлов): 0 предупреждений и 0 ошибок в новом/изменённом коде.
  - `tsc6 --noEmit`: 0 ошибок в `@bb/domain`, `@bb/plugin-build`, `@bb/cli`, `@bb/server-contract`; 0 новых ошибок в `@bb/server` и `@bb/app`.
  - `vitest`: `@bb/domain` 45/45 (368 тестов), `@get-bb/plugin-sdk` 44/44 (453 теста), `@bb/plugin-build` 16/16, `@bb/server` `plugin-app-bundle` + `public-ui-preferences` 2/2 (37 тестов), `@bb/cli` (6 файлов: `bento`, `bento-extensions`, `command-groups`, `plugin-cli-proxy`, `bb-cli-skill-coverage`, `startup-graph`) 6/6 (55 тестов), `bb-plugin-bb-guide` 3/3 (9 тестов), `bb-plugin-custom-instructions` 1/1 (6 тестов), `bb-plugin-automations` 12/12 (177 тестов), `bb-plugin-bb--prompt-library` 2/2 (50 тестов), `@bb/app` Bento/UI-pref 16/16 (75 тестов). В `bb-plugin-tasks` наши тесты (`server.test.ts`, `app.test.tsx`) прошли, зафиксированы 4 предсуществующие UI-ошибки в `views/list/*`.
  - `pnpm --filter @bb/app build` зелёный (`precompressed 481 files`); `check-bundle-budget.mjs`: ленивые чанки `PluginFrontend` (`221.8 / 254.0 KB brotli`), `ThreadPage` (`499.9 / 681.6 KB brotli`) и `NewThreadPage` (`270.3 / 421.4 KB brotli`) в бюджете, `boot payload` `1748.0 KB raw / 435.5 KB brotli` (+6.6 KB raw / +1.5 KB brotli относительно базового значения ветки `1741.4 / 434.0 KB` за счёт схем в `ui-preferences` и `server-contract`).
