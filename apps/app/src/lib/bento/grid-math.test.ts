import { describe, expect, it } from "vitest";
import {
  autoLayoutPlacements,
  clampTileCols,
  clampTileRows,
  cycleTileSize,
  getColsForTier,
  getGapForTier,
  getTierForWidth,
  getValidSizesForWidget,
  hydratePlacements2D,
  moveTileTo2D,
  reflowPlacementsForTier,
  resizeTileTo2D,
  resolveTierPlacements,
} from "./grid-math";
import type { BentoTilePlacement, BentoWidgetMeta } from "./types";

describe("bento grid-math", () => {
  it("maps container widths to discrete Bento tiers", () => {
    expect(getTierForWidth(375)).toBe("xs4");
    expect(getTierForWidth(899)).toBe("xs4");
    expect(getTierForWidth(900)).toBe("sm6");
    expect(getTierForWidth(1279)).toBe("sm6");
    expect(getTierForWidth(1280)).toBe("md8");
    expect(getTierForWidth(1679)).toBe("md8");
    expect(getTierForWidth(1680)).toBe("lg10");
    expect(getTierForWidth(2199)).toBe("lg10");
    expect(getTierForWidth(2200)).toBe("xl12");
    expect(getTierForWidth(2600)).toBe("xl12");
  });

  it("returns expected column counts and gaps per tier", () => {
    expect(getColsForTier("xs4")).toBe(4);
    expect(getColsForTier("sm6")).toBe(6);
    expect(getColsForTier("md8")).toBe(8);
    expect(getColsForTier("lg10")).toBe(10);
    expect(getColsForTier("xl12")).toBe(12);

    expect(getGapForTier("xs4")).toBe(10);
    expect(getGapForTier("sm6")).toBe(12);
    expect(getGapForTier("md8")).toBe(12);
  });

  it("clamps tile column span between minCols and tierCols", () => {
    expect(clampTileCols(6, 4, 2)).toBe(4);
    expect(clampTileCols(1, 8, 2)).toBe(2);
    expect(clampTileCols(3, 8, 2)).toBe(3);
    expect(clampTileCols(6, 4, 6)).toBe(4);
  });

  it("reflows placements when switching to a narrower tier and auto-hydrates (x, y)", () => {
    const placements: BentoTilePlacement[] = [
      { id: "b", widgetId: "w2", w: 6, h: 2, order: 1 },
      { id: "a", widgetId: "w1", w: 3, h: 1, order: 0 },
    ];
    const minCols = new Map([
      ["w1", 2],
      ["w2", 3],
    ]);
    const reflowed = reflowPlacementsForTier(placements, "xs4", minCols);
    expect(reflowed).toEqual([
      { id: "a", widgetId: "w1", x: 1, y: 1, w: 3, h: 1, order: 0 },
      { id: "b", widgetId: "w2", x: 1, y: 2, w: 4, h: 2, order: 1 },
    ]);
  });

  it("falls back to nearest saved tier or defaults when requested tier is absent", () => {
    const fallback: BentoTilePlacement[] = [
      { id: "a", widgetId: "w1", w: 4, h: 2, order: 0 },
    ];
    const saved = {
      md8: [{ id: "custom", widgetId: "w1", w: 6, h: 2, order: 0 }],
    };
    expect(resolveTierPlacements(saved, "xs4", fallback)).toEqual([
      { id: "custom", widgetId: "w1", x: 1, y: 1, w: 4, h: 2, order: 0 },
    ]);
    expect(resolveTierPlacements(undefined, "sm6", fallback)).toEqual([
      { id: "a", widgetId: "w1", x: 1, y: 1, w: 4, h: 2, order: 0 },
    ]);
  });

  it("cycles tile sizes clamped to the active tier columns", () => {
    const sizes = [
      [4, 2],
      [6, 2],
      [3, 2],
    ] as const;
    expect(cycleTileSize(4, 2, sizes, 4)).toEqual([3, 2]);
    expect(cycleTileSize(3, 2, sizes, 4)).toEqual([4, 2]);
    expect(cycleTileSize(4, 2, sizes, 8)).toEqual([6, 2]);
  });

  it("enforces minRows in reflow and filters valid sizes by tierCols, minCols, and minRows", () => {
    expect(clampTileRows(1, 2)).toBe(2);
    expect(
      reflowPlacementsForTier(
        [{ id: "a", widgetId: "w1", w: 4, h: 1, order: 0 }],
        "md8",
        new Map([["w1", 2]]),
        new Map([["w1", 2]]),
      ),
    ).toEqual([{ id: "a", widgetId: "w1", x: 1, y: 1, w: 4, h: 2, order: 0 }]);

    const candidateSizes = [
      [2, 1],
      [3, 1],
      [4, 2],
      [6, 2],
      [8, 2],
      [2, 3],
    ] as const;
    expect(getValidSizesForWidget(candidateSizes, 4, 3, 2)).toEqual([[4, 2]]);
    expect(getValidSizesForWidget(candidateSizes, 6, 2, 1)).toEqual([
      [2, 1],
      [3, 1],
      [4, 2],
      [6, 2],
      [2, 3],
    ]);
  });

  it("preserves explicit 2D (x, y) coordinates including empty breathing rows", () => {
    const spaced: BentoTilePlacement[] = [
      { id: "top", widgetId: "w1", x: 1, y: 1, w: 4, h: 2, order: 0 },
      { id: "bottom", widgetId: "w2", x: 5, y: 5, w: 4, h: 1, order: 1 },
    ];
    expect(hydratePlacements2D(spaced, 8)).toEqual(spaced);
  });

  it("moves tiles in 2D and pushes only colliding tiles downward without pulling others up", () => {
    const initial: BentoTilePlacement[] = [
      { id: "a", widgetId: "w1", x: 1, y: 1, w: 4, h: 2, order: 0 },
      { id: "b", widgetId: "w2", x: 5, y: 1, w: 4, h: 2, order: 1 },
      { id: "c", widgetId: "w3", x: 1, y: 5, w: 4, h: 1, order: 2 },
    ];

    const movedOntoB = moveTileTo2D(initial, "a", 5, 1, 8);
    expect(movedOntoB.find((p) => p.id === "a")).toMatchObject({ x: 5, y: 1 });
    expect(movedOntoB.find((p) => p.id === "b")).toMatchObject({ x: 5, y: 3 });
    expect(movedOntoB.find((p) => p.id === "c")).toMatchObject({ x: 1, y: 5 });

    const movedToGap = moveTileTo2D(initial, "a", 10, 7, 8);
    expect(movedToGap.find((p) => p.id === "a")).toMatchObject({ x: 5, y: 7 });
    expect(movedToGap.find((p) => p.id === "b")).toMatchObject({ x: 5, y: 1 });
  });

  it("resizes tiles in 2D with clamping and collision resolution", () => {
    const initial: BentoTilePlacement[] = [
      { id: "a", widgetId: "w1", x: 1, y: 1, w: 2, h: 1, order: 0 },
      { id: "b", widgetId: "w2", x: 1, y: 2, w: 4, h: 1, order: 1 },
      { id: "c", widgetId: "w3", x: 5, y: 4, w: 4, h: 1, order: 2 },
    ];

    const resized = resizeTileTo2D(initial, "a", 3, 3, 8, 2, 1);
    expect(resized.find((p) => p.id === "a")).toMatchObject({
      x: 1,
      y: 1,
      w: 3,
      h: 3,
    });
    expect(resized.find((p) => p.id === "b")).toMatchObject({ x: 1, y: 4 });
    expect(resized.find((p) => p.id === "c")).toMatchObject({ x: 5, y: 4 });
  });

  it("autoLayoutPlacements packs every band to exactly tierCols with zero holes across tiers", () => {
    const catalog = new Map<string, Pick<BentoWidgetMeta, "minCols" | "minRows">>([
      ["projects", { minCols: 2, minRows: 2 }],
      ["pulse", { minCols: 2, minRows: 2 }],
      ["recent", { minCols: 2, minRows: 2 }],
      ["plugins", { minCols: 2, minRows: 1 }],
      ["quick", { minCols: 2, minRows: 1 }],
      ["plugin-extra", { minCols: 2, minRows: 1 }],
    ]);

    const messyPlacements: BentoTilePlacement[] = [
      { id: "t1", widgetId: "projects", x: 2, y: 6, w: 3, h: 2, order: 0 },
      { id: "t2", widgetId: "pulse", x: 5, y: 9, w: 3, h: 2, order: 1 },
      { id: "t3", widgetId: "recent", x: 1, y: 2, w: 4, h: 2, order: 2 },
      { id: "t4", widgetId: "plugins", x: 1, y: 12, w: 2, h: 1, order: 3 },
      { id: "t5", widgetId: "quick", x: 6, y: 14, w: 2, h: 1, order: 4 },
      { id: "t6", widgetId: "plugin-extra", x: 3, y: 16, w: 2, h: 1, order: 5 },
    ];

    for (const tierCols of [4, 6, 8, 10, 12]) {
      const packed = autoLayoutPlacements(messyPlacements, catalog, tierCols);
      expect(packed).toHaveLength(messyPlacements.length);

      for (const tile of packed) {
        const meta = catalog.get(tile.widgetId)!;
        expect(tile.w).toBeGreaterThanOrEqual(Math.min(meta.minCols, tierCols));
        expect(tile.h).toBeGreaterThanOrEqual(meta.minRows ?? 1);
        expect(tile.x).toBeGreaterThanOrEqual(1);
        expect(tile.x + tile.w - 1).toBeLessThanOrEqual(tierCols);
        expect(tile.y).toBeGreaterThanOrEqual(1);
      }

      const maxY = Math.max(...packed.map((tile) => tile.y + tile.h - 1));
      const grid = Array.from({ length: maxY }, () =>
        new Array<number>(tierCols).fill(0),
      );
      for (const tile of packed) {
        for (let r = tile.y - 1; r < tile.y + tile.h - 1; r += 1) {
          for (let c = tile.x - 1; c < tile.x + tile.w - 1; c += 1) {
            grid[r]![c]! += 1;
          }
        }
      }
      for (let r = 0; r < maxY; r += 1) {
        for (let c = 0; c < tierCols; c += 1) {
          expect(grid[r]![c]).toBe(1);
        }
      }
    }
  });
});
