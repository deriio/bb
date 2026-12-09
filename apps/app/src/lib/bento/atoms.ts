import { atom } from "jotai";
import {
  DEFAULT_OFFICE_DEVICE_LAYOUTS,
  OFFICE_SCOPE_KEY,
  updateSingleDevicePlacements,
  type BentoDeviceLayoutsMap,
  type BentoDeviceProfile,
  type BentoLayoutState,
  type BentoTilePlacement,
  type BentoWidgetSizingMeta,
} from "@bb/domain/bento";
import { createSyncedPreferenceAtom } from "@/lib/ui-preferences/synced-preference-atom";
import { bentoWorkspaceEnabledAtom } from "./enabled-atom";
import {
  bentoFavoriteProjectIdsAtom,
  bentoOrchestratorThreadsAtom,
  bentoSessionStageAtom,
  createLastKnownLocalStorageStore,
  lastBentoRouteAtom,
  type BentoOrchestratorThreadsState,
} from "./stage-atoms";
import type { ProjectPresetId } from "./project-presets";

export {
  bentoFavoriteProjectIdsAtom,
  bentoOrchestratorThreadsAtom,
  bentoSessionStageAtom,
  bentoWorkspaceEnabledAtom,
  lastBentoRouteAtom,
  type BentoOrchestratorThreadsState,
};

export const bentoEditModeAtom = atom<boolean>(false);

export const bentoActiveDeviceAtom = atom<BentoDeviceProfile>("desktop");

export const bentoPreviewDeviceAtom = atom<BentoDeviceProfile | null>(null);

export const DEFAULT_BENTO_LAYOUTS: BentoLayoutState = {
  [OFFICE_SCOPE_KEY]: DEFAULT_OFFICE_DEVICE_LAYOUTS,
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

export function updateScopeDevicePlacements(
  state: BentoLayoutState,
  scopeKey: string,
  defaultLayouts: BentoDeviceLayoutsMap,
  widgetsById: ReadonlyMap<string, Partial<BentoWidgetSizingMeta>>,
  device: BentoDeviceProfile,
  placements: BentoTilePlacement[],
): BentoLayoutState {
  return updateSingleDevicePlacements(
    state,
    scopeKey,
    defaultLayouts,
    widgetsById,
    device,
    placements,
  );
}

export function resetOfficeLayouts(state: BentoLayoutState): BentoLayoutState {
  return {
    ...state,
    [OFFICE_SCOPE_KEY]: DEFAULT_OFFICE_DEVICE_LAYOUTS,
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
