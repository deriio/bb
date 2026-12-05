import type {
  BentoTier,
  BentoTierLayouts,
  BentoTilePlacement,
  BentoWidgetMeta,
  BentoWidgetSize,
} from "./types";

export const BENTO_TIERS: readonly BentoTier[] = [
  "xs4",
  "sm6",
  "md8",
  "lg10",
  "xl12",
];

export const BENTO_TIER_COLS: Readonly<Record<BentoTier, number>> = {
  xs4: 4,
  sm6: 6,
  md8: 8,
  lg10: 10,
  xl12: 12,
};

export interface HydratedBentoTilePlacement extends BentoTilePlacement {
  x: number;
  y: number;
}

export function getTierForWidth(width: number): BentoTier {
  if (!Number.isFinite(width) || width < 900) return "xs4";
  if (width < 1280) return "sm6";
  if (width < 1680) return "md8";
  if (width < 2200) return "lg10";
  return "xl12";
}

export function getColsForTier(tier: BentoTier): number {
  return BENTO_TIER_COLS[tier];
}

export function getGapForTier(tier: BentoTier): number {
  return tier === "xs4" ? 10 : 12;
}

export function clampTileCols(
  w: number,
  tierCols: number,
  minCols = 1,
): number {
  const safeTierCols = Math.max(1, Math.floor(tierCols));
  const safeMin = Math.max(1, Math.min(Math.floor(minCols), safeTierCols));
  const safeW = Number.isFinite(w) ? Math.floor(w) : safeMin;
  return Math.min(safeTierCols, Math.max(safeMin, safeW));
}

export function clampTileRows(h: number, minRows = 1): number {
  const safeMin = Math.max(1, Math.floor(minRows));
  const safeH = Number.isFinite(h) ? Math.floor(h) : safeMin;
  return Math.max(safeMin, safeH);
}

export function clampTileX(x: number, w: number, tierCols: number): number {
  const safeTierCols = Math.max(1, Math.floor(tierCols));
  const maxX = Math.max(1, safeTierCols - Math.max(1, Math.floor(w)) + 1);
  const safeX = Number.isFinite(x) ? Math.floor(x) : 1;
  return Math.min(maxX, Math.max(1, safeX));
}

export function clampTileY(y: number): number {
  const safeY = Number.isFinite(y) ? Math.floor(y) : 1;
  return Math.max(1, safeY);
}

