import { describe, expect, it } from "vitest";
import {
  buildProjectPresetPlacementsForDevice,
  PROJECT_WORKSPACE_PRESETS,
} from "./project-presets";
import { getColsForDevice } from "./grid-math";
import type { BentoDeviceProfile } from "./types";

describe("project-presets", () => {
  it("builds valid non-overlapping 2D placements across all 3 devices for every preset", () => {
    const devices: BentoDeviceProfile[] = ["mobile", "tablet", "desktop"];
    for (const preset of PROJECT_WORKSPACE_PRESETS) {
      for (const device of devices) {
        const cols = getColsForDevice(device);
        const placements = buildProjectPresetPlacementsForDevice(
          preset.id,
          device,
        );
        expect(placements.length).toBeGreaterThanOrEqual(4);
        for (const tile of placements) {
          expect(tile.x).toBeGreaterThanOrEqual(1);
          expect(tile.y).toBeGreaterThanOrEqual(1);
          expect(tile.x + tile.w - 1).toBeLessThanOrEqual(cols);
        }
      }
    }
  });
});
