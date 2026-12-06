// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryClientTestHarness } from "@/test/queryClientTestHarness";
import { bentoOrchestratorThreadsAtom } from "@/lib/bento/stage-atoms";
import { BentoOrchestratorWidget } from "./BentoOrchestratorWidget";

const navigateMock = vi.hoisted(() => vi.fn());
const createThreadMutateAsyncMock = vi.hoisted(() => vi.fn());
const sendMessageMutateAsyncMock = vi.hoisted(() => vi.fn());
const useThreadMock = vi.hoisted(() => vi.fn());
const useThreadTimelineMock = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock("@/hooks/mutations/thread-runtime-mutations", () => ({
  useCreateThread: () => ({
    isPending: false,
    mutateAsync: createThreadMutateAsyncMock,
  }),
  useSendThreadMessage: () => ({
    isPending: false,
    mutateAsync: sendMessageMutateAsyncMock,
  }),
}));

vi.mock("@/hooks/queries/thread-queries", () => ({
  useThread: (...args: unknown[]) => useThreadMock(...args),
}));

vi.mock("@/hooks/queries/thread-panel-queries", () => ({
  useThreadTimeline: (...args: unknown[]) => useThreadTimelineMock(...args),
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
        threads: [],
        defaultExecutionOptions: null,
        createdAt: 1,
        updatedAt: 1,
      },
      projects: [
        {
          id: "proj_alpha",
          kind: "project",
          name: "Alpha Studio",
          sources: [{ type: "local_path", hostId: "host_1", path: "/tmp/alpha" }],
          threads: [
            {
              id: "thr_pending",
              projectId: "proj_alpha",
              title: "Pending task",
              updatedAt: 100,
              createdAt: 10,
              archivedAt: null,
              deletedAt: null,
              status: "active",
              hasPendingInteraction: true,
              lastReadAt: 50,
              latestAttentionAt: 100,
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

vi.mock("@/hooks/queries/host-queries", () => ({
  useHosts: () => ({
    data: [
      {
        id: "host_1",
        name: "Local Mac",
        status: "connected",
        kind: "persistent",
      },
    ],
  }),
  selectHosts: (hosts: unknown[] | undefined) => hosts ?? [],
  selectPrimaryHost: (hosts: Array<{ id: string }>) => hosts[0] ?? null,
}));

vi.mock("@/hooks/queries/system-queries", () => ({
  useSystemConfig: () => ({ data: { primaryHostId: "host_1" } }),
}));

vi.mock("@/hooks/queries/environment-provider-queries", () => ({
  useSystemEnvironmentProviders: () => ({
    providers: [
      {
        id: "project-checkout",
        displayName: "Local Checkout",
        machineProviderId: null,
        inputs: null,
        requires: {
          projectCheckout: true,
          gitCheckout: false,
          gitRemote: false,
          projectless: false,
        },
        availability: { status: "available" },
      },
      {
        id: "personal-workspace",
        displayName: "Personal Workspace",
        machineProviderId: null,
        inputs: null,
        requires: {
          projectCheckout: false,
          gitCheckout: false,
          gitRemote: false,
          projectless: true,
        },
        availability: { status: "available" },
      },
    ],
  }),
}));

vi.mock("@/hooks/queries/project-default-execution-options-query", () => ({
  useProjectDefaultExecutionOptions: () => ({ data: null }),
}));

vi.mock("@/hooks/useThreadCreationOptions", () => ({
  useThreadCreationOptions: () => ({
    selectedProviderId: "codex",
    selectedModel: "gpt-5.4",
    activeModel: { model: "gpt-5.4" },
    reasoningLevel: "medium",
    permissionMode: "full",
    serviceTier: undefined,
    supportsServiceTier: false,
    executionInputSources: {},
    environmentSelectionValue: "provider:project-checkout",
  }),
}));

beforeEach(() => {
  useThreadMock.mockReturnValue({ data: undefined, isError: false });
  useThreadTimelineMock.mockReturnValue({ data: undefined, isLoading: false });
});

afterEach(() => {
  cleanup();
  navigateMock.mockReset();
  createThreadMutateAsyncMock.mockReset();
  sendMessageMutateAsyncMock.mockReset();
  window.localStorage.clear();
  vi.useRealTimers();
});

describe("BentoOrchestratorWidget", () => {
  it("renders empty hint, rotates summary strip, and creates a bound project orchestrator thread on submit", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const store = createStore();
    createThreadMutateAsyncMock.mockResolvedValue({
      id: "thr_orch_proj",
      projectId: "proj_alpha",
    });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="project" projectId="proj_alpha" />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    expect(
      screen.getByTestId("bento-orchestrator-empty-hint").textContent,
    ).toContain("Оркестратор проекта");
    expect(
      screen.getByTestId("bento-orchestrator-summary-text").textContent,
    ).toContain("Ждут ответа: 1");

    act(() => {
      vi.advanceTimersByTime(4_600);
    });
    expect(
      screen.getByTestId("bento-orchestrator-summary-text").textContent,
    ).toContain("Сессий проекта: 1");

    fireEvent.click(screen.getByTestId("bento-orchestrator-dot-0"));
    expect(
      screen.getByTestId("bento-orchestrator-summary-text").textContent,
    ).toContain("Ждут ответа: 1");

    fireEvent.change(screen.getByTestId("bento-orchestrator-input"), {
      target: { value: "Проверь статус проекта" },
    });
    fireEvent.click(screen.getByTestId("bento-orchestrator-send"));

    await waitFor(() => {
      expect(createThreadMutateAsyncMock).toHaveBeenCalledTimes(1);
    });

    const request = createThreadMutateAsyncMock.mock.calls[0]?.[0];
    expect(request.projectId).toBe("proj_alpha");
    expect(request.input[0].visibility).toBe("agent-only");
    expect(request.input[0].text).toContain("Оркестратор проекта");
    expect(request.input[0].text).toContain("bb thread spawn --parent-self");
    expect(request.input[1].text).toBe("Проверь статус проекта");

    await waitFor(() => {
      expect(store.get(bentoOrchestratorThreadsAtom).projects.proj_alpha).toBe(
        "thr_orch_proj",
      );
    });
  });

  it("sends follow-up messages to an already bound office orchestrator thread and opens it on preview click", async () => {
    const store = createStore();
    store.set(bentoOrchestratorThreadsAtom, {
      office: "thr_orch_office",
      projects: {},
    });
    useThreadMock.mockReturnValue({
      data: {
        id: "thr_orch_office",
        projectId: "proj_personal",
        title: "Глава офиса",
        status: "idle",
        deletedAt: null,
      },
      isError: false,
    });
    useThreadTimelineMock.mockReturnValue({
      data: {
        rows: [
          {
            id: "row_1",
            kind: "conversation",
            role: "assistant",
            text: "Готов координировать все проекты.",
          },
        ],
      },
      isLoading: false,
    });
    sendMessageMutateAsyncMock.mockResolvedValue({ delivery: "sent" });

    const { wrapper: QueryWrapper } = createQueryClientTestHarness();

    render(
      <QueryWrapper>
        <Provider store={store}>
          <MemoryRouter>
            <BentoOrchestratorWidget scope="office" rows={2} />
          </MemoryRouter>
        </Provider>
      </QueryWrapper>,
    );

    const preview = screen.getByTestId("bento-orchestrator-preview");
    expect(preview.textContent).toContain("Готов координировать все проекты.");

    fireEvent.click(preview);
    expect(navigateMock).toHaveBeenCalledWith("/threads/thr_orch_office");

    fireEvent.change(screen.getByTestId("bento-orchestrator-input"), {
      target: { value: "Собери сводку за сегодня" },
    });
    fireEvent.keyDown(screen.getByTestId("bento-orchestrator-input"), {
      key: "Enter",
    });

    await waitFor(() => {
      expect(sendMessageMutateAsyncMock).toHaveBeenCalledWith({
        id: "thr_orch_office",
        input: [{ type: "text", text: "Собери сводку за сегодня", mentions: [] }],
        mode: "auto",
      });
    });
  });
});
