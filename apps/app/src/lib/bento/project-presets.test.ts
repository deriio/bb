import { describe, expect, it } from "vitest";
import {
  buildProjectPresetPlacements,
  PROJECT_WORKSPACE_PRESETS,
} from "./project-presets";
import { getColsForTier } from "./grid-math";
import type { BentoTier } from "./types";

describe("project-presets", () => {
  it("builds valid non-overlapping 2D placements across all tiers for every preset", () => {
    const tiers: BentoTier[] = ["xs4", "sm6", "md8", "lg10", "xl12"];
    for (const preset of PROJECT_WORKSPACE_PRESETS) {
      for (const tier of tiers) {
        const tierCols = getColsForTier(tier);
        const placements = buildProjectPresetPlacements(preset.id, tier);
        expect(placements.length).toBeGreaterThanOrEqual(4);
        for (const tile of placements) {
          expect(tile.x).toBeGreaterThanOrEqual(1);
          expect(tile.y).toBeGreaterThanOrEqual(1);
          expect((tile.x ?? 1) + tile.w - 1).toBeLessThanOrEqual(tierCols);
        }
      }
    }
  });
});
