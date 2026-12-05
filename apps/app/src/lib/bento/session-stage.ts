export type BentoSessionMode = "chat" | "split" | "artifact";

export interface BentoSessionStageState {
  projectDefaults: Record<string, BentoSessionMode>;
  threadOverrides: Record<string, BentoSessionMode>;
}

export const DEFAULT_BENTO_SESSION_MODE: BentoSessionMode = "chat";

export const DEFAULT_BENTO_SESSION_STAGE_STATE: BentoSessionStageState = {
  projectDefaults: {},
  threadOverrides: {},
};

export function isBentoSessionMode(value: unknown): value is BentoSessionMode {
  return value === "chat" || value === "split" || value === "artifact";
}

function sanitizeModeRecord(
  input: unknown,
): Record<string, BentoSessionMode> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return {};
  }
  const result: Record<string, BentoSessionMode> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key.length > 0 && isBentoSessionMode(value)) {
      result[key] = value;
    }
  }
  return result;
}

export function normalizeBentoSessionStageState(
  input: unknown,
): BentoSessionStageState {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return DEFAULT_BENTO_SESSION_STAGE_STATE;
  }
  const record = input as {
    projectDefaults?: unknown;
    threadOverrides?: unknown;
  };
  return {
    projectDefaults: sanitizeModeRecord(record.projectDefaults),
    threadOverrides: sanitizeModeRecord(record.threadOverrides),
  };
}

export function resolveSessionMode(
  state: BentoSessionStageState,
  projectId: string | null | undefined,
  threadId: string | null | undefined,
  fallback: BentoSessionMode = DEFAULT_BENTO_SESSION_MODE,
): BentoSessionMode {
  if (threadId) {
    const threadOverride = state.threadOverrides[threadId];
    if (isBentoSessionMode(threadOverride)) {
      return threadOverride;
    }
  }
  if (projectId) {
    const projectDefault = state.projectDefaults[projectId];
    if (isBentoSessionMode(projectDefault)) {
      return projectDefault;
    }
  }
  return isBentoSessionMode(fallback) ? fallback : DEFAULT_BENTO_SESSION_MODE;
}

export function setSessionMode(
  state: BentoSessionStageState,
  threadId: string,
  mode: BentoSessionMode,
): BentoSessionStageState {
  if (!threadId || state.threadOverrides[threadId] === mode) {
    return state;
  }
  return {
    ...state,
    threadOverrides: {
      ...state.threadOverrides,
      [threadId]: mode,
    },
  };
}

export function clearSessionModeOverride(
  state: BentoSessionStageState,
  threadId: string,
): BentoSessionStageState {
  if (!threadId || !(threadId in state.threadOverrides)) {
    return state;
  }
  const nextOverrides = { ...state.threadOverrides };
  delete nextOverrides[threadId];
  return {
    ...state,
    threadOverrides: nextOverrides,
  };
}

export function setProjectDefaultSessionMode(
  state: BentoSessionStageState,
  projectId: string,
  mode: BentoSessionMode,
): BentoSessionStageState {
  if (!projectId || state.projectDefaults[projectId] === mode) {
    return state;
  }
  return {
    ...state,
    projectDefaults: {
      ...state.projectDefaults,
      [projectId]: mode,
    },
  };
}
