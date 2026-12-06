import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import { createLocalStorageSyncStorage } from "@/lib/browser-storage";
import {
  DEFAULT_BENTO_SESSION_STAGE_STATE,
  normalizeBentoSessionStageState,
  type BentoSessionStageState,
} from "./session-stage";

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

export const bentoFavoriteProjectIdsAtom = atomWithStorage<string[]>(
  "bb.bento.favoriteProjects.v1",
  [],
  undefined,
  { getOnInit: true },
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

const bentoOrchestratorThreadsStorage =
  createLocalStorageSyncStorage<BentoOrchestratorThreadsState>({
    parse: (storedValue, initialValue) => {
      if (storedValue === null) {
        return initialValue;
      }
      try {
        return normalizeBentoOrchestratorThreadsState(JSON.parse(storedValue));
      } catch {
        return initialValue;
      }
    },
    serialize: (value) => JSON.stringify(value),
  });

export const bentoOrchestratorThreadsAtom =
  atomWithStorage<BentoOrchestratorThreadsState>(
    "bb.bento.orchestratorThreads.v1",
    DEFAULT_BENTO_ORCHESTRATOR_THREADS_STATE,
    bentoOrchestratorThreadsStorage,
    { getOnInit: true },
  );
