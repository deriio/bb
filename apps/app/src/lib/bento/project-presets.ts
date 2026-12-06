import type { IconName } from "@bb/shared-ui/icon";
import {
  clampTileCols,
  clampTileRows,
  getColsForTier,
  hydratePlacements2D,
} from "./grid-math";
import { PROJECT_WIDGET_META_BY_ID } from "./project-catalog";
import type {
  BentoTier,
  BentoTilePlacement,
  BentoWidgetMeta,
} from "./types";

export type ProjectPresetId = "code" | "ops" | "studio" | "hybrid";

export interface ProjectPresetTileSpec {
  widgetId: string;
  wMd8: number;
  h: number;
}

export interface ProjectWorkspacePreset {
  id: ProjectPresetId;
  label: string;
  description: string;
  icon: IconName;
  tiles: readonly ProjectPresetTileSpec[];
}

export const PROJECT_WORKSPACE_PRESETS: readonly ProjectWorkspacePreset[] = [
  {
    id: "code",
    label: "Код",
    description: "Оркестратор, сессии, пульс и плагины для разработки",
    icon: "Code",
    tiles: [
      { widgetId: "project-orchestrator", wMd8: 4, h: 2 },
      { widgetId: "project-sessions", wMd8: 4, h: 2 },
      { widgetId: "project-pulse", wMd8: 4, h: 2 },
      { widgetId: "project-plugins", wMd8: 4, h: 1 },
      { widgetId: "project-quick-actions", wMd8: 4, h: 1 },
    ],
  },
  {
    id: "ops",
    label: "Дело",
    description: "Фокус на координации, оркестраторе и входящем пульсе",
    icon: "Zap",
    tiles: [
      { widgetId: "project-orchestrator", wMd8: 5, h: 2 },
      { widgetId: "project-pulse", wMd8: 3, h: 2 },
      { widgetId: "project-sessions", wMd8: 5, h: 2 },
      { widgetId: "project-quick-actions", wMd8: 3, h: 2 },
    ],
  },
  {
    id: "studio",
    label: "Студия",
    description: "Крупные сессии и инструменты плагинов для креатива",
    icon: "Palette",
    tiles: [
      { widgetId: "project-sessions", wMd8: 5, h: 2 },
      { widgetId: "project-orchestrator", wMd8: 3, h: 2 },
      { widgetId: "project-plugins", wMd8: 5, h: 2 },
      { widgetId: "project-quick-actions", wMd8: 3, h: 2 },
    ],
  },
  {
    id: "hybrid",
    label: "Гибрид",
    description: "Полный кабинет: оркестратор, сессии, пульс, плагины и действия",
    icon: "Layers",
    tiles: [
      { widgetId: "project-orchestrator", wMd8: 4, h: 2 },
      { widgetId: "project-sessions", wMd8: 4, h: 2 },
      { widgetId: "project-plugins", wMd8: 4, h: 2 },
      { widgetId: "project-pulse", wMd8: 4, h: 2 },
      { widgetId: "project-quick-actions", wMd8: 4, h: 1 },
    ],
  },
];

export function resolveProjectPreset(
  presetId: ProjectPresetId,
): ProjectWorkspacePreset {
  return (
    PROJECT_WORKSPACE_PRESETS.find((preset) => preset.id === presetId) ??
    PROJECT_WORKSPACE_PRESETS[0]!
  );
}

export function buildProjectPresetPlacements(
  presetId: ProjectPresetId,
  tier: BentoTier,
  widgetsById: ReadonlyMap<string, BentoWidgetMeta> = PROJECT_WIDGET_META_BY_ID,
): BentoTilePlacement[] {
  const preset = resolveProjectPreset(presetId);
  const tierCols = getColsForTier(tier);
  const scale = tierCols / 8;

  const raw: BentoTilePlacement[] = [];
  for (const spec of preset.tiles) {
    const meta = widgetsById.get(spec.widgetId);
    if (!meta) continue;
    const scaledCols = Math.round(spec.wMd8 * scale);
    raw.push({
      id: `tile-${preset.id}-${spec.widgetId}`,
      widgetId: spec.widgetId,
      w: clampTileCols(scaledCols, tierCols, meta.minCols),
      h: clampTileRows(spec.h, meta.minRows ?? 1),
      order: raw.length,
    });
  }

  return hydratePlacements2D(raw, tierCols);
}
