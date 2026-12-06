// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bentoFavoriteProjectIdsAtom } from "@/lib/bento/atoms";
import { bentoProjectFolderSkinsAtom } from "@/lib/bento/project-folder-skins";
import { ProjectsIndexView } from "./ProjectsIndexView";

const navigateMock = vi.hoisted(() => vi.fn());
const openCreateDialogThenMock = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock("@/hooks/useQuickCreateProject", () => ({
  useQuickCreateProjectController: () => ({
    isAvailable: true,
    openCreateDialogThen: openCreateDialogThenMock,
  }),
}));

vi.mock("@/hooks/queries/sidebar-navigation-query", () => ({
  useSidebarNavigation: () => ({
    isLoading: false,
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
          sources: [],
          threads: [
            {
              id: "thr_1",
              projectId: "proj_alpha",
              title: "Pending",
              updatedAt: 100,
              createdAt: 10,
              archivedAt: null,
              deletedAt: null,
              status: "idle",
              hasPendingInteraction: true,
              lastReadAt: 50,
              latestAttentionAt: 100,
            },
          ],
          defaultExecutionOptions: null,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "proj_beta",
          kind: "project",
          name: "Beta Legal",
          sources: [],
          threads: [],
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
  openCreateDialogThenMock.mockReset();
  window.localStorage.clear();
});

describe("ProjectsIndexView", () => {
  it("filters projects, toggles favorites, opens project bento, and triggers create dialog", () => {
    const store = createStore();

    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/projects"]}>
          <ProjectsIndexView />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByTestId("bento-project-card-proj_alpha")).toBeTruthy();
    expect(screen.getByTestId("bento-project-card-proj_beta")).toBeTruthy();

    fireEvent.click(screen.getByTestId("bento-project-star-proj_beta"));
    expect(store.get(bentoFavoriteProjectIdsAtom)).toEqual(["proj_beta"]);
    expect(navigateMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("bento-project-skin-trigger-proj_alpha"));
    fireEvent.click(screen.getByTestId("bento-folder-preset-burgundy"));
    fireEvent.click(screen.getByTestId("bento-folder-emblem-Code"));
    expect(store.get(bentoProjectFolderSkinsAtom).proj_alpha).toEqual({
      presetId: "burgundy",
      emblemIcon: "Code",
    });
    expect(navigateMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByTestId("bento-projects-search"), {
      target: { value: "Alpha" },
    });
    expect(screen.getByTestId("bento-project-card-proj_alpha")).toBeTruthy();
    expect(screen.queryByTestId("bento-project-card-proj_beta")).toBeNull();

    fireEvent.click(screen.getByTestId("bento-project-card-proj_alpha"));
    expect(navigateMock).toHaveBeenCalledWith("/projects/proj_alpha");

    fireEvent.click(screen.getByTestId("bento-add-project-btn"));
    expect(openCreateDialogThenMock).toHaveBeenCalledTimes(1);
  });
});
