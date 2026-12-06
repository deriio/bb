import type {
  BentoTierLayouts,
  BentoTilePlacement,
  BentoWidgetMeta,
} from "./types";

export function getProjectScopeKey(projectId: string): string {
  return `project:${projectId}`;
}

export const PROJECT_WIDGET_CATALOG: readonly BentoWidgetMeta[] = [
  {
    id: "project-anchor",
    title: "Якорь проекта",
    description: "Цель, текущая фаза и быстрый доступ к .bb/plan.md и .bb/decisions.md",
    icon: "Compass",
    scopes: ["project"],
    sizes: [
      [4, 2],
      [3, 2],
      [5, 2],
      [6, 2],
      [4, 3],
    ],
    minCols: 3,
    minRows: 2,
  },
  {
    id: "project-orchestrator",
    title: "Оркестратор проекта",
    description: "AI-оркестратор сессий и задач этого проекта",
    icon: "Bot",
    scopes: ["project"],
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
    id: "project-sessions",
    title: "Сессии проекта",
    description: "Активные треды проекта, статусы и быстрый запуск",
    icon: "MessageSquare",
    scopes: ["project"],
    sizes: [
      [4, 2],
      [3, 2],
      [2, 2],
      [5, 2],
      [6, 2],
      [4, 3],
      [3, 3],
      [2, 3],
    ],
    minCols: 2,
    minRows: 2,
  },
  {
    id: "project-pulse",
    title: "Пульс проекта",
    description: "Ожидающие ответа и непрочитанные треды этого проекта",
    icon: "BellDot",
    scopes: ["project"],
    sizes: [
      [4, 2],
      [3, 2],
      [2, 2],
      [5, 2],
      [6, 2],
      [4, 3],
      [3, 3],
      [2, 3],
    ],
    minCols: 2,
    minRows: 2,
  },
  {
    id: "project-plugins",
    title: "Плагины проекта",
    description: "Установленные панели и инструменты плагинов",
    icon: "Plug02",
    scopes: ["project"],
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
    id: "project-quick-actions",
    title: "Быстрые действия",
    description: "Новая сессия, команды, настройки проекта и возврат в Офис",
    icon: "Zap",
    scopes: ["project"],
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
    id: "project-media-cover",
    title: "Обложка / Медиа",
    description: "Безрамочное фото, GIF или видео на всю плитку",
    icon: "Image",
    scopes: ["project"],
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
    id: "project-notes",
    title: "Заметки проекта",
    description: "Чеклист, идеи и ссылки внутри проекта",
    icon: "FileText",
    scopes: ["project"],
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
];

export const PROJECT_WIDGET_META_BY_ID: ReadonlyMap<string, BentoWidgetMeta> =
  new Map(PROJECT_WIDGET_CATALOG.map((widget) => [widget.id, widget]));

export const PROJECT_MIN_COLS_BY_WIDGET_ID: ReadonlyMap<string, number> =
  new Map(PROJECT_WIDGET_CATALOG.map((widget) => [widget.id, widget.minCols]));

export const DEFAULT_PROJECT_PLACEMENTS_MD8: readonly BentoTilePlacement[] = [
  { id: "tile-project-orchestrator", widgetId: "project-orchestrator", w: 4, h: 2, order: 0 },
  { id: "tile-project-anchor", widgetId: "project-anchor", w: 4, h: 2, order: 1 },
  { id: "tile-project-sessions", widgetId: "project-sessions", w: 4, h: 2, order: 2 },
  { id: "tile-project-pulse", widgetId: "project-pulse", w: 4, h: 2, order: 3 },
  { id: "tile-project-plugins", widgetId: "project-plugins", w: 4, h: 1, order: 4 },
  {
    id: "tile-project-quick-actions",
    widgetId: "project-quick-actions",
    w: 4,
    h: 1,
    order: 5,
  },
];

export const DEFAULT_PROJECT_PLACEMENTS_SM6: readonly BentoTilePlacement[] = [
  { id: "tile-project-orchestrator", widgetId: "project-orchestrator", w: 3, h: 2, order: 0 },
  { id: "tile-project-anchor", widgetId: "project-anchor", w: 3, h: 2, order: 1 },
  { id: "tile-project-sessions", widgetId: "project-sessions", w: 3, h: 2, order: 2 },
  { id: "tile-project-pulse", widgetId: "project-pulse", w: 3, h: 2, order: 3 },
  { id: "tile-project-plugins", widgetId: "project-plugins", w: 3, h: 1, order: 4 },
  {
    id: "tile-project-quick-actions",
    widgetId: "project-quick-actions",
    w: 3,
    h: 1,
    order: 5,
  },
];

export const DEFAULT_PROJECT_PLACEMENTS_LG10: readonly BentoTilePlacement[] = [
  { id: "tile-project-orchestrator", widgetId: "project-orchestrator", w: 4, h: 2, order: 0 },
  { id: "tile-project-anchor", widgetId: "project-anchor", w: 3, h: 2, order: 1 },
  { id: "tile-project-sessions", widgetId: "project-sessions", w: 3, h: 2, order: 2 },
  { id: "tile-project-pulse", widgetId: "project-pulse", w: 4, h: 2, order: 3 },
  { id: "tile-project-plugins", widgetId: "project-plugins", w: 6, h: 1, order: 4 },
  {
    id: "tile-project-quick-actions",
    widgetId: "project-quick-actions",
    w: 4,
    h: 1,
    order: 5,
  },
];

export const DEFAULT_PROJECT_PLACEMENTS_XL12: readonly BentoTilePlacement[] = [
  { id: "tile-project-orchestrator", widgetId: "project-orchestrator", w: 4, h: 2, order: 0 },
  { id: "tile-project-anchor", widgetId: "project-anchor", w: 4, h: 2, order: 1 },
  { id: "tile-project-sessions", widgetId: "project-sessions", w: 4, h: 2, order: 2 },
  { id: "tile-project-pulse", widgetId: "project-pulse", w: 4, h: 2, order: 3 },
  { id: "tile-project-plugins", widgetId: "project-plugins", w: 4, h: 2, order: 4 },
  {
    id: "tile-project-quick-actions",
    widgetId: "project-quick-actions",
    w: 4,
    h: 2,
    order: 5,
  },
];

export const DEFAULT_PROJECT_TIER_LAYOUTS: BentoTierLayouts = {
  xs4: DEFAULT_PROJECT_PLACEMENTS_MD8.map((p) => ({ ...p })),
  sm6: DEFAULT_PROJECT_PLACEMENTS_SM6.map((p) => ({ ...p })),
  md8: DEFAULT_PROJECT_PLACEMENTS_MD8.map((p) => ({ ...p })),
  lg10: DEFAULT_PROJECT_PLACEMENTS_LG10.map((p) => ({ ...p })),
  xl12: DEFAULT_PROJECT_PLACEMENTS_XL12.map((p) => ({ ...p })),
};
