import { t } from "@bb/i18n";
import {
  getSettingsTargetPath,
  type SettingsNavSection,
} from "@/components/settings/settings-sections";
import type { PluginSettingsEntry } from "@/components/settings/plugin-settings-entries";
import type { PaletteAction } from "./palette-action";

interface BuildSettingsPaletteActionsArgs {
  navigate: (path: string) => void;
  pluginEntries: readonly PluginSettingsEntry[];
  sections: readonly SettingsNavSection[];
}

export function buildSettingsPaletteActions(
  args: BuildSettingsPaletteActionsArgs,
): PaletteAction[] {
  return [
    ...args.sections.map((section) => ({
      id: `settings:${section.id}`,
      bucket: "Settings" as const,
      group: t("appLib.palette.group.settings", "Settings"),
      title: t("appLib.palette.settingsSectionTitle", "{label} settings", {
        label: section.label,
      }),
      shortcut: null,
      run: () => args.navigate(getSettingsTargetPath({ section: section.id })),
    })),
    ...args.pluginEntries.map((plugin) => ({
      id: `settings:plugin:${plugin.id}`,
      bucket: "Settings" as const,
      group: t("appLib.palette.group.pluginSettings", "Plugin settings"),
      title: t("appLib.palette.settingsSectionTitle", "{label} settings", {
        label: plugin.label,
      }),
      shortcut: null,
      run: () => args.navigate(getSettingsTargetPath({ pluginId: plugin.id })),
    })),
  ];
}
