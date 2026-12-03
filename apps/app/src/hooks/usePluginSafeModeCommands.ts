import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { t } from "@bb/i18n";
import { useAppCommandHandler } from "@/components/commands/AppCommandProvider";
import { appToast } from "@/components/ui/app-toast";
import {
  applyPluginSafeMode,
  invalidatePluginList,
} from "@/hooks/cache-owners/plugin-cache-owner";
import {
  setPluginSafeMode,
  usePluginSafeMode,
} from "@/hooks/queries/plugin-settings-queries";

interface ChangePluginSafeModeArgs {
  enabled: boolean;
  queryClient: QueryClient;
}

export async function changePluginSafeMode({
  enabled,
  queryClient,
}: ChangePluginSafeModeArgs): Promise<void> {
  try {
    await setPluginSafeMode(fetch, enabled).then(
      (result) => {
        applyPluginSafeMode({ queryClient, enabled: result.enabled });
        if (result.problems.length > 0) {
          appToast.warning(
            result.enabled
              ? t("appLib.plugins.safeModeOn", "Plugin safe mode is on")
              : t(
                  "appLib.plugins.someDidNotStart",
                  "Some plugins did not start",
                ),
            { description: result.problems.join("\n") },
          );
          return;
        }
        appToast.success(
          result.enabled
            ? t("appLib.plugins.safeModeOn", "Plugin safe mode is on")
            : t("appLib.plugins.safeModeOff", "Plugin safe mode is off"),
          {
            description: result.enabled
              ? t(
                  "appLib.plugins.safeModeOnDescription",
                  "Only plugins included with bb are running.",
                )
              : t(
                  "appLib.plugins.safeModeOffDescription",
                  "Your enabled plugins are running again.",
                ),
          },
        );
      },
      (error: unknown) => {
        appToast.error(
          enabled
            ? t(
                "appLib.plugins.safeModeEnableFailed",
                "Failed to turn on plugin safe mode",
              )
            : t(
                "appLib.plugins.safeModeDisableFailed",
                "Failed to turn off plugin safe mode",
              ),
          {
            description: error instanceof Error ? error.message : String(error),
          },
        );
      },
    );
  } finally {
    await invalidatePluginList({ queryClient });
  }
}

export function usePluginSafeModeCommands(): void {
  const queryClient = useQueryClient();
  const safeMode = usePluginSafeMode().data;

  function run(enabled: boolean): boolean {
    void changePluginSafeMode({ enabled, queryClient });
    return true;
  }

  useAppCommandHandler(
    "plugins.enterSafeMode",
    () => run(true),
    0,
    safeMode === false,
  );
  useAppCommandHandler(
    "plugins.exitSafeMode",
    () => run(false),
    0,
    safeMode === true,
  );
}
