import { atom } from "jotai";
import { createSyncedPreferenceAtom } from "@/lib/ui-preferences/synced-preference-atom";
import { bentoWorkspaceEnabledAtom } from "./enabled-atom";
import {
  DEFAULT_OFFICE_TIER_LAYOUTS,
  OFFICE_SCOPE_KEY,
} from "./office-catalog";
import {
  bentoFavoriteProjectIdsAtom,
  bentoOrchestratorThreadsAtom,
  bentoSessionStageAtom,
  createLastKnownLocalStorageStore,
  lastBentoRouteAtom,
  type BentoOrchestratorThreadsState,
} from "./stage-atoms";
import type { ProjectPresetId } from "./project-presets";
import type {
  BentoLayoutState,
  BentoTier,
  BentoTilePlacement,
} from "./types";

export {
  bentoFavoriteProjectIdsAtom,
  bentoOrchestratorThreadsAtom,
  bentoSessionStageAtom,
  bentoWorkspaceEnabledAtom,
  lastBentoRouteAtom,
  type BentoOrchestratorThreadsState,
};

export const bentoEditModeAtom = atom<boolean>(false);

export const bentoActiveTierAtom = atom<BentoTier>("md8");

export const DEFAULT_BENTO_LAYOUTS: BentoLayoutState = {
  [OFFICE_SCOPE_KEY]: DEFAULT_OFFICE_TIER_LAYOUTS,
};

export const bentoLayoutsAtom = createSyncedPreferenceAtom(
  "bento.layouts",
  createLastKnownLocalStorageStore<BentoLayoutState>(
    "bb.bento.layouts.v1",
    (raw) =>
      typeof raw === "object" && raw !== null && !Array.isArray(raw)
        ? (raw as BentoLayoutState)
        : null,
  ),
);

export const bentoProjectPresetsAtom = createSyncedPreferenceAtom(
  "bento.projectPresets",
  createLastKnownLocalStorageStore<Record<string, ProjectPresetId>>(
    "bb.bento.projectPresets.v1",
    (raw) =>
      typeof raw === "object" && raw !== null && !Array.isArray(raw)
        ? (raw as Record<string, ProjectPresetId>)
        : null,
  ),
);

export function updateScopeTierPlacements(
  state: BentoLayoutState,
  scopeKey: string,
  tier: BentoTier,
  placements: BentoTilePlacement[],
): BentoLayoutState {
  const existingScope = state[scopeKey] ?? {};
  return {
    ...state,
    [scopeKey]: {
      ...existingScope,
      [tier]: placements.map((placement, index) => ({
        ...placement,
        order: index,
      })),
    },
  };
}

export function resetOfficeLayouts(state: BentoLayoutState): BentoLayoutState {
  return {
    ...state,
    [OFFICE_SCOPE_KEY]: DEFAULT_OFFICE_TIER_LAYOUTS,
  };
}

export function resetScopeLayouts(
  state: BentoLayoutState,
  scopeKey: string,
): BentoLayoutState {
  if (scopeKey === OFFICE_SCOPE_KEY) {
    return resetOfficeLayouts(state);
  }
  if (!(scopeKey in state)) {
    return state;
  }
  const next = { ...state };
  delete next[scopeKey];
  return next;
}
