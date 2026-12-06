// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@bb/shared-ui/tooltip";
import { countPanes } from "@/lib/split-layout";
import { splitLayoutAtom } from "@/lib/split-layout/atoms";
import { BentoThreadSplitControls } from "./BentoThreadSplitControls";

const navigateMock = vi.hoisted(() => vi.fn());
const openNewThreadMock = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock("@bb/shared-ui/hooks/use-compact-viewport", () => ({
  useIsCompactViewport: () => false,
}));

vi.mock("@/hooks/useOpenNewThread", () => ({
  useOpenNewThread: () => openNewThreadMock,
}));

vi.mock("./BentoThreadHandoffButton", () => ({
  BentoThreadHandoffButton: () => <div data-testid="handoff-stub" />,
}));

vi.mock("@/hooks/queries/sidebar-navigation-query", () => ({
  useSidebarNavigation: () => ({
    data: {
      sections: [],
      personalProject: {
        id: "proj_personal",
        kind: "personal",
        name: "Personal",
        sources: [],
        threads: [
          {
            id: "thr_personal_1",
            projectId: "proj_personal",
            parentThreadId: null,
            title: "Личные заметки",
            updatedAt: 50,
            createdAt: 10,
            archivedAt: null,
            deletedAt: null,
            status: "idle",
            hasPendingInteraction: false,
            lastReadAt: 50,
            latestAttentionAt: 0,
          },
        ],
        defaultExecutionOptions: null,
        createdAt: 1,
        updatedAt: 1,
      },
      projects: [
        {
          id: "proj_alpha",
          kind: "project",
          name: "Alpha Studio",
          sources: [],
          threads: [
            {
              id: "thr_main",
              projectId: "proj_alpha",
              parentThreadId: null,
              title: "Главный тред",
              updatedAt: 200,
              createdAt: 10,
              archivedAt: null,
              deletedAt: null,
              status: "active",
              hasPendingInteraction: false,
              lastReadAt: 200,
              latestAttentionAt: 0,
            },
            {
              id: "thr_child_1",
              projectId: "proj_alpha",
              parentThreadId: "thr_main",
              title: "Субагент сборки",
              updatedAt: 210,
              createdAt: 20,
              archivedAt: null,
              deletedAt: null,
              status: "active",
              hasPendingInteraction: false,
              lastReadAt: 210,
              latestAttentionAt: 0,
            },
            {
              id: "thr_peer",
              projectId: "proj_alpha",
              parentThreadId: null,
              title: "Второй тред проекта",
              updatedAt: 180,
              createdAt: 15,
              archivedAt: null,
              deletedAt: null,
              status: "idle",
              hasPendingInteraction: false,
              lastReadAt: 180,
              latestAttentionAt: 0,
            },
          ],
          defaultExecutionOptions: null,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    },
  }),
}));

afterEach(() => {
  cleanup();
  navigateMock.mockReset();
  openNewThreadMock.mockReset();
  window.localStorage.clear();
});

describe("BentoThreadSplitControls", () => {
  it("shows live child session pill and opens the child thread in the right split pane on click", () => {
    const store = createStore();
    store.set(splitLayoutAtom, null);

    render(
      <Provider store={store}>
        <TooltipProvider>
          <MemoryRouter initialEntries={["/projects/proj_alpha/threads/thr_main"]}>
            <BentoThreadSplitControls
              projectId="proj_alpha"
              threadId="thr_main"
            />
          </MemoryRouter>
        </TooltipProvider>
      </Provider>,
    );

    const childButton = screen.getByTestId("bento-child-sessions-trigger");
    expect(childButton.textContent).toContain("Субагент");

    fireEvent.click(childButton);

    const layout = store.get(splitLayoutAtom);
    expect(layout).not.toBeNull();
    expect(countPanes(layout!.root)).toBe(2);
    expect(navigateMock).toHaveBeenCalledWith(
      "/projects/proj_alpha/threads/thr_child_1",
    );
  });

  it("opens any chosen thread side-by-side from Split Chats popover and supports closing back to 1 pane", () => {
    const store = createStore();
    store.set(splitLayoutAtom, null);

    render(
      <Provider store={store}>
        <TooltipProvider>
          <MemoryRouter initialEntries={["/projects/proj_alpha/threads/thr_peer"]}>
            <BentoThreadSplitControls
              projectId="proj_alpha"
              threadId="thr_peer"
            />
          </MemoryRouter>
        </TooltipProvider>
      </Provider>,
    );

    expect(screen.queryByTestId("bento-child-sessions-trigger")).toBeNull();

    fireEvent.click(screen.getByTestId("bento-split-chat-trigger"));
    expect(screen.getByTestId("bento-split-chat-popover")).toBeTruthy();

    fireEvent.click(screen.getByTestId("bento-split-filter-all"));
    fireEvent.click(screen.getByTestId("bento-split-chat-item-thr_personal_1"));

    const layoutAfterOpen = store.get(splitLayoutAtom);
    expect(layoutAfterOpen).not.toBeNull();
    expect(countPanes(layoutAfterOpen!.root)).toBe(2);
    expect(navigateMock).toHaveBeenCalledWith("/threads/thr_personal_1");

    fireEvent.click(screen.getByTestId("bento-split-chat-trigger"));
    fireEvent.click(screen.getByTestId("bento-split-close-all"));

    const layoutAfterClose = store.get(splitLayoutAtom);
    expect(layoutAfterClose).not.toBeNull();
    expect(countPanes(layoutAfterClose!.root)).toBe(1);
  });
});
