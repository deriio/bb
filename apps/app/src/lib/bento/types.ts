import type { ReactNode } from "react";

export type BentoScope = "office" | "project" | "session";

export type BentoTier = "xs4" | "sm6" | "md8" | "lg10" | "xl12";

export type BentoWidgetSize = readonly [number, number];

export interface BentoTilePlacement {
  id: string;
  widgetId: string;
  x?: number;
  y?: number;
  w: number;
  h: number;
  order: number;
}

export type BentoTierLayouts = Partial<Record<BentoTier, BentoTilePlacement[]>>;

export type BentoLayoutState = Record<string, BentoTierLayouts>;

export interface BentoWidgetRenderContext {
  scope: BentoScope;
  scopeKey: string;
  tileId: string;
  w: number;
  h: number;
  isEditMode: boolean;
}

export interface BentoWidgetMeta {
  id: string;
  pluginId?: string;
  title: string;
  description?: string;
  icon: string;
  scopes: readonly BentoScope[];
  sizes: readonly BentoWidgetSize[];
  minCols: number;
  minRows?: number;
  openTarget?: string;
  frameless?: boolean;
  allowMultiple?: boolean;
}

export interface BentoWidgetDefinition extends BentoWidgetMeta {
  render: (ctx: BentoWidgetRenderContext) => ReactNode;
}
