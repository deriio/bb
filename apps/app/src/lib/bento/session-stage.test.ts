import { describe, expect, it } from "vitest";
import {
  clearSessionModeOverride,
  DEFAULT_BENTO_SESSION_MODE,
  DEFAULT_BENTO_SESSION_STAGE_STATE,
  normalizeBentoSessionStageState,
  resolveSessionMode,
  setProjectDefaultSessionMode,
  setSessionMode,
} from "./session-stage";

describe("session-stage", () => {
  it("resolves fallback when neither thread override nor project default exists", () => {
    expect(
      resolveSessionMode(DEFAULT_BENTO_SESSION_STAGE_STATE, "proj_1", "thr_1"),
    ).toBe(DEFAULT_BENTO_SESSION_MODE);
    expect(
      resolveSessionMode(
        DEFAULT_BENTO_SESSION_STAGE_STATE,
        "proj_1",
        "thr_1",
        "split",
      ),
    ).toBe("split");
  });

  it("inherits project default when thread has no override", () => {
    const state = setProjectDefaultSessionMode(
      DEFAULT_BENTO_SESSION_STAGE_STATE,
      "proj_1",
      "split",
    );
    expect(resolveSessionMode(state, "proj_1", "thr_1")).toBe("split");
    expect(resolveSessionMode(state, "proj_1", "thr_2")).toBe("split");
    expect(resolveSessionMode(state, "proj_2", "thr_3")).toBe(
      DEFAULT_BENTO_SESSION_MODE,
    );
  });

  it("prefers thread override over project default", () => {
    let state = setProjectDefaultSessionMode(
      DEFAULT_BENTO_SESSION_STAGE_STATE,
      "proj_1",
      "split",
    );
    state = setSessionMode(state, "thr_1", "artifact");

    expect(resolveSessionMode(state, "proj_1", "thr_1")).toBe("artifact");
    expect(resolveSessionMode(state, "proj_1", "thr_2")).toBe("split");

    const cleared = clearSessionModeOverride(state, "thr_1");
    expect(resolveSessionMode(cleared, "proj_1", "thr_1")).toBe("split");
  });

  it("keeps referential identity on no-op updates and ignores empty ids", () => {
    const state = setSessionMode(
      DEFAULT_BENTO_SESSION_STAGE_STATE,
      "thr_1",
      "split",
    );
    expect(setSessionMode(state, "thr_1", "split")).toBe(state);
    expect(setSessionMode(state, "", "artifact")).toBe(state);
    expect(setProjectDefaultSessionMode(state, "", "artifact")).toBe(state);

    const withProject = setProjectDefaultSessionMode(state, "proj_1", "chat");
    expect(setProjectDefaultSessionMode(withProject, "proj_1", "chat")).toBe(
      withProject,
    );
    expect(clearSessionModeOverride(state, "missing")).toBe(state);
  });

  it("sanitizes corrupted persisted payloads safely", () => {
    expect(normalizeBentoSessionStageState(null)).toEqual(
      DEFAULT_BENTO_SESSION_STAGE_STATE,
    );
    expect(
      normalizeBentoSessionStageState({
        projectDefaults: { proj_1: "split", proj_bad: "invalid", "": "chat" },
        threadOverrides: { thr_1: "artifact", thr_bad: 123 },
      }),
    ).toEqual({
      projectDefaults: { proj_1: "split" },
      threadOverrides: { thr_1: "artifact" },
    });
  });
});
