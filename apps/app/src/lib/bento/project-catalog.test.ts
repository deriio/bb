import { describe, expect, it } from "vitest";
import {
  DEFAULT_BENTO_LAYOUTS,
  resetScopeLayouts,
  updateScopeTierPlacements,
} from "./atoms";
import { resolveTierPlacements } from "./grid-math";
import { DEFAULT_OFFICE_PLACEMENTS_MD8, OFFICE_SCOPE_KEY } from "./office-catalog";
import {
  DEFAULT_PROJECT_PLACEMENTS_LG10,
  DEFAULT_PROJECT_PLACEMENTS_MD8,
  DEFAULT_PROJECT_PLACEMENTS_SM6,
  DEFAULT_PROJECT_PLACEMENTS_XL12,
  DEFAULT_PROJECT_TIER_LAYOUTS,
  getProjectScopeKey,
  PROJECT_MIN_COLS_BY_WIDGET_ID,
  PROJECT_WIDGET_CATALOG,
} from "./project-catalog";

describe("project-catalog & office md8 polish", () => {
  it("aligns office-quick-actions flush on md8 (4x1)", () => {
    const quickActions = DEFAULT_OFFICE_PLACEMENTS_MD8.find(
      (placement) => placement.widgetId === "office-quick-actions",
    );
    expect(quickActions).toMatchObject({ w: 4, h: 1 });
  });

  it("defines default project scope key and per-tier layouts", () => {
    expect(getProjectScopeKey("proj_123")).toBe("project:proj_123");
    expect(PROJECT_WIDGET_CATALOG.map((widget) => widget.id)).toEqual([
      "project-anchor",
      "project-orchestrator",
      "project-sessions",
      "project-pulse",
      "project-plugins",
      "project-quick-actions",
      "project-media-cover",
      "project-notes",
    ]);

    expect(
      DEFAULT_PROJECT_PLACEMENTS_MD8.map((p) => [p.widgetId, p.w, p.h]),
    ).toEqual([
      ["project-orchestrator", 4, 2],
      ["project-anchor", 4, 2],
      ["project-sessions", 4, 2],
      ["project-pulse", 4, 2],
      ["project-plugins", 4, 1],
      ["project-quick-actions", 4, 1],
    ]);
    expect(DEFAULT_PROJECT_PLACEMENTS_SM6.map((p) => p.w)).toEqual([
      3, 3, 3, 3, 3, 3,
    ]);
    expect(DEFAULT_PROJECT_PLACEMENTS_LG10.map((p) => p.w)).toEqual([
      4, 3, 3, 4, 6, 4,
    ]);
    expect(DEFAULT_PROJECT_PLACEMENTS_XL12.map((p) => p.w)).toEqual([
      4, 4, 4, 4, 4, 4,
    ]);
  });

  it("falls back to default project tier layout and resets cleanly per project", () => {
    const scopeKey = getProjectScopeKey("proj_alpha");
    expect(
      resolveTierPlacements(
        DEFAULT_PROJECT_TIER_LAYOUTS,
        "lg10",
        DEFAULT_PROJECT_PLACEMENTS_MD8,
        PROJECT_MIN_COLS_BY_WIDGET_ID,
      ).map((p) => p.w),
    ).toEqual([4, 3, 3, 4, 6, 4]);

    const customized = updateScopeTierPlacements(
      DEFAULT_BENTO_LAYOUTS,
      scopeKey,
      "md8",
      [{ id: "custom", widgetId: "project-sessions", w: 6, h: 2, order: 0 }],
    );
    expect(customized[scopeKey]?.md8).toHaveLength(1);
    expect(customized[OFFICE_SCOPE_KEY]).toBeDefined();

    const afterReset = resetScopeLayouts(customized, scopeKey);
    expect(afterReset[scopeKey]).toBeUndefined();
    expect(afterReset[OFFICE_SCOPE_KEY]).toBe(DEFAULT_BENTO_LAYOUTS[OFFICE_SCOPE_KEY]);
  });
});
