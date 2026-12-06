import type { BentoTierLayouts, BentoTilePlacement, BentoWidgetMeta } from "./types";

export const OFFICE_SCOPE_KEY = "office";

export const OFFICE_WIDGET_CATALOG: readonly BentoWidgetMeta[] = [
  {
    id: "office-orchestrator",
    title: "Глава офиса",
    description: "AI-оркестратор поверх всех проектов и активных сессий",
    icon: "Bot",
    scopes: ["office"],
    sizes: [
      [4, 2],
      [3, 2],
      [5, 2],
      [6, 2],
      [4, 3],
    ],
    minCols: 3,
    minRows: 2,
    openTarget: "/?compose=1",
  },
  {
    id: "office-projects",
    title: "Проекты",
    description: "Активные проекты, количество тредов и быстрый переход",
    icon: "Folder",
    scopes: ["office"],
    sizes: [
      [4, 2],
      [3, 2],
      [2, 2],
      [6, 2],
      [4, 3],
      [3, 3],
      [2, 3],
    ],
    minCols: 2,
    minRows: 2,
    openTarget: "/projects",
  },
  {
    id: "office-pulse",
    title: "Пульс",
    description: "Треды, ожидающие ответа или с непрочитанным результатом",
    icon: "BellDot",
    scopes: ["office"],
    sizes: [
      [4, 2],
      [3, 2],
      [2, 2],
      [6, 2],
      [4, 3],
      [3, 3],
      [2, 3],
    ],
    minCols: 2,
    minRows: 2,
  },
  {
    id: "office-recent",
    title: "Недавние",
    description: "Последние активные сессии со статусами в реальном времени",
    icon: "Clock",
    scopes: ["office"],
    sizes: [
      [4, 2],
      [3, 2],
      [2, 2],
      [6, 2],
      [4, 3],
      [3, 3],
      [2, 3],
    ],
    minCols: 2,
    minRows: 2,
  },
  {
    id: "office-plugins",
    title: "Плагины",
    description: "Установленные панели навигации и инструменты плагинов",
    icon: "Plug02",
    scopes: ["office"],
    sizes: [
      [4, 1],
      [3, 1],
      [6, 1],
      [2, 2],
      [4, 2],
      [3, 2],
      [2, 3],
    ],
    minCols: 2,
    openTarget: "/plugins",
  },
  {
    id: "office-quick-actions",
    title: "Быстрые действия",
    description: "Новый тред, палитра команд, настройки и навыки",
    icon: "Zap",
    scopes: ["office"],
    sizes: [
      [4, 1],
      [3, 1],
      [6, 1],
      [2, 2],
      [2, 3],
    ],
    minCols: 2,
    minRows: 1,
  },
  {
    id: "office-media-cover",
    title: "Обложка / Медиа",
    description: "Безрамочное фото, GIF или видео на всю плитку",
    icon: "Image",
    scopes: ["office"],
    sizes: [
      [8, 1],
      [8, 2],
      [6, 2],
      [4, 2],
      [4, 1],
      [3, 2],
      [2, 2],
      [2, 1],
    ],
    minCols: 2,
    minRows: 1,
    frameless: true,
    allowMultiple: true,
  },
  {
    id: "office-notes",
    title: "Заметки и фокус",
    description: "Быстрый чеклист и заметки Офиса",
    icon: "FileText",
    scopes: ["office"],
    sizes: [
      [4, 2],
      [3, 2],
      [2, 2],
      [4, 3],
      [3, 3],
    ],
    minCols: 2,
    minRows: 2,
  },
  {
    id: "office-error-demo",
    title: "Диагностика изоляции",
    description: "Демо-виджет для проверки per-tile ErrorBoundary",
    icon: "Bug",
    scopes: ["office"],
    sizes: [
      [2, 1],
      [3, 1],
      [2, 2],
      [4, 2],
    ],
    minCols: 2,
  },
];

export const OFFICE_WIDGET_META_BY_ID: ReadonlyMap<string, BentoWidgetMeta> =
  new Map(OFFICE_WIDGET_CATALOG.map((widget) => [widget.id, widget]));

