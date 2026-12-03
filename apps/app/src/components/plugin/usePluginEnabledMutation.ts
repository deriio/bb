import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "@bb/i18n/react";
import { appToast } from "@/components/ui/app-toast";
import { invalidatePluginList } from "@/hooks/cache-owners/plugin-cache-owner";
import type { PluginListItem } from "@/hooks/queries/plugin-settings-queries";
import { useSetPluginEnabled } from "./useSetPluginEnabled";

export function usePluginEnabledMutation(
  plugin: PluginListItem,
  onSettled?: () => Promise<unknown>,
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const setEnabled = useSetPluginEnabled();
  const toggle = useMutation({
    meta: { showErrorToast: false },
    mutationFn: (enabled: boolean) => setEnabled(plugin.id, enabled),
    onError: (error, enabled) => {
      appToast.error(
        enabled
          ? t("pluginsUi.enabledMutation.enableFailed", "Enabling {id} failed", {
              id: plugin.id,
            })
          : t(
              "pluginsUi.enabledMutation.disableFailed",
              "Disabling {id} failed",
              { id: plugin.id },
            ),
        {
          description: error instanceof Error ? error.message : String(error),
        },
      );
    },
    onSettled: async () => {
      await invalidatePluginList({ queryClient });
      await onSettled?.();
    },
  });
  return {
    toggle,
    enabled: toggle.isPending ? toggle.variables : plugin.enabled,
  };
}
