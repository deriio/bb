import { describe, expect, it } from "vitest";
import {
  DEFAULT_BENTO_LAYOUTS,
  resetScopeLayouts,
  updateScopeDevicePlacements,
} from "./atoms";
import { normalizeScopeDeviceLayouts } from "./grid-math";
import {
  DEFAULT_OFFICE_PLACEMENTS_DESKTOP,
  OFFICE_SCOPE_KEY,
} from "./office-catalog";
import {
  DEFAULT_PROJECT_DEVICE_LAYOUTS,
  DEFAULT_PROJECT_PLACEMENTS_DESKTOP,
  DEFAULT_PROJECT_PLACEMENTS_MOBILE,
  DEFAULT_PROJECT_PLACEMENTS_TABLET,
  getProjectScopeKey,
  PROJECT_WIDGET_CATALOG,
  PROJECT_WIDGET_META_BY_ID,
} from "./project-catalog";

describe("project-catalog & 3-device layouts", () => {
  it("aligns office-quick-actions flush on desktop (4x1)", () => {
    const quickActions = DEFAULT_OFFICE_PLACEMENTS_DESKTOP.find(
      (placement) => placement.widgetId === "office-quick-actions",
    );
    expect(quickActions).toMatchObject({ w: 4, h: 1 });
  });

  it("defines default project scope key and per-device layouts", () => {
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
      DEFAULT_PROJECT_PLACEMENTS_DESKTOP.map((p) => [p.widgetId, p.w, p.h]),
    ).toEqual([
      ["project-orchestrator", 4, 2],
      ["project-anchor", 4, 2],
      ["project-sessions", 4, 2],
      ["project-pulse", 4, 2],
      ["project-plugins", 4, 1],
      ["project-quick-actions", 4, 1],
    ]);
    expect(DEFAULT_PROJECT_PLACEMENTS_TABLET.map((p) => p.w)).toEqual([
      3, 3, 3, 3, 3, 3,
    ]);
    expect(
      DEFAULT_PROJECT_PLACEMENTS_MOBILE.map((p) => p.widgetId),
    ).toEqual([
      "project-orchestrator",
      "project-pulse",
      "project-sessions",
      "project-anchor",
      "project-quick-actions",
      "project-plugins",
    ]);
  });

  it("derives missing devices from customized scopes and resets cleanly per project", () => {
    const scopeKey = getProjectScopeKey("proj_alpha");
    expect(
      normalizeScopeDeviceLayouts(
        DEFAULT_PROJECT_DEVICE_LAYOUTS,
        DEFAULT_PROJECT_DEVICE_LAYOUTS,
        PROJECT_WIDGET_META_BY_ID,
      ).tablet.map((p) => p.w),
    ).toEqual([3, 3, 3, 3, 3, 3]);

    const customized = updateScopeDevicePlacements(
      DEFAULT_BENTO_LAYOUTS,
      scopeKey,
      DEFAULT_PROJECT_DEVICE_LAYOUTS,
      PROJECT_WIDGET_META_BY_ID,
      "desktop",
      [{ id: "custom", widgetId: "project-sessions", w: 6, h: 2, order: 0 }],
    );
    expect(customized[scopeKey]?.desktop).toHaveLength(1);
    expect(customized[OFFICE_SCOPE_KEY]).toBeDefined();

    const afterReset = resetScopeLayouts(customized, scopeKey);
    expect(afterReset[scopeKey]).toBeUndefined();
    expect(afterReset[OFFICE_SCOPE_KEY]).toBe(DEFAULT_BENTO_LAYOUTS[OFFICE_SCOPE_KEY]);
  });
});
