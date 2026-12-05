// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BentoWidgetDefinition } from "@/lib/bento/types";
import { BentoGrid } from "./BentoGrid";

vi.mock("@/hooks/useOpenNewThread", () => ({
  useOpenNewThread: () => vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const TEST_WIDGETS: ReadonlyMap<string, BentoWidgetDefinition> = new Map([
  [
    "w-main",
    {
      id: "w-main",
      title: "Главный",
      icon: "Folder",
      scopes: ["office"],
      sizes: [
        [4, 2],
        [2, 2],
      ],
      minCols: 2,
      minRows: 1,
      render: () => <div>Main body</div>,
    },
  ],
  [
    "w-quick",
    {
      id: "w-quick",
      title: "Быстрые",
      icon: "Zap",
      scopes: ["office"],
      sizes: [
        [4, 1],
        [2, 2],
        [2, 3],
      ],
      minCols: 2,
      minRows: 1,
      render: () => <div>Quick body</div>,
    },
  ],
]);

describe("BentoGrid 2D placement, drag-to-move, and corner resize", () => {
  it("renders edit-mode background cell guides and supports 2D drag-to-move and corner drag-resize", () => {
    vi.stubGlobal("innerWidth", 1440);
    const store = createStore();
    const onUpdateTierPlacements = vi.fn();

    render(
      <Provider store={store}>
        <BentoGrid
          scope="office"
          scopeKey="office"
          tierLayouts={{
            md8: [
              { id: "t-main", widgetId: "w-main", x: 1, y: 1, w: 4, h: 2, order: 0 },
              { id: "t-quick", widgetId: "w-quick", x: 5, y: 1, w: 2, h: 1, order: 1 },
            ],
          }}
          defaultPlacements={[]}
          widgetsById={TEST_WIDGETS}
          isEditMode
          onUpdateTierPlacements={onUpdateTierPlacements}
        />
      </Provider>,
    );

    const gridEl = document.querySelector(".bb-bento-grid");
    if (!(gridEl instanceof HTMLElement)) {
      throw new Error("missing bento grid");
    }

    vi.spyOn(gridEl, "getBoundingClientRect").mockReturnValue({
      width: 1364,
      height: 900,
      top: 0,
      left: 0,
      right: 1364,
      bottom: 900,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    const guides = document.querySelectorAll('[data-bento-cell-guide="true"]');
    expect(guides.length).toBeGreaterThanOrEqual(6 * 8);

    const dragHandle = screen.getByTestId("bento-drag-handle-w-quick");
    fireEvent.pointerDown(dragHandle, { button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(window, { clientX: 100, clientY: 556 });
    expect(screen.getByTestId("bento-grid-preview")).toBeTruthy();
    fireEvent.pointerUp(window, { clientX: 100, clientY: 556 });

    expect(onUpdateTierPlacements).toHaveBeenCalledTimes(1);
    const movedPlacements = onUpdateTierPlacements.mock.calls[0]?.[1];
    expect(movedPlacements.find((p: { id: string }) => p.id === "t-quick")).toMatchObject({
      x: 5,
      y: 4,
    });
    expect(movedPlacements.find((p: { id: string }) => p.id === "t-main")).toMatchObject({
      x: 1,
      y: 1,
    });

    onUpdateTierPlacements.mockClear();
    const resizeHandle = screen.getByTestId("bento-resize-handle-w-quick");
    fireEvent.pointerDown(resizeHandle, { button: 0, clientX: 200, clientY: 200 });
    fireEvent.pointerMove(window, { clientX: 372, clientY: 504 });
    fireEvent.pointerUp(window, { clientX: 372, clientY: 504 });

    expect(onUpdateTierPlacements).toHaveBeenCalledTimes(1);
    const resizedPlacements = onUpdateTierPlacements.mock.calls[0]?.[1];
    expect(resizedPlacements.find((p: { id: string }) => p.id === "t-quick")).toMatchObject({
      w: 3,
      h: 3,
    });
  });
});
