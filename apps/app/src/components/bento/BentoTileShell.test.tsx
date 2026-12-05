// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BentoTileErrorBoundary, BentoTileShell } from "./BentoTileShell";

vi.mock("@/hooks/useOpenNewThread", () => ({
  useOpenNewThread: () => vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function ExplodingWidget(): never {
  throw new Error("Widget boom");
}

describe("BentoTileErrorBoundary", () => {
  it("isolates widget errors inside the tile and triggers agent fix callback", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onFixWithAgent = vi.fn();

    render(
      <div>
        <div data-testid="sibling-tile">Sibling healthy</div>
        <BentoTileErrorBoundary
          tileId="tile-1"
          widgetTitle="Тестовый виджет"
          onFixWithAgent={onFixWithAgent}
        >
          <ExplodingWidget />
        </BentoTileErrorBoundary>
      </div>,
    );

    expect(screen.getByTestId("sibling-tile").textContent).toBe(
      "Sibling healthy",
    );
    expect(screen.getByRole("alert")).toBeDefined();
    expect(screen.getByText("Widget boom")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Починить агентом" }));
    expect(onFixWithAgent).toHaveBeenCalledTimes(1);
    expect(onFixWithAgent.mock.calls[0]?.[1]).toBe("Тестовый виджет");
  });

  it("renders a compact single-row horizontal error strip when rows === 1", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onFixWithAgent = vi.fn();

    render(
      <BentoTileErrorBoundary
        tileId="tile-compact"
        widgetTitle="Компактный виджет"
        rows={1}
        onFixWithAgent={onFixWithAgent}
      >
        <ExplodingWidget />
      </BentoTileErrorBoundary>,
    );

    const alert = screen.getByRole("alert");
    expect(alert.getAttribute("data-compact-error")).toBe("true");
    expect(screen.getByText("Widget boom")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Починить" }));
    expect(onFixWithAgent).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Повторить" })).toBeDefined();
  });
});

describe("BentoTileShell size popover", () => {
  it("opens size popover, selects a size, closes popover, and blurs trigger", () => {
    const onSelectSize = vi.fn();

    render(
      <BentoTileShell
        tileId="tile-1"
        widgetId="office-projects"
        title="Проекты"
        icon="Folder"
        w={4}
        h={2}
        isEditMode
        availableSizes={[
          [4, 2],
          [3, 2],
          [6, 2],
        ]}
        onSelectSize={onSelectSize}
      >
        <div>Body</div>
      </BentoTileShell>,
    );

    const tile = document.querySelector('[data-bento-tile=""]');
    expect(tile?.getAttribute("data-rows")).toBe("2");

    const trigger = screen.getByTestId("bento-size-trigger-office-projects");
    fireEvent.click(trigger);

    const option6x2 = screen.getByTestId("bento-size-option-office-projects-6x2");
    expect(
      screen
        .getByTestId("bento-size-option-office-projects-4x2")
        .getAttribute("aria-pressed"),
    ).toBe("true");

    fireEvent.click(option6x2);
    expect(onSelectSize).toHaveBeenCalledWith(6, 2);
    expect(
      screen.queryByTestId("bento-size-option-office-projects-6x2"),
    ).toBeNull();
    expect(document.activeElement).not.toBe(trigger);
  });

  it("renders explicit 2D grid coordinates and corner resize handle in edit mode", () => {
    const onResizePointerDown = vi.fn();

    render(
      <BentoTileShell
        tileId="tile-2d"
        widgetId="office-quick-actions"
        title="Быстрые действия"
        icon="Zap"
        x={3}
        y={5}
        w={2}
        h={3}
        isEditMode
        onResizeHandlePointerDown={onResizePointerDown}
      >
        <div>Body</div>
      </BentoTileShell>,
    );

    const tile = document.querySelector<HTMLElement>('[data-bento-tile=""]');
    expect(tile?.style.gridColumn).toBe("3 / span 2");
    expect(tile?.style.gridRow).toBe("5 / span 3");

    const resizeHandle = screen.getByTestId(
      "bento-resize-handle-office-quick-actions",
    );
    fireEvent.pointerDown(resizeHandle, { button: 0, clientX: 100, clientY: 100 });
    expect(onResizePointerDown).toHaveBeenCalledTimes(1);
  });
});
