import { createElement, useMemo } from "react";
import {
  AutoAdaptedPluginBentoWidgetBody,
  ExplicitPluginBentoWidgetBody,
} from "@/components/bento/PluginBentoWidgetBody";
import { getPluginDisplayName } from "@/lib/plugin-logos";
import {
  usePluginSlots,
  type PluginBentoWidgetSlot,
  type PluginNavPanelSlot,
} from "@/lib/plugin-slots";
import { getPluginPanelRoutePath } from "@/lib/route-paths";
import type {
  BentoScope,
  BentoWidgetDefinition,
  BentoWidgetSize,
} from "./types";

export interface PluginBentoWidgetContext {
  projectId?: string;
  threadId?: string;
}

const DEFAULT_EXPLICIT_WIDGET_SIZES: readonly BentoWidgetSize[] = [
  [2, 1],
  [3, 1],
  [4, 1],
  [3, 2],
  [4, 2],
];

const DEFAULT_AUTO_ADAPTED_WIDGET_SIZES: readonly BentoWidgetSize[] = [
  [2, 1],
  [3, 1],
  [4, 1],
  [3, 2],
];

export function resolvePluginWidgetOpenTarget(
  pluginId: string,
  openTarget?: string,
): string | undefined {
  if (!openTarget || openTarget.trim().length === 0) return undefined;
  const trimmed = openTarget.trim();
  if (trimmed.startsWith("/")) return trimmed;
  return getPluginPanelRoutePath({ pluginId, path: trimmed });
}

export function buildPluginBentoWidgets({
  scope,
  context,
  bentoWidgets,
  navPanels,
}: {
  scope: BentoScope;
  context?: PluginBentoWidgetContext;
  bentoWidgets: readonly PluginBentoWidgetSlot[];
  navPanels: readonly PluginNavPanelSlot[];
}): BentoWidgetDefinition[] {
  const result: BentoWidgetDefinition[] = [];
  const explicitPluginIds = new Set<string>();

  for (const slot of bentoWidgets) {
    if (!slot.scopes.includes(scope)) continue;
    if (
      scope === "project" &&
      slot.projectIds !== undefined &&
      slot.projectIds.length > 0 &&
      (context?.projectId === undefined ||
        !slot.projectIds.includes(context.projectId))
    ) {
      continue;
    }
    explicitPluginIds.add(slot.pluginId);
    const pluginName = getPluginDisplayName(slot.pluginId);
    const openTarget = resolvePluginWidgetOpenTarget(
      slot.pluginId,
      slot.openTarget,
    );
    const sizes =
      slot.sizes && slot.sizes.length > 0
        ? slot.sizes
        : DEFAULT_EXPLICIT_WIDGET_SIZES;

    result.push({
      id: `plugin:${slot.pluginId}:${slot.id}`,
      pluginId: slot.pluginId,
      title: slot.title,
      description: slot.description ?? `Виджет плагина ${pluginName}`,
      icon: slot.icon ?? "Plug02",
      scopes: slot.scopes,
      sizes,
      minCols: slot.minCols ?? 2,
      minRows: slot.minRows ?? 1,
      mobilePriority: slot.mobilePriority ?? 2,
      ...(slot.mobileSize !== undefined ? { mobileSize: slot.mobileSize } : {}),
      ...(slot.projectIds !== undefined ? { projectIds: slot.projectIds } : {}),
      ...(openTarget !== undefined ? { openTarget } : {}),
      render: (ctx) =>
        createElement(ExplicitPluginBentoWidgetBody, {
          slot,
          scope,
          projectId: context?.projectId,
          threadId: context?.threadId,
          tileId: ctx.tileId,
          width: ctx.w,
          height: ctx.h,
        }),
    });
  }

  for (const panel of navPanels) {
    if (panel.experimental_hideFromNavigation === true) continue;
    if (explicitPluginIds.has(panel.pluginId)) continue;
    const openTarget = getPluginPanelRoutePath({
      pluginId: panel.pluginId,
      path: panel.path,
    });
    const pluginName = getPluginDisplayName(panel.pluginId);

    result.push({
      id: `plugin-auto:${panel.pluginId}:${panel.id}`,
      pluginId: panel.pluginId,
      title: panel.title,
      description: `Вкладка плагина ${pluginName}`,
      icon: panel.icon,
      scopes: ["office", "project", "session"],
      sizes: DEFAULT_AUTO_ADAPTED_WIDGET_SIZES,
      minCols: 2,
      minRows: 1,
      mobilePriority: 3,
      mobileSize: [2, 1],
      openTarget,
      render: (ctx) =>
        createElement(AutoAdaptedPluginBentoWidgetBody, {
          pluginId: panel.pluginId,
          panelTitle: panel.title,
          panelIcon: panel.icon,
          openTarget,
          height: ctx.h,
        }),
    });
  }

  return result;
}

export function usePluginBentoWidgets(
  scope: BentoScope,
  context?: PluginBentoWidgetContext,
): readonly BentoWidgetDefinition[] {
  const { bentoWidgets, navPanels } = usePluginSlots();
  const projectId = context?.projectId;
  const threadId = context?.threadId;

  return useMemo(
    () =>
      buildPluginBentoWidgets({
        scope,
        context: {
          ...(projectId !== undefined ? { projectId } : {}),
          ...(threadId !== undefined ? { threadId } : {}),
        },
        bentoWidgets,
        navPanels,
      }),
    [bentoWidgets, navPanels, projectId, scope, threadId],
  );
}
