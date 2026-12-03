import { useTranslation } from "@bb/i18n/react";
import { useMemo } from "react";
import { View } from "react-native";
import { useTheme, type ThemeModePreference } from "@/theme";
import { GroupedScreen } from "./GroupedScreen";
import { SegmentedChoice } from "./SegmentedChoice";
import { SettingsSection } from "./SettingsRows";

export function AppearanceSettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const modes = useMemo<
    readonly { value: ThemeModePreference; label: string }[]
  >(
    () => [
      { value: "system", label: t("mobile.appearance.mode.system", "System") },
      { value: "light", label: t("mobile.appearance.mode.light", "Light") },
      { value: "dark", label: t("mobile.appearance.mode.dark", "Dark") },
    ],
    [t],
  );
  return (
    <GroupedScreen testID="appearance-settings-screen">
      <SettingsSection
        title={t("mobile.appearance.mode.title", "Mode")}
        footnote={t(
          "mobile.appearance.mode.footnote",
          "Applies to this phone's own screens. The web interface follows the appearance you set on the server.",
        )}
      >
        <View className="px-4 py-3" testID="appearance-mode">
          <SegmentedChoice
            options={modes}
            value={theme.preference}
            onChange={(mode) => theme.setMode(mode)}
            testIDPrefix="appearance-mode"
          />
        </View>
      </SettingsSection>
    </GroupedScreen>
  );
}
