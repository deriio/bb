import {
  autoLayoutMobileByPriority,
  autoLayoutPlacements,
  clampPlacementsForCols,
  clampTileCols,
  clampTileRows,
  clampTileX,
  clampTileY,
  hydratePlacements2D,
  sortPlacements,
} from "./grid-math.js";
import {
  getColsForDevice,
  type BentoDeviceLayoutsMap,
  type BentoDeviceProfile,
  type BentoLayoutState,
  type BentoScopeLayouts,
  type BentoTilePlacement,
  type BentoWidgetSizingMeta,
  type HydratedBentoTilePlacement,
} from "./types.js";

function scalePlacementsWidth(
  placements: readonly BentoTilePlacement[],
  fromCols: number,
  toCols: number,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
): BentoTilePlacement[] {
  const safeFrom = Math.max(1, fromCols);
  const safeTo = Math.max(1, toCols);
  return sortPlacements(placements).map((placement) => {
    const meta = widgetsById.get(placement.widgetId);
    const minCols = Math.min(meta?.minCols ?? 1, safeTo);
    const minRows = meta?.minRows ?? 1;
    const scaledW = clampTileCols(
      Math.round((placement.w * safeTo) / safeFrom),
      safeTo,
      minCols,
    );
    return {
      ...placement,
      x: undefined,
      y: undefined,
      w: scaledW,
      h: clampTileRows(placement.h, minRows),
    };
  });
}

function asSizingMap(
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
): ReadonlyMap<string, Pick<BentoWidgetSizingMeta, "minCols" | "minRows">> {
  const map = new Map<
    string,
    Pick<BentoWidgetSizingMeta, "minCols" | "minRows">
  >();
  for (const [id, meta] of widgetsById) {
    map.set(id, {
      minCols: meta.minCols ?? 1,
      minRows: meta.minRows ?? 1,
    });
  }
  return map;
}

function nonEmpty(
  value: readonly BentoTilePlacement[] | undefined,
): readonly BentoTilePlacement[] | undefined {
  return value && value.length > 0 ? value : undefined;
}

export function deriveDevicePlacementsFromSource(
  sourcePlacements: readonly BentoTilePlacement[],
  sourceCols: number,
  targetDevice: BentoDeviceProfile,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
): HydratedBentoTilePlacement[] {
  if (sourcePlacements.length === 0) return [];
  if (targetDevice === "mobile") {
    const mobileCandidates = sortPlacements(sourcePlacements).filter(
      (placement) =>
        widgetsById.get(placement.widgetId)?.mobilePriority !== "hidden",
    );
    const listToPack =
      mobileCandidates.length > 0
        ? mobileCandidates
        : sortPlacements(sourcePlacements);
    return autoLayoutMobileByPriority(listToPack, widgetsById, {
      byPriority: true,
      preserveSizes: false,
    });
  }

  const targetCols = getColsForDevice(targetDevice);
  const scaled = scalePlacementsWidth(
    sourcePlacements,
    sourceCols,
    targetCols,
    widgetsById,
  );
  return autoLayoutPlacements(scaled, asSizingMap(widgetsById), targetCols);
}

