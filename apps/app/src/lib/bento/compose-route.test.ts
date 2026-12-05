// @vitest-environment jsdom

import { createStore } from "jotai";
import { describe, expect, it, vi } from "vitest";
import { isBentoComposeLocation } from "./compose-route";
import { openNewThread } from "@/lib/split-layout/openNewThread";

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
});
