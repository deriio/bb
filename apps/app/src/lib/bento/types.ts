import type { ReactNode } from "react";
import type {
  BentoDeviceLayoutsMap,
  BentoDeviceProfile,
  BentoLayoutState,
  BentoLegacyTier,
  BentoMobilePriority,
  BentoProjectPresetId,
  BentoScope,
  BentoScopeLayouts,
  BentoTilePlacement,
  BentoWidgetCatalogMeta,
  BentoWidgetSize,
  HydratedBentoTilePlacement,
} from "@bb/domain/bento";

export type {
  BentoDeviceLayoutsMap,
  BentoDeviceProfile,
  BentoLayoutState,
  BentoLegacyTier,
  BentoMobilePriority,
  BentoProjectPresetId,
  BentoScope,
  BentoScopeLayouts,
  BentoTilePlacement,
  BentoWidgetSize,
  HydratedBentoTilePlacement,
};

export type BentoWidgetMeta = BentoWidgetCatalogMeta;

export interface BentoWidgetRenderContext {
  scope: BentoScope;
  scopeKey: string;
  tileId: string;
  w: number;
  h: number;
  isEditMode: boolean;
}

export interface BentoWidgetDefinition extends BentoWidgetMeta {
  render: (ctx: BentoWidgetRenderContext) => ReactNode;
}
