import type { IconName } from "@bb/shared-ui/icon";
import {
  BENTO_PROJECT_PRESET_SPECS,
  buildProjectPresetDeviceLayouts,
  buildProjectPresetPlacementsForDevice,
  resolveBentoProjectPreset,
  type BentoProjectPresetId,
  type BentoProjectPresetSpec,
  type BentoProjectPresetTileSpec,
} from "@bb/domain/bento";

export type ProjectPresetId = BentoProjectPresetId;
export type ProjectPresetTileSpec = BentoProjectPresetTileSpec;

export interface ProjectWorkspacePreset extends BentoProjectPresetSpec {
  icon: IconName;
}

export const PROJECT_WORKSPACE_PRESETS: readonly ProjectWorkspacePreset[] =
  BENTO_PROJECT_PRESET_SPECS.map((preset) => ({
    ...preset,
    icon: preset.icon as IconName,
  }));

export const resolveProjectPreset = resolveBentoProjectPreset;
export {
  buildProjectPresetDeviceLayouts,
  buildProjectPresetPlacementsForDevice,
};
