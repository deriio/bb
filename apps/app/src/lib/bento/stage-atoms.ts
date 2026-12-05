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
