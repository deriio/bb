// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  collectPluginAppRegistrations,
  definePluginApp,
} from "@/lib/plugin-app-definition";
import type { PluginBentoWidgetSlot, PluginNavPanelSlot } from "@/lib/plugin-slots";
import { buildPluginBentoWidgets } from "./plugin-widgets";

const navigateMock = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

afterEach(() => {
  cleanup();
  navigateMock.mockReset();
});

function makeNavPanel(
  overrides: Partial<PluginNavPanelSlot> = {},
): PluginNavPanelSlot {
  return {
    pluginId: "docs",
    generation: 1,
    id: "docs-home",
    title: "Документация",
    icon: "Book",
    path: "docs",
    component: () => null,
    ...overrides,
  };
}

function makeBentoWidget(
  overrides: Partial<PluginBentoWidgetSlot> = {},
): PluginBentoWidgetSlot {
  return {
    pluginId: "hermes",
    generation: 1,
    id: "briefing",
    title: "Глава офиса",
    icon: "Bot",
    scopes: ["office"],
    sizes: [
      [4, 2],
      [6, 2],
    ],
    minCols: 3,
    openTarget: "briefing",
    render: ({ scope, projectId, width, height }) => (
      <div data-testid="explicit-widget-body">
        {`${scope}:${projectId ?? "none"}:${width}x${height}`}
      </div>
    ),
    ...overrides,
  };
}

describe("plugin bentoWidgets contract & auto-adapter", () => {
  it("collects declarative bentoWidget registrations in plugin-app-definition", () => {
    const def = definePluginApp((app) => {
      app.slots.bentoWidget({
        id: "summary",
        title: "Summary",
        icon: "Sparkles",
        scopes: ["office", "project"],
        sizes: [[4, 2]],
        minCols: 2,
        minRows: 2,
        openTarget: "summary",
        render: () => <div>ok</div>,
      });
    });

    const collected = collectPluginAppRegistrations(def);
    expect(collected.bentoWidgets).toHaveLength(1);
    expect(collected.bentoWidgets[0]).toMatchObject({
      id: "summary",
      title: "Summary",
      icon: "Sparkles",
      scopes: ["office", "project"],
      sizes: [[4, 2]],
      minCols: 2,
      minRows: 2,
      openTarget: "summary",
    });
  });

  it("combines explicit bentoWidgets matching scope with auto-adapted navPanels", () => {
    const explicit = makeBentoWidget({
      pluginId: "hermes",
      id: "office-briefing",
      scopes: ["office"],
    });
    const hermesPanel = makeNavPanel({
      pluginId: "hermes",
      id: "hermes-panel",
      title: "Hermes Full",
      path: "hermes",
    });
    const docsPanel = makeNavPanel({
      pluginId: "docs",
      id: "docs-panel",
      title: "База знаний",
      path: "docs",
    });
    const hiddenPanel = makeNavPanel({
      pluginId: "internal",
      id: "hidden",
      title: "Hidden",
      path: "hidden",
      experimental_hideFromNavigation: true,
    });

    const officeWidgets = buildPluginBentoWidgets({
      scope: "office",
      bentoWidgets: [explicit],
      navPanels: [hermesPanel, docsPanel, hiddenPanel],
    });

    expect(officeWidgets.map((w) => w.id)).toEqual([
      "plugin:hermes:office-briefing",
      "plugin-auto:docs:docs-panel",
    ]);
    expect(officeWidgets[0]?.openTarget).toBe("/plugins/hermes/briefing");
    expect(officeWidgets[1]).toMatchObject({
      id: "plugin-auto:docs:docs-panel",
      pluginId: "docs",
      title: "База знаний",
      icon: "Book",
      sizes: [
        [2, 1],
        [3, 1],
        [4, 1],
        [3, 2],
      ],
      openTarget: "/plugins/docs/docs",
    });

    const projectWidgets = buildPluginBentoWidgets({
      scope: "project",
      context: { projectId: "proj_1" },
      bentoWidgets: [explicit],
      navPanels: [hermesPanel, docsPanel],
    });
    expect(projectWidgets.map((w) => w.id)).toEqual([
      "plugin-auto:hermes:hermes-panel",
      "plugin-auto:docs:docs-panel",
    ]);
  });

  it("renders explicit widget inside PluginSlotMount and auto-adapted card with open button", () => {
    const explicit = makeBentoWidget({
      scopes: ["project"],
    });
    const docsPanel = makeNavPanel();
    const widgets = buildPluginBentoWidgets({
      scope: "project",
      context: { projectId: "proj_42" },
      bentoWidgets: [explicit],
      navPanels: [docsPanel],
    });

    render(
      <MemoryRouter>
        <div>
          {widgets[0]?.render({
            scope: "project",
            scopeKey: "project:proj_42",
            tileId: "tile-1",
            w: 4,
            h: 2,
            isEditMode: false,
          })}
          {widgets[1]?.render({
            scope: "project",
            scopeKey: "project:proj_42",
            tileId: "tile-2",
            w: 3,
            h: 1,
            isEditMode: false,
          })}
        </div>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("explicit-widget-body").textContent).toBe(
      "project:proj_42:4x2",
    );
    expect(
      document.querySelector('[data-compact-plugin-tile="true"]'),
    ).not.toBeNull();
    expect(screen.getByText("Документация")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Открыть" }));
    expect(navigateMock).toHaveBeenCalledWith("/plugins/docs/docs");
  });
});
