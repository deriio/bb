// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { makeEnvironment } from "@bb/test-helpers/domain-fixtures";
import { makeThreadResponse } from "@/test/fixtures/thread-responses";
import {
  bentoSessionStageAtom,
  bentoWorkspaceEnabledAtom,
} from "@/lib/bento/atoms";
import { setProjectDefaultSessionMode, setSessionMode } from "@/lib/bento/session-stage";
import { resetFixedPanelTabsStateForTest } from "@/lib/fixed-panel-tabs";
import { DefaultPaneContextProvider } from "./PaneContext";
import { ThreadDetailView } from "./ThreadDetailView";

const THREAD = makeThreadResponse({
  id: "thr_bento_1",
  projectId: "proj_bento_1",
  environmentId: "env_bento_1",
});
const ENVIRONMENT = makeEnvironment({
  id: "env_bento_1",
  projectId: "proj_bento_1",
});

vi.mock("./ThreadScreen", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./ThreadScreen")>()),
  ThreadScreen: ({ thread }: { thread: { id: string } }) => (
    <div data-testid="thread-screen-stub">{thread.id}</div>
  ),
}));

vi.mock("./ThreadDetailSecondaryContent", () => ({
  ThreadDetailSecondaryContent: ({
    isSecondaryPanelOpen,
    isConversationCollapsed,
    onToggleSecondaryPanel,
    onToggleConversationCollapse,
    main,
  }: {
    isSecondaryPanelOpen: boolean;
    isConversationCollapsed: boolean;
    onToggleSecondaryPanel: () => void;
    onToggleConversationCollapse: () => void;
    main: ReactNode;
  }) => (
    <div
      data-testid="secondary-content-probe"
      data-panel-open={String(isSecondaryPanelOpen)}
      data-conversation-collapsed={String(isConversationCollapsed)}
    >
      <button
        type="button"
        data-testid="toggle-panel-btn"
        onClick={onToggleSecondaryPanel}
      >
        toggle panel
      </button>
      <button
        type="button"
        data-testid="toggle-collapse-btn"
        onClick={onToggleConversationCollapse}
      >
        toggle collapse
      </button>
      {main}
    </div>
  ),
}));

vi.mock("./ThreadDetailHeader", () => ({
  ThreadDetailHeader: () => <header />,
}));

vi.mock("./useThreadDetailThread", () => ({
  useThreadDetailThread: () => ({
    hasThreadDetailBootstrapSettled: true,
    threadDetailBootstrapQuery: { isFetching: false },
    threadQuery: {
      data: THREAD,
      isFetching: false,
      isLoadingError: false,
      error: null,
    },
    unreadDividerState: { ready: true, anchor: null },
  }),
}));

vi.mock("@/hooks/queries/environment-queries", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/hooks/queries/environment-queries")
  >()),
  useEnvironment: () => ({
    data: ENVIRONMENT,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  resetFixedPanelTabsStateForTest();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function renderBentoThreadView(store: ReturnType<typeof createStore>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: (
          <DefaultPaneContextProvider
            paneId="main"
            onRequestClose={null}
            navigateInPane={() => {}}
          >
            <ThreadDetailView
              surface="pane"
              projectId={THREAD.projectId}
              threadId={THREAD.id}
              timelineEnabled={false}
            />
          </DefaultPaneContextProvider>
        ),
      },
    ],
    { initialEntries: ["/"] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <RouterProvider router={router} />
      </Provider>
    </QueryClientProvider>,
  );
}

describe("ThreadDetailView Bento session stage integration", () => {
  it("inherits project default mode and reacts to chat / split / artifact transitions", async () => {
    const store = createStore();
    store.set(bentoWorkspaceEnabledAtom, true);
    store.set(
      bentoSessionStageAtom,
      setProjectDefaultSessionMode(
        store.get(bentoSessionStageAtom),
        THREAD.projectId,
        "split",
      ),
    );

    renderBentoThreadView(store);

    const probe = await screen.findByTestId("secondary-content-probe");
    await waitFor(() => {
      expect(probe.getAttribute("data-panel-open")).toBe("true");
      expect(probe.getAttribute("data-conversation-collapsed")).toBe("false");
    });

    act(() => {
      store.set(
        bentoSessionStageAtom,
        setSessionMode(store.get(bentoSessionStageAtom), THREAD.id, "artifact"),
      );
    });

    await waitFor(() => {
      expect(probe.getAttribute("data-panel-open")).toBe("true");
      expect(probe.getAttribute("data-conversation-collapsed")).toBe("true");
    });

    act(() => {
      store.set(
        bentoSessionStageAtom,
        setSessionMode(store.get(bentoSessionStageAtom), THREAD.id, "chat"),
      );
    });

    await waitFor(() => {
      expect(probe.getAttribute("data-panel-open")).toBe("false");
      expect(probe.getAttribute("data-conversation-collapsed")).toBe("false");
    });
  });

  it("mirrors in-thread panel toggle and collapse actions back into bentoSessionStageAtom", async () => {
    const store = createStore();
    store.set(bentoWorkspaceEnabledAtom, true);

    renderBentoThreadView(store);

    const probe = await screen.findByTestId("secondary-content-probe");
    expect(probe.getAttribute("data-panel-open")).toBe("false");

    fireEvent.click(screen.getByTestId("toggle-panel-btn"));
    await waitFor(() => {
      expect(probe.getAttribute("data-panel-open")).toBe("true");
      expect(store.get(bentoSessionStageAtom).threadOverrides[THREAD.id]).toBe(
        "split",
      );
    });

    fireEvent.click(screen.getByTestId("toggle-collapse-btn"));
    await waitFor(() => {
      expect(probe.getAttribute("data-conversation-collapsed")).toBe("true");
      expect(store.get(bentoSessionStageAtom).threadOverrides[THREAD.id]).toBe(
        "artifact",
      );
    });

    fireEvent.click(screen.getByTestId("toggle-panel-btn"));
    await waitFor(() => {
      expect(probe.getAttribute("data-panel-open")).toBe("false");
      expect(probe.getAttribute("data-conversation-collapsed")).toBe("false");
      expect(store.get(bentoSessionStageAtom).threadOverrides[THREAD.id]).toBe(
        "chat",
      );
    });
  });

  it("leaves Classic mode untouched when bentoWorkspaceEnabledAtom is false", async () => {
    const store = createStore();
    store.set(bentoWorkspaceEnabledAtom, false);
    store.set(
      bentoSessionStageAtom,
      setProjectDefaultSessionMode(
        store.get(bentoSessionStageAtom),
        THREAD.projectId,
        "artifact",
      ),
    );

    renderBentoThreadView(store);

    const probe = await screen.findByTestId("secondary-content-probe");
    expect(probe.getAttribute("data-panel-open")).toBe("false");
    expect(probe.getAttribute("data-conversation-collapsed")).toBe("false");
  });
});
