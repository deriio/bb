import { useTranslation } from "@bb/i18n/react";
import { CreateWithTemplatesButton } from "@/components/create-via-prompt-examples";
import { recordTelemetryEvent } from "@/components/onboarding/onboarding-telemetry";

export function PluginCreateButton({
  onCreate,
  onInstallFromSource,
}: {
  onCreate: (prompt?: string) => void;
  onInstallFromSource: () => void;
}) {
  const { t } = useTranslation();
  return (
    <CreateWithTemplatesButton
      kind="plugin"
      compactWhenNarrow
      label={t("pluginsUi.createButton.newPlugin", "New plugin")}
      menuActions={[
        {
          label: t(
            "pluginsUi.createButton.installFromSource",
            "Install from source",
          ),
          icon: "Download",
          onSelect: onInstallFromSource,
        },
      ]}
      onCreate={(prompt) => {
        recordTelemetryEvent({
          name: "plugin_creation_started",
          properties: {},
        });
        onCreate(prompt);
      }}
    />
  );
}
