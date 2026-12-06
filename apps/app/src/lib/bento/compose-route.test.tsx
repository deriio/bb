// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { createStore, Provider } from "jotai";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PERSONAL_PROJECT_ID } from "@bb/domain";
import { useOpenNewThread } from "@/hooks/useOpenNewThread";
import { useRootComposeProjectId } from "@/lib/root-compose-selection";
import { bentoWorkspaceEnabledAtom } from "./enabled-atom";
import { isBentoComposeLocation } from "./compose-route";
import { openNewThread } from "@/lib/split-layout/openNewThread";

const navigateMock = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

describe("isBentoComposeLocation", () => {
  it("recognizes explicit compose query param and location state", () => {
    expect(isBentoComposeLocation({ pathname: "/", search: "?compose=1" })).toBe(
      true,
    );
    expect(
      isBentoComposeLocation({
        pathname: "/",
        search: "",
        state: { bentoComposeOpen: true },
      }),
    ).toBe(true);
    expect(isBentoComposeLocation({ pathname: "/", search: "" })).toBe(false);
    expect(
      isBentoComposeLocation({ pathname: "/projects/proj_1", search: "" }),
    ).toBe(false);
  });

  it("navigates to /?compose=1 when openNewThread is called with compose: true", () => {
    const store = createStore();
    const navigate = vi.fn();
    openNewThread({
      navigate,
      store,
      isCompact: false,
      projectId: "proj_1",
      focusPrompt: true,
      compose: true,
    });

    expect(navigate).toHaveBeenCalledWith("/?compose=1", {
      state: { focusPrompt: true },
    });
  });

  it("pre-selects the route projectId (including proj_personal) when useOpenNewThread is called from /projects/:projectId", () => {
    for (const targetProjectId of ["proj_alpha", PERSONAL_PROJECT_ID]) {
      navigateMock.mockReset();
      window.sessionStorage.clear();
      window.localStorage.clear();

      const store = createStore();
      store.set(bentoWorkspaceEnabledAtom, true);

      const wrapper = ({ children }: { children: ReactNode }) => (
        <Provider store={store}>
          <MemoryRouter initialEntries={[`/projects/${targetProjectId}`]}>
            {children}
          </MemoryRouter>
        </Provider>
      );

      const { result } = renderHook(
        () => ({
          openNew: useOpenNewThread(),
          composeProject: useRootComposeProjectId(),
        }),
        { wrapper },
      );

      act(() => {
        result.current.openNew({ focusPrompt: true });
      });

      expect(navigateMock).toHaveBeenCalledWith("/?compose=1", {
        state: { focusPrompt: true },
      });
      expect(result.current.composeProject[0]).toBe(targetProjectId);
    }
  });
});
