import { useTranslation } from "@bb/i18n/react";
import { useHapticsEnabled } from "@/lib/haptics";
import { useBadgeColors } from "./settings-badges";
import { SettingsSwitchRow } from "./SettingsRows";

export function HapticsSettingsRow() {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useHapticsEnabled();
  const colors = useBadgeColors();
  return (
    <SettingsSwitchRow
      label={t("mobile.device.haptics", "Haptics")}
      badge={{
        icon: "Smartphone",
        symbol: "iphone.radiowaves.left.and.right",
        color: colors.gray,
      }}
      checked={enabled}
      onCheckedChange={setEnabled}
      testID="settings-haptics"
    />
  );
}