export function normalizeScopeDeviceLayouts(
  rawScope: BentoScopeLayouts | undefined,
  defaultLayouts: BentoDeviceLayoutsMap,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
): BentoDeviceLayoutsMap {
  if (!rawScope) {
    return {
      mobile: clampPlacementsForCols(defaultLayouts.mobile, 2, asSizingMap(widgetsById)),
      tablet: clampPlacementsForCols(defaultLayouts.tablet, 6, asSizingMap(widgetsById)),
      desktop: clampPlacementsForCols(defaultLayouts.desktop, 8, asSizingMap(widgetsById)),
    };
  }

  const sizing = asSizingMap(widgetsById);
  const hasExplicitDesktop = Array.isArray(rawScope.desktop);
  const hasExplicitTablet = Array.isArray(rawScope.tablet);
  const hasExplicitMobile = Array.isArray(rawScope.mobile);
  const legacyMd8 = nonEmpty(rawScope.md8);
  const legacyLg10 = nonEmpty(rawScope.lg10);
  const legacyXl12 = nonEmpty(rawScope.xl12);
  const legacySm6 = nonEmpty(rawScope.sm6);
  const legacyXs4 = nonEmpty(rawScope.xs4);

  const hasAny =
    hasExplicitDesktop ||
    hasExplicitTablet ||
    hasExplicitMobile ||
    Boolean(legacyMd8 ?? legacyLg10 ?? legacyXl12 ?? legacySm6 ?? legacyXs4);

  if (!hasAny) {
    return {
      mobile: clampPlacementsForCols(defaultLayouts.mobile, 2, sizing),
      tablet: clampPlacementsForCols(defaultLayouts.tablet, 6, sizing),
      desktop: clampPlacementsForCols(defaultLayouts.desktop, 8, sizing),
    };
  }

  const nonEmptyTablet = nonEmpty(rawScope.tablet);
  const nonEmptyMobile = nonEmpty(rawScope.mobile);

  let desktop: HydratedBentoTilePlacement[];
  if (hasExplicitDesktop) {
    desktop = clampPlacementsForCols(rawScope.desktop!, 8, sizing);
  } else if (legacyMd8) {
    desktop = clampPlacementsForCols(legacyMd8, 8, sizing);
  } else if (legacyLg10) {
    desktop = deriveDevicePlacementsFromSource(legacyLg10, 10, "desktop", widgetsById);
  } else if (legacyXl12) {
    desktop = deriveDevicePlacementsFromSource(legacyXl12, 12, "desktop", widgetsById);
  } else if (nonEmptyTablet) {
    desktop = deriveDevicePlacementsFromSource(nonEmptyTablet, 6, "desktop", widgetsById);
  } else if (legacySm6) {
    desktop = deriveDevicePlacementsFromSource(legacySm6, 6, "desktop", widgetsById);
  } else if (nonEmptyMobile) {
    desktop = deriveDevicePlacementsFromSource(nonEmptyMobile, 2, "desktop", widgetsById);
  } else if (legacyXs4) {
    desktop = deriveDevicePlacementsFromSource(legacyXs4, 4, "desktop", widgetsById);
  } else {
    desktop = [];
  }

  let tablet: HydratedBentoTilePlacement[];
  if (hasExplicitTablet) {
    tablet = clampPlacementsForCols(rawScope.tablet!, 6, sizing);
  } else if (legacySm6) {
    tablet = clampPlacementsForCols(legacySm6, 6, sizing);
  } else {
    tablet = deriveDevicePlacementsFromSource(desktop, 8, "tablet", widgetsById);
  }

  let mobile: HydratedBentoTilePlacement[];
  if (hasExplicitMobile) {
    mobile = clampPlacementsForCols(rawScope.mobile!, 2, sizing);
  } else if (legacyXs4) {
    const migratedFromXs4 = sortPlacements(legacyXs4).map((placement) => ({
      ...placement,
      x: undefined,
      y: undefined,
      w: clampTileCols(Math.round(placement.w / 2), 2, 1),
      h: clampTileRows(
        placement.h,
        widgetsById.get(placement.widgetId)?.minRows ?? 1,
      ),
    }));
    mobile = autoLayoutMobileByPriority(migratedFromXs4, widgetsById, {
      byPriority: false,
      preserveSizes: true,
    });
  } else {
    mobile = deriveDevicePlacementsFromSource(desktop, 8, "mobile", widgetsById);
  }

  return { mobile, tablet, desktop };
}

