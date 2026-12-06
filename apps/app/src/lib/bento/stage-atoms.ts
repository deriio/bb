import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { createLocalStorageSyncStorage } from "@/lib/browser-storage";
import {
  createSyncedPreferenceAtom,
  type LastKnownPreferenceStore,
} from "@/lib/ui-preferences/synced-preference-atom";
import {
  DEFAULT_BENTO_SESSION_STAGE_STATE,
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

export const lastBentoRouteAtom = atom<string>("/");

const bentoSessionStageStorage =
  createLocalStorageSyncStorage<BentoSessionStageState>({
    parse: (storedValue, initialValue) => {
      if (storedValue === null) {
        return initialValue;
      }
      try {
        return normalizeBentoSessionStageState(JSON.parse(storedValue));
      } catch {
        return initialValue;
      }
    },
    serialize: (value) => JSON.stringify(value),
  });

export const bentoSessionStageAtom = atomWithStorage<BentoSessionStageState>(
  "bb.bento.sessionStage.v1",
  DEFAULT_BENTO_SESSION_STAGE_STATE,
  bentoSessionStageStorage,
  { getOnInit: true },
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
