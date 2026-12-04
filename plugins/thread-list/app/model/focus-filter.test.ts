import { describe, expect, it } from "vitest";
import {
  FOCUS_MAX_PROJECTS,
  FOCUS_MAX_THREADS_PER_PROJECT,
  FOCUS_RECENCY_WINDOW_MS,
  getThreadRecencyMs,
  selectFocusedItems,
  selectFocusedProjects,
} from "./focus-filter.js";

describe("focus-filter", () => {
  const now = 1_700_000_000_000;

  it("computes thread recency using the latest timestamp", () => {
    expect(getThreadRecencyMs({})).toBe(0);
    expect(
      getThreadRecencyMs({
        createdAt: 100,
        updatedAt: 300,
        latestAttentionAt: 200,
      }),
    ).toBe(300);
    expect(
      getThreadRecencyMs({
        createdAt: 100,
        updatedAt: 200,
        latestAttentionAt: 400,
      }),
    ).toBe(400);
  });

  it("prioritizes the project containing the active thread", () => {
    const projects = [
      {
        id: "p_active_status",
        threads: [
          { id: "t1", status: "active", updatedAt: now - 1000 },
        ],
      },
      {
        id: "p_pinned",
        threads: [
          { id: "t2", isPinned: true, updatedAt: now - 500 },
        ],
      },
      {
        id: "p_recent",
        threads: [
          { id: "t3", updatedAt: now - 100 },
        ],
      },
      {
        id: "p_selected_old",
        threads: [
          { id: "t_selected", updatedAt: now - FOCUS_RECENCY_WINDOW_MS * 10 },
        ],
      },
    ];

    const { focusedProjects, overflowProjects } = selectFocusedProjects(
      projects,
      { activeThreadId: "t_selected", now },
    );

    expect(focusedProjects.map((p) => p.id)).toEqual([
      "p_selected_old",
      "p_pinned",
      "p_active_status",
    ]);
    expect(overflowProjects.map((p) => p.id)).toEqual(["p_recent"]);
  });

  it("ranks active/pinned and 24h recent projects before stale ones and caps at 3", () => {
    const projects = [
      {
        id: "p_stale_newest",
        threads: [
          { id: "t_stale_1", updatedAt: now - FOCUS_RECENCY_WINDOW_MS - 10 },
        ],
      },
      {
        id: "p_recent_older",
        threads: [{ id: "t_recent_1", updatedAt: now - 50_000 }],
      },
      {
        id: "p_recent_newer",
        threads: [{ id: "t_recent_2", updatedAt: now - 5_000 }],
      },
      {
        id: "p_pinned_old",
        threads: [
          {
            id: "t_pinned",
            isPinned: true,
            updatedAt: now - FOCUS_RECENCY_WINDOW_MS * 5,
          },
        ],
      },
      {
        id: "p_stale_older",
        threads: [
          { id: "t_stale_2", updatedAt: now - FOCUS_RECENCY_WINDOW_MS * 2 },
        ],
      },
    ];

    const { focusedProjects, overflowProjects } = selectFocusedProjects(
      projects,
      { activeThreadId: null, now },
    );

    expect(FOCUS_MAX_PROJECTS).toBe(3);
    expect(focusedProjects.map((p) => p.id)).toEqual([
      "p_pinned_old",
      "p_recent_newer",
      "p_recent_older",
    ]);
    expect(overflowProjects.map((p) => p.id)).toEqual([
      "p_stale_newest",
      "p_stale_older",
    ]);
  });

  it("caps items at 3 and preserves an active item beyond index 2", () => {
    const items = [
      { id: "i1" },
      { id: "i2" },
      { id: "i3" },
      { id: "i4" },
      { id: "i5" },
    ];

    expect(FOCUS_MAX_THREADS_PER_PROJECT).toBe(3);

    const withoutActive = selectFocusedItems(items, { activeId: null });
    expect(withoutActive.visible.map((i) => i.id)).toEqual(["i1", "i2", "i3"]);
    expect(withoutActive.hiddenCount).toBe(2);

    const activeInside = selectFocusedItems(items, { activeId: "i2" });
    expect(activeInside.visible.map((i) => i.id)).toEqual(["i1", "i2", "i3"]);
    expect(activeInside.hiddenCount).toBe(2);

    const activeOutside = selectFocusedItems(items, { activeId: "i5" });
    expect(activeOutside.visible.map((i) => i.id)).toEqual([
      "i1",
      "i2",
      "i3",
      "i5",
    ]);
    expect(activeOutside.hiddenCount).toBe(1);
  });
});