export function addWidgetToScopeLayouts(
  currentScope: BentoScopeLayouts | undefined,
  defaultLayouts: BentoDeviceLayoutsMap,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
  widgetId: string,
  options?: {
    device?: BentoDeviceProfile | "all";
    w?: number;
    h?: number;
    x?: number;
    y?: number;
    tileId?: string;
  },
): BentoScopeLayouts {
  const normalized = normalizeScopeDeviceLayouts(
    currentScope,
    defaultLayouts,
    widgetsById,
  );
  const targetDevice = options?.device ?? "all";
  const meta = widgetsById.get(widgetId);
  const allowMultiple = meta?.allowMultiple === true;
  const defaultSize = meta?.sizes?.[0] ?? [4, 2];
  const minCols = meta?.minCols ?? 2;
  const minRows = meta?.minRows ?? 1;
  const baseTileId =
    options?.tileId ??
    `tile-${widgetId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

  const devicesToUpdate: BentoDeviceProfile[] =
    targetDevice === "all" ? ["desktop", "tablet", "mobile"] : [targetDevice];

  const nextScope: BentoDeviceLayoutsMap = {
    mobile: [...normalized.mobile],
    tablet: [...normalized.tablet],
    desktop: [...normalized.desktop],
  };

  for (const device of devicesToUpdate) {
    const currentList = nextScope[device];
    if (
      !allowMultiple &&
      currentList.some((placement) => placement.widgetId === widgetId)
    ) {
      continue;
    }

    if (targetDevice === "all" && device === "mobile" && meta?.mobilePriority === "hidden") {
      continue;
    }

    const cols = getColsForDevice(device);
    const tileId =
      targetDevice === "all" ? baseTileId : `${baseTileId}-${device}`;
    const isSingleTarget = targetDevice !== "all";

    if (device === "mobile") {
      const targetW =
        isSingleTarget && options?.w !== undefined
          ? clampTileCols(options.w, 2, 1)
          : meta?.mobileSize
            ? clampTileCols(meta.mobileSize[0], 2, 1)
            : 2;
      const targetH =
        options?.h !== undefined
          ? clampTileRows(options.h, minRows)
          : meta?.mobileSize
            ? clampTileRows(meta.mobileSize[1], minRows)
            : clampTileRows(defaultSize[1], minRows);

      if (isSingleTarget && options?.x !== undefined && options?.y !== undefined) {
        nextScope.mobile = hydratePlacements2D(
          [
            ...currentList,
            {
              id: tileId,
              widgetId,
              x: clampTileX(options.x, targetW, 2),
              y: clampTileY(options.y),
              w: targetW,
              h: targetH,
              order: currentList.length,
            },
          ],
          2,
        );
      } else {
        nextScope.mobile = autoLayoutMobileByPriority(
          [
            ...currentList,
            {
              id: tileId,
              widgetId,
              w: targetW,
              h: targetH,
              order: currentList.length,
            },
          ],
          widgetsById,
          { byPriority: true, preserveSizes: true },
        );
      }
      continue;
    }

    const applyExplicitCoords = isSingleTarget || device === "desktop";
    const preferredW =
      options?.w !== undefined
        ? !isSingleTarget && device === "tablet"
          ? Math.round((options.w * 6) / 8)
          : options.w
        : device === "tablet"
          ? Math.round((defaultSize[0] * 6) / 8)
          : defaultSize[0];
    const targetW = clampTileCols(preferredW, cols, Math.min(minCols, cols));
    const targetH = clampTileRows(options?.h ?? defaultSize[1], minRows);
    nextScope[device] = hydratePlacements2D(
      [
        ...currentList,
        {
          id: tileId,
          widgetId,
          ...(applyExplicitCoords && options?.x !== undefined
            ? { x: clampTileX(options.x, targetW, cols) }
            : {}),
          ...(applyExplicitCoords && options?.y !== undefined
            ? { y: clampTileY(options.y) }
            : {}),
          w: targetW,
          h: targetH,
          order: currentList.length,
        },
      ],
      cols,
    );
  }

  return nextScope;
}

export function removeTileFromScopeLayouts(
  currentScope: BentoScopeLayouts | undefined,
  defaultLayouts: BentoDeviceLayoutsMap,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
  target: { tileId?: string; widgetId?: string },
  device: BentoDeviceProfile | "all",
): BentoScopeLayouts {
  const normalized = normalizeScopeDeviceLayouts(
    currentScope,
    defaultLayouts,
    widgetsById,
  );
  const devices: BentoDeviceProfile[] =
    device === "all" ? ["desktop", "tablet", "mobile"] : [device];
  const nextScope: BentoDeviceLayoutsMap = {
    mobile: [...normalized.mobile],
    tablet: [...normalized.tablet],
    desktop: [...normalized.desktop],
  };

  for (const dev of devices) {
    nextScope[dev] = nextScope[dev]
      .filter((placement) => {
        if (target.tileId !== undefined && placement.id === target.tileId) {
          return false;
        }
        if (target.widgetId !== undefined && placement.widgetId === target.widgetId) {
          return false;
        }
        return true;
      })
      .map((placement, index) => ({ ...placement, order: index }));
  }

  return nextScope;
}

export function updateSingleDevicePlacements(
  state: BentoLayoutState,
  scopeKey: string,
  defaultLayouts: BentoDeviceLayoutsMap,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
  device: BentoDeviceProfile,
  nextPlacements: BentoTilePlacement[],
): BentoLayoutState {
  const normalized = normalizeScopeDeviceLayouts(
    state[scopeKey],
    defaultLayouts,
    widgetsById,
  );
  const cols = getColsForDevice(device);
  const hydrated = hydratePlacements2D(
    nextPlacements.map((placement, index) => ({
      ...placement,
      order: index,
    })),
    cols,
  );
  return {
    ...state,
    [scopeKey]: {
      mobile: normalized.mobile,
      tablet: normalized.tablet,
      desktop: normalized.desktop,
      [device]: hydrated,
    },
  };
}
