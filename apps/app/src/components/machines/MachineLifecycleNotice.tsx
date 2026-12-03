import { useTranslation } from "@bb/i18n/react";
import type { MachineLifecycle } from "@bb/domain";
import { cn } from "@bb/shared-ui/lib/utils";

export type MachineLifecycleNoticeState = Pick<MachineLifecycle, "phase"> & {
  message: string | null;
};

export function MachineLifecycleNoticeContent({
  notice,
}: {
  notice: MachineLifecycleNoticeState | null;
}) {
  const { t } = useTranslation();
  if (notice === null || notice.message === null) return null;
  return (
    <p
      role="status"
      aria-label={t(
        "machines.lifecycle.maintenanceAriaLabel",
        "Machine maintenance",
      )}
      className={cn(
        "min-w-0 text-xs",
        notice.phase === "suspending" || notice.phase === "resuming"
          ? "text-subtle-foreground"
          : "text-destructive-text",
      )}
    >
      {notice.message}
    </p>
  );
}
