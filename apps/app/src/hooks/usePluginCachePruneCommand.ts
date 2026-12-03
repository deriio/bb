import { useAppCommandHandler } from "@/components/commands/AppCommandProvider";
import { useTranslation } from "@bb/i18n/react";
import { appToast } from "@/components/ui/app-toast";
import { formatByteSize } from "@bb/shared-ui/lib/format-byte-size";
import { prunePluginCache } from "@/hooks/queries/plugin-settings-queries";

export function usePluginCachePruneCommand(): void {
  const { t, tp } = useTranslation();
  useAppCommandHandler("plugins.pruneCache", () => {
    void prunePluginCache(fetch).then(
      (result) => {
        appToast.success(
          result.removed.length === 0
            ? t("appLib.plugins.cacheClean", "Plugin cache is already clean")
            : t("appLib.plugins.cacheFreed", "Freed {size}", {
                size: formatByteSize(result.bytes),
              }),
          {
            description:
              result.removed.length === 0
                ? t(
                    "appLib.plugins.cacheCleanDescription",
                    "No installed plugin left unused versions behind.",
                  )
                : tp(
                    "appLib.plugins.cacheDeletedVersions",
                    result.removed.length,
                    {
                      one: "Deleted {count} unused cached plugin version.",
                      other: "Deleted {count} unused cached plugin versions.",
                    },
                    { count: result.removed.length },
                  ),
          },
        );
      },
      (error: unknown) => {
        appToast.error(
          t(
            "appLib.plugins.cachePruneFailed",
            "Failed to clean up plugin cache",
          ),
          {
            description: error instanceof Error ? error.message : String(error),
          },
        );
      },
    );
    return true;
  });
}
