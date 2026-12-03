import { useTranslation } from "@bb/i18n/react";
import { Switch } from "@bb/shared-ui/switch";
import { useAtom } from "jotai";
import { SettingsWithControl } from "@bb/shared-ui/settings-section";
import { dimInactiveSplitsAtom } from "@/lib/split-layout/atoms";

export function SplitDimmingSetting() {
  const { t } = useTranslation();
  const [dimsInactiveSplits, setDimsInactiveSplits] = useAtom(
    dimInactiveSplitsAtom,
  );
  const label = t(
    "settings.appearance.splitDimming.label",
    "Fade inactive splits",
  );

  return (
    <SettingsWithControl
      label={label}
      description={t(
        "settings.appearance.splitDimming.description",
        "Fade out splits that do not have focus.",
      )}
    >
      <Switch
        checked={dimsInactiveSplits}
        onCheckedChange={setDimsInactiveSplits}
        aria-label={label}
      />
    </SettingsWithControl>
  );
}
