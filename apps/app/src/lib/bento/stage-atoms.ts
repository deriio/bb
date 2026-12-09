import { atom } from "jotai";
import {
  createSyncedPreferenceAtom,
  type LastKnownPreferenceStore,
  type LegacyPreferenceStore,
} from "@/lib/ui-preferences/synced-preference-atom";
import {
  normalizeBentoSessionStageState,
  type BentoSessionStageState,
} from "./session-stage";

export function createLastKnownLocalStorageStore<Value>(
  storageKey: string,
  parse: (raw: unknown) => Value | null,
): LastKnownPreferenceStore<Value> {
  return {
    read: () => {
      if (typeof window === "undefined") return null;
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw === null) return null;
        return parse(JSON.parse(raw));
      } catch {
        return null;
      }
    },
    write: (value) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(value));
      } catch {
        return;
      }
    },
  };
}

export function createMigratingLegacyStore<Value>(
  storageKey: string,
  parse: (raw: unknown) => Value | null,
): LegacyPreferenceStore<Value> {
  const sentinelKey = `${storageKey}.migrated`;
  let snapshot: Value | null = null;
  let cleared = false;
  if (typeof window !== "undefined") {
    try {
      if (window.localStorage.getItem(sentinelKey) === "1") {
        cleared = true;
      } else {
        const raw = window.localStorage.getItem(storageKey);
        snapshot = raw === null ? null : parse(JSON.parse(raw));
      }
    } catch {
      snapshot = null;
    }
  }
  return {
    read: () => (cleared ? null : snapshot),
    clear: () => {
      cleared = true;
      snapshot = null;
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(sentinelKey, "1");
      } catch {
        return;
      }
    },
  };
}

export const lastBentoRouteAtom = atom<string>("/");

export const bentoSessionStageAtom = createSyncedPreferenceAtom(
  "bento.sessionStage",
  createLastKnownLocalStorageStore<BentoSessionStageState>(
    "bb.bento.sessionStage.v1",
    (raw) =>
      typeof raw === "object" && raw !== null && !Array.isArray(raw)
        ? normalizeBentoSessionStageState(raw)
        : null,
  ),
  createMigratingLegacyStore<BentoSessionStageState>(
    "bb.bento.sessionStage.v1",
    (raw) =>
      typeof raw === "object" && raw !== null && !Array.isArray(raw)
        ? normalizeBentoSessionStageState(raw)
        : null,
  ),
);

export const bentoFavoriteProjectIdsAtom = createSyncedPreferenceAtom(
  "bento.favoriteProjects",
  createLastKnownLocalStorageStore<string[]>(
    "bb.bento.favoriteProjects.v1",
    (raw) =>
      Array.isArray(raw)
        ? raw.filter((item): item is string => typeof item === "string")
        : null,
  ),
);

export interface BentoOrchestratorThreadsState {
  office: string | null;
  projects: Record<string, string>;
}

export const DEFAULT_BENTO_ORCHESTRATOR_THREADS_STATE: BentoOrchestratorThreadsState =
  {
    office: null,
    projects: {},
  };

export function normalizeBentoOrchestratorThreadsState(
  raw: unknown,
): BentoOrchestratorThreadsState {
  if (typeof raw !== "object" || raw === null) {
    return DEFAULT_BENTO_ORCHESTRATOR_THREADS_STATE;
  }
  const candidate = raw as { office?: unknown; projects?: unknown };
  const office =
    typeof candidate.office === "string" && candidate.office.trim().length > 0
      ? candidate.office
      : null;
  const projects: Record<string, string> = {};
  if (typeof candidate.projects === "object" && candidate.projects !== null) {
    for (const [projectId, threadId] of Object.entries(candidate.projects)) {
      if (
        typeof projectId === "string" &&
        projectId.length > 0 &&
        typeof threadId === "string" &&
        threadId.trim().length > 0
      ) {
        projects[projectId] = threadId;
      }
    }
  }
  return { office, projects };
}

export const bentoOrchestratorThreadsAtom = createSyncedPreferenceAtom(
  "bento.orchestratorThreads",
  createLastKnownLocalStorageStore<BentoOrchestratorThreadsState>(
    "bb.bento.orchestratorThreads.v1",
    (raw) => normalizeBentoOrchestratorThreadsState(raw),
  ),
);