export const OFFICE_MIN_COLS_BY_WIDGET_ID: ReadonlyMap<string, number> =
  new Map(OFFICE_WIDGET_CATALOG.map((widget) => [widget.id, widget.minCols]));

export const DEFAULT_OFFICE_PLACEMENTS_MD8: readonly BentoTilePlacement[] = [
  { id: "tile-office-orchestrator", widgetId: "office-orchestrator", w: 4, h: 2, order: 0 },
  { id: "tile-office-projects", widgetId: "office-projects", w: 4, h: 2, order: 1 },
  { id: "tile-office-pulse", widgetId: "office-pulse", w: 4, h: 2, order: 2 },
  { id: "tile-office-recent", widgetId: "office-recent", w: 4, h: 2, order: 3 },
  { id: "tile-office-plugins", widgetId: "office-plugins", w: 4, h: 1, order: 4 },
  {
    id: "tile-office-quick-actions",
    widgetId: "office-quick-actions",
    w: 4,
    h: 1,
    order: 5,
  },
];

export const DEFAULT_OFFICE_PLACEMENTS_SM6: readonly BentoTilePlacement[] = [
  { id: "tile-office-orchestrator", widgetId: "office-orchestrator", w: 3, h: 2, order: 0 },
  { id: "tile-office-projects", widgetId: "office-projects", w: 3, h: 2, order: 1 },
  { id: "tile-office-pulse", widgetId: "office-pulse", w: 3, h: 2, order: 2 },
  { id: "tile-office-recent", widgetId: "office-recent", w: 3, h: 2, order: 3 },
  { id: "tile-office-plugins", widgetId: "office-plugins", w: 3, h: 1, order: 4 },
  {
    id: "tile-office-quick-actions",
    widgetId: "office-quick-actions",
    w: 3,
    h: 1,
    order: 5,
  },
];

export const DEFAULT_OFFICE_PLACEMENTS_LG10: readonly BentoTilePlacement[] = [
  { id: "tile-office-orchestrator", widgetId: "office-orchestrator", w: 4, h: 2, order: 0 },
  { id: "tile-office-projects", widgetId: "office-projects", w: 6, h: 2, order: 1 },
  { id: "tile-office-pulse", widgetId: "office-pulse", w: 5, h: 2, order: 2 },
  { id: "tile-office-recent", widgetId: "office-recent", w: 5, h: 2, order: 3 },
  { id: "tile-office-plugins", widgetId: "office-plugins", w: 6, h: 1, order: 4 },
  {
    id: "tile-office-quick-actions",
    widgetId: "office-quick-actions",
    w: 4,
    h: 1,
    order: 5,
  },
];

export const DEFAULT_OFFICE_PLACEMENTS_XL12: readonly BentoTilePlacement[] = [
  { id: "tile-office-orchestrator", widgetId: "office-orchestrator", w: 4, h: 2, order: 0 },
  { id: "tile-office-projects", widgetId: "office-projects", w: 4, h: 2, order: 1 },
  { id: "tile-office-pulse", widgetId: "office-pulse", w: 4, h: 2, order: 2 },
  { id: "tile-office-recent", widgetId: "office-recent", w: 6, h: 2, order: 3 },
  { id: "tile-office-plugins", widgetId: "office-plugins", w: 6, h: 1, order: 4 },
  {
    id: "tile-office-quick-actions",
    widgetId: "office-quick-actions",
    w: 6,
    h: 1,
    order: 5,
  },
];

export const DEFAULT_OFFICE_TIER_LAYOUTS: BentoTierLayouts = {
  xs4: DEFAULT_OFFICE_PLACEMENTS_MD8.map((p) => ({ ...p })),
  sm6: DEFAULT_OFFICE_PLACEMENTS_SM6.map((p) => ({ ...p })),
  md8: DEFAULT_OFFICE_PLACEMENTS_MD8.map((p) => ({ ...p })),
  lg10: DEFAULT_OFFICE_PLACEMENTS_LG10.map((p) => ({ ...p })),
  xl12: DEFAULT_OFFICE_PLACEMENTS_XL12.map((p) => ({ ...p })),
};
