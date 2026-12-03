import { useMemo, useState } from "react";
import { useTranslation, type TranslatorFn } from "@bb/i18n/react";
import type { TranslationKey } from "@bb/i18n";
import type { Host } from "@bb/domain";
import type { CliSkillMachineStatus } from "@bb/server-contract";
import { Button } from "@bb/shared-ui/button";
import { Checkbox } from "@bb/shared-ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";
import { MachineStatusDot } from "@/components/machines/MachineStatusDot";

interface InstallCliSkillsDialogContentProps {
  hosts: readonly Host[];
  onCancel: () => void;
  onInstall: (hostIds: string[]) => void;
  pending: boolean;
  statusByHostId: ReadonlyMap<string, CliSkillMachineStatus>;
}

const MACHINE_STATUS_LABEL_KEYS: Record<
  CliSkillMachineStatus,
  { defaultMessage: string; key: TranslationKey } | null
> = {
  installed: {
    defaultMessage: "Installed",
    key: "settings.cliSkills.installedBadge",
  },
  outdated: {
    defaultMessage: "Out of date",
    key: "settings.cliSkills.outdatedBadge",
  },
  missing: {
    defaultMessage: "Not installed",
    key: "settings.cliSkills.notInstalledBadge",
  },
  unknown: null,
};

function isConnected(host: Host): boolean {
  return host.status === "connected";
}

function machineStatusLabel(args: {
  connected: boolean;
  status: CliSkillMachineStatus | undefined;
  t: TranslatorFn;
}): string | null {
  if (!args.connected) {
    return args.t("settings.cliSkills.dialog.disconnected", "Disconnected");
  }
  const meta =
    args.status === undefined ? null : MACHINE_STATUS_LABEL_KEYS[args.status];
  return meta === null ? null : args.t(meta.key, meta.defaultMessage);
}

function InstallCliSkillsDialogContent({
  hosts,
  onCancel,
  onInstall,
  pending,
  statusByHostId,
}: InstallCliSkillsDialogContentProps) {
  const { t } = useTranslation();
  const connectedHostIds = useMemo(
    () => hosts.filter(isConnected).map((host) => host.id),
    [hosts],
  );
  const [selectedHostIds, setSelectedHostIds] =
    useState<readonly string[]>(connectedHostIds);
  const choosable = hosts.length > 1;
  const selected = choosable
    ? selectedHostIds.filter((hostId) => connectedHostIds.includes(hostId))
    : connectedHostIds;

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t("settings.cliSkills.dialog.title", "Install bb CLI skills")}
        </DialogTitle>
        <DialogDescription>
          {choosable
            ? t(
                "settings.cliSkills.dialog.descriptionMultiple",
                "Choose the machines to install them onto. Each one gets the skills in ~/.agents/skills and ~/.claude/skills, replacing any copy already there.",
              )
            : t(
                "settings.cliSkills.dialog.descriptionSingle",
                "The skills go in ~/.agents/skills and ~/.claude/skills on {name}, replacing any copy already there.",
                {
                  name:
                    hosts[0]?.name ??
                    t(
                      "settings.cliSkills.dialog.fallbackMachine",
                      "the selected machine",
                    ),
                },
              )}
        </DialogDescription>
      </DialogHeader>

      {choosable ? (
        <div className="flex flex-col gap-1 py-1">
          {hosts.map((host) => {
            const connected = isConnected(host);
            const statusLabel = machineStatusLabel({
              connected,
              status: statusByHostId.get(host.id),
              t,
            });
            return (
              <label
                key={host.id}
                className="flex items-center gap-2.5 rounded-md px-1 py-2 text-sm has-[:disabled]:opacity-60"
              >
                <Checkbox
                  checked={selected.includes(host.id)}
                  disabled={!connected || pending}
                  onCheckedChange={(checked) =>
                    setSelectedHostIds((current) =>
                      checked === true
                        ? [...current, host.id]
                        : current.filter((hostId) => hostId !== host.id),
                    )
                  }
                  aria-label={host.name}
                />
                <MachineStatusDot connected={connected} />
                <span className="min-w-0 truncate">{host.name}</span>
                {statusLabel === null ? null : (
                  <span className="ml-auto shrink-0 text-xs text-subtle-foreground">
                    {statusLabel}
                  </span>
                )}
              </label>
            );
          })}
        </div>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={onCancel}
        >
          {t("settings.cliSkills.dialog.cancel", "Cancel")}
        </Button>
        <Button
          type="button"
          disabled={pending || selected.length === 0}
          onClick={() => onInstall([...selected])}
        >
          {pending
            ? t("settings.cliSkills.installing", "Installing…")
            : t("settings.cliSkills.install", "Install")}
        </Button>
      </DialogFooter>
    </>
  );
}

interface InstallCliSkillsDialogProps extends InstallCliSkillsDialogContentProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function InstallCliSkillsDialog({
  onOpenChange,
  open,
  ...contentProps
}: InstallCliSkillsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open ? <InstallCliSkillsDialogContent {...contentProps} /> : null}
      </DialogContent>
    </Dialog>
  );
}