export function sortPlacements(
  placements: readonly BentoTilePlacement[],
): BentoTilePlacement[] {
  return [...placements]
    .sort((left, right) => left.order - right.order)
    .map((placement, index) => ({ ...placement, order: index }));
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function findFirstAvailableCell(
  w: number,
  h: number,
  tierCols: number,
  placed: readonly HydratedBentoTilePlacement[],
): { x: number; y: number } {
  const maxX = Math.max(1, tierCols - w + 1);
  let y = 1;
  while (true) {
    for (let x = 1; x <= maxX; x += 1) {
      const candidate = { x, y, w, h };
      if (!placed.some((other) => rectsOverlap(candidate, other))) {
        return { x, y };
      }
    }
    y += 1;
  }
}

function pushDownToResolveCollisions(
  candidate: HydratedBentoTilePlacement,
  fixed: readonly HydratedBentoTilePlacement[],
): HydratedBentoTilePlacement {
  let currentY = candidate.y;
  while (true) {
    const rect = { x: candidate.x, y: currentY, w: candidate.w, h: candidate.h };
    let nextPushY: number | null = null;
    for (const blocker of fixed) {
      if (rectsOverlap(rect, blocker)) {
        const pushY = blocker.y + blocker.h;
        if (nextPushY === null || pushY > nextPushY) {
          nextPushY = pushY;
        }
      }
    }
    if (nextPushY === null) {
      return currentY === candidate.y
        ? candidate
        : { ...candidate, y: currentY };
    }
    currentY = nextPushY;
  }
}

function hasValidCoordinates(
  placement: BentoTilePlacement,
): placement is HydratedBentoTilePlacement {
  return (
    typeof placement.x === "number" &&
    Number.isFinite(placement.x) &&
    placement.x >= 1 &&
    typeof placement.y === "number" &&
    Number.isFinite(placement.y) &&
    placement.y >= 1
  );
}

export function hydratePlacements2D(
  placements: readonly BentoTilePlacement[],
  tierCols: number,
): HydratedBentoTilePlacement[] {
  const safeTierCols = Math.max(1, Math.floor(tierCols));
  const sorted = sortPlacements(placements);

  const placed: HydratedBentoTilePlacement[] = [];
  const withCoords: HydratedBentoTilePlacement[] = [];
  const missingCoords: BentoTilePlacement[] = [];

  for (const placement of sorted) {
    if (hasValidCoordinates(placement)) {
      withCoords.push({
        ...placement,
        x: clampTileX(placement.x, placement.w, safeTierCols),
        y: clampTileY(placement.y),
      });
    } else {
      missingCoords.push(placement);
    }
  }

  withCoords.sort(
    (left, right) =>
      left.y - right.y || left.x - right.x || left.order - right.order,
  );

  for (const candidate of withCoords) {
    placed.push(pushDownToResolveCollisions(candidate, placed));
  }

  for (const placement of missingCoords) {
    const pos = findFirstAvailableCell(
      placement.w,
      placement.h,
      safeTierCols,
      placed,
    );
    placed.push({ ...placement, x: pos.x, y: pos.y });
  }

  const orderById = new Map(sorted.map((item, idx) => [item.id, idx]));
  return placed
    .sort(
      (left, right) =>
        (orderById.get(left.id) ?? left.order) -
        (orderById.get(right.id) ?? right.order),
    )
    .map((placement, index) => ({ ...placement, order: index }));
}

export function resolveCollisionsWithAnchor(
  anchor: HydratedBentoTilePlacement,
  others: readonly HydratedBentoTilePlacement[],
): HydratedBentoTilePlacement[] {
  const fixed: HydratedBentoTilePlacement[] = [anchor];
  const sortedOthers = [...others].sort(
    (left, right) =>
      left.y - right.y || left.x - right.x || left.order - right.order,
  );

  for (const other of sortedOthers) {
    fixed.push(pushDownToResolveCollisions(other, fixed));
  }

  return fixed
    .sort(
      (left, right) =>
        left.y - right.y || left.x - right.x || left.order - right.order,
    )
    .map((placement, index) => ({ ...placement, order: index }));
}

export function moveTileTo2D(
  placements: readonly BentoTilePlacement[],
  tileId: string,
  targetX: number,
  targetY: number,
  tierCols: number,
): HydratedBentoTilePlacement[] {
  const safeTierCols = Math.max(1, Math.floor(tierCols));
  const hydrated = hydratePlacements2D(placements, safeTierCols);
  const target = hydrated.find((item) => item.id === tileId);
  if (!target) return hydrated;

  const moved: HydratedBentoTilePlacement = {
    ...target,
    x: clampTileX(targetX, target.w, safeTierCols),
    y: clampTileY(targetY),
  };
  const others = hydrated.filter((item) => item.id !== tileId);
  return resolveCollisionsWithAnchor(moved, others);
}

export function resizeTileTo2D(
  placements: readonly BentoTilePlacement[],
  tileId: string,
  nextW: number,
  nextH: number,
  tierCols: number,
  minCols = 1,
  minRows = 1,
): HydratedBentoTilePlacement[] {
  const safeTierCols = Math.max(1, Math.floor(tierCols));
  const hydrated = hydratePlacements2D(placements, safeTierCols);
  const target = hydrated.find((item) => item.id === tileId);
  if (!target) return hydrated;

  const clampedW = clampTileCols(nextW, safeTierCols, minCols);
  const clampedH = clampTileRows(nextH, minRows);
  const clampedX = clampTileX(target.x, clampedW, safeTierCols);
  const resized: HydratedBentoTilePlacement = {
    ...target,
    x: clampedX,
    w: clampedW,
    h: clampedH,
  };
  const others = hydrated.filter((item) => item.id !== tileId);
  return resolveCollisionsWithAnchor(resized, others);
}

export function reflowPlacementsForTier(
  placements: readonly BentoTilePlacement[],
  tier: BentoTier,
  minColsByWidgetId?: ReadonlyMap<string, number>,
  minRowsByWidgetId?: ReadonlyMap<string, number>,
): HydratedBentoTilePlacement[] {
  const tierCols = getColsForTier(tier);
  const clamped = sortPlacements(placements).map((placement) => ({
    ...placement,
    w: clampTileCols(
      placement.w,
      tierCols,
      minColsByWidgetId?.get(placement.widgetId) ?? 1,
    ),
    h: clampTileRows(
      placement.h,
      minRowsByWidgetId?.get(placement.widgetId) ?? 1,
    ),
  }));
  return hydratePlacements2D(clamped, tierCols);
}

const TIER_FALLBACK_ORDER: Readonly<Record<BentoTier, readonly BentoTier[]>> = {
  xs4: ["sm6", "md8", "lg10", "xl12"],
  sm6: ["md8", "xs4", "lg10", "xl12"],
  md8: ["lg10", "sm6", "xl12", "xs4"],
  lg10: ["md8", "xl12", "sm6", "xs4"],
  xl12: ["lg10", "md8", "sm6", "xs4"],
};

export function resolveTierPlacements(
  tierLayouts: BentoTierLayouts | undefined,
  tier: BentoTier,
  defaultPlacements: readonly BentoTilePlacement[],
  minColsByWidgetId?: ReadonlyMap<string, number>,
  minRowsByWidgetId?: ReadonlyMap<string, number>,
): HydratedBentoTilePlacement[] {
  const exact = tierLayouts?.[tier];
  if (exact && exact.length > 0) {
    return reflowPlacementsForTier(
      exact,
      tier,
      minColsByWidgetId,
      minRowsByWidgetId,
    );
  }

  for (const candidateTier of TIER_FALLBACK_ORDER[tier]) {
    const candidate = tierLayouts?.[candidateTier];
    if (candidate && candidate.length > 0) {
      return reflowPlacementsForTier(
        candidate,
        tier,
        minColsByWidgetId,
        minRowsByWidgetId,
      );
    }
  }

  return reflowPlacementsForTier(
    defaultPlacements,
    tier,
    minColsByWidgetId,
    minRowsByWidgetId,
  );
}

export function getValidSizesForWidget(
  sizes: readonly BentoWidgetSize[],
  tierCols: number,
  minCols = 1,
  minRows = 1,
): BentoWidgetSize[] {
  const safeTierCols = Math.max(1, Math.floor(tierCols));
  const safeMinCols = Math.max(1, Math.min(Math.floor(minCols), safeTierCols));
  const safeMinRows = Math.max(1, Math.floor(minRows));

  const deduped: BentoWidgetSize[] = [];
  for (const [rawW, rawH] of sizes) {
    if (!Number.isFinite(rawW) || !Number.isFinite(rawH)) continue;
    const w = Math.floor(rawW);
    const h = Math.floor(rawH);
    if (w > safeTierCols || w < safeMinCols || h < safeMinRows) continue;
    if (!deduped.some(([existingW, existingH]) => existingW === w && existingH === h)) {
      deduped.push([w, h]);
    }
  }

  if (deduped.length === 0 && sizes.length > 0) {
    const fallback = sizes[0]!;
    deduped.push([
      clampTileCols(fallback[0], safeTierCols, safeMinCols),
      clampTileRows(fallback[1], safeMinRows),
    ]);
  }

  return deduped;
}

export function cycleTileSize(
  currentW: number,
  currentH: number,
  sizes: readonly BentoWidgetSize[],
  tierCols: number,
  minCols = 1,
  minRows = 1,
): BentoWidgetSize {
  const validSizes = getValidSizesForWidget(sizes, tierCols, minCols, minRows);
  if (validSizes.length === 0) {
    return [
      clampTileCols(currentW, tierCols, minCols),
      clampTileRows(currentH, minRows),
    ];
  }
  const clampedW = clampTileCols(currentW, tierCols, minCols);
  const clampedH = clampTileRows(currentH, minRows);
  const currentIndex = validSizes.findIndex(
    ([w, h]) => w === clampedW && h === clampedH,
  );
  const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % validSizes.length;
  return validSizes[nextIndex] ?? validSizes[0]!;
}

interface AutoLayoutItem {
  placement: BentoTilePlacement;
  minW: number;
  minH: number;
  prefW: number;
  prefH: number;
}

function fitWidthsToTierCols(
  items: readonly AutoLayoutItem[],
  tierCols: number,
): number[] {
  const widths = items.map((item) => item.prefW);
  let sum = widths.reduce((total, width) => total + width, 0);

  while (sum > tierCols) {
    let bestIdx = -1;
    let bestSlack = 0;
    for (let index = widths.length - 1; index >= 0; index -= 1) {
      const slack = widths[index]! - items[index]!.minW;
      if (slack > bestSlack) {
        bestSlack = slack;
        bestIdx = index;
      }
    }
    if (bestIdx === -1) break;
    widths[bestIdx] = widths[bestIdx]! - 1;
    sum -= 1;
  }

  while (sum < tierCols) {
    let bestIdx = 0;
    let bestDeficit = -Infinity;
    for (let index = 0; index < widths.length; index += 1) {
      const deficit = items[index]!.prefW - widths[index]!;
      if (
        deficit > bestDeficit ||
        (deficit === bestDeficit && widths[index]! < widths[bestIdx]!)
      ) {
        bestDeficit = deficit;
        bestIdx = index;
      }
    }
    widths[bestIdx] = widths[bestIdx]! + 1;
    sum += 1;
  }

  return widths;
}

export function autoLayoutPlacements(
  placements: readonly BentoTilePlacement[],
  widgetsById: ReadonlyMap<
    string,
    Pick<BentoWidgetMeta, "minCols" | "minRows">
  >,
  tierCols: number,
): HydratedBentoTilePlacement[] {
  if (placements.length === 0) return [];
  const safeTierCols = Math.max(1, Math.floor(tierCols));

  const ordered = [...placements].sort((left, right) => {
    const leftY = hasValidCoordinates(left) ? left.y : Number.MAX_SAFE_INTEGER;
    const rightY = hasValidCoordinates(right)
      ? right.y
      : Number.MAX_SAFE_INTEGER;
    if (leftY !== rightY) return leftY - rightY;
    const leftX = hasValidCoordinates(left) ? left.x : Number.MAX_SAFE_INTEGER;
    const rightX = hasValidCoordinates(right)
      ? right.x
      : Number.MAX_SAFE_INTEGER;
    if (leftX !== rightX) return leftX - rightX;
    return left.order - right.order;
  });

  const items: AutoLayoutItem[] = ordered.map((placement) => {
    const meta = widgetsById.get(placement.widgetId);
    const minW = clampTileCols(meta?.minCols ?? 1, safeTierCols, 1);
    const minH = clampTileRows(meta?.minRows ?? 1, 1);
    const prefW = clampTileCols(placement.w, safeTierCols, minW);
    const prefH = clampTileRows(placement.h, minH);
    return { placement, minW, minH, prefW, prefH };
  });

  const count = items.length;
  const dp = new Array<number>(count + 1).fill(Infinity);
  const nextBreak = new Array<number>(count).fill(count);
  dp[count] = 0;

  for (let start = count - 1; start >= 0; start -= 1) {
    let minWidthSum = 0;
    for (let end = start + 1; end <= count; end += 1) {
      minWidthSum += items[end - 1]!.minW;
      if (minWidthSum > safeTierCols) break;

      const slice = items.slice(start, end);
      const widths = fitWidthsToTierCols(slice, safeTierCols);
      let bandH = 1;
      for (const item of slice) {
        if (item.prefH > bandH) bandH = item.prefH;
      }

      let widthCost = 0;
      let heightCost = 0;
      for (let idx = 0; idx < slice.length; idx += 1) {
        const diff = widths[idx]! - slice[idx]!.prefW;
        widthCost += diff * diff;
        heightCost += (bandH - slice[idx]!.prefH) * 1.5;
      }

      const candidateCost = widthCost + heightCost + 2 + dp[end]!;
      if (candidateCost < dp[start]!) {
        dp[start] = candidateCost;
        nextBreak[start] = end;
      }
    }
  }

  const result: HydratedBentoTilePlacement[] = [];
  let cursor = 0;
  let currentY = 1;

  while (cursor < count) {
    const end = nextBreak[cursor]!;
    const slice = items.slice(cursor, end);
    const widths = fitWidthsToTierCols(slice, safeTierCols);
    let bandH = 1;
    for (const item of slice) {
      if (item.prefH > bandH) bandH = item.prefH;
    }

    let currentX = 1;
    for (let idx = 0; idx < slice.length; idx += 1) {
      const w = widths[idx]!;
      result.push({
        ...slice[idx]!.placement,
        x: currentX,
        y: currentY,
        w,
        h: bandH,
        order: result.length,
      });
      currentX += w;
    }

    currentY += bandH;
    cursor = end;
  }

  return result;
}
