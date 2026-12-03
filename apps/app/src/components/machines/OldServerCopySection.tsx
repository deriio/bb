import { useState } from "react";
import { t } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import type { Host, LastServerMove } from "@bb/domain";
import { Button } from "@bb/shared-ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";
import { ConfirmDeleteDialog } from "@bb/shared-ui/confirm-delete-dialog";
import { appToast } from "@/components/ui/app-toast";
import {
  SettingsRow,
  SettingsRowList,
  SettingsSection,
} from "@bb/shared-ui/settings-section";
import { useDeleteOldServerCopy } from "@/hooks/mutations/server-move-mutations";
import { getMutationErrorMessage } from "@/lib/mutation-errors";

export function hasOldServerCopy(
  host: Host,
  lastMove: LastServerMove | null,
): lastMove is LastServerMove {
  return (
    lastMove !== null &&
    lastMove.fromHostId === host.id &&
    lastMove.oldCopyDeletedAt === null
  );
}

export function oldServerCopyDescription(
  host: Host,
  lastMove: LastServerMove,
): string {
  const base = t(
    "machines.oldServerCopy.description",
    "The server moved from {fromName} to {toName}. The old server data is still on {fromName}, locked so bb won't start a server from it. Keep it as a backup, or delete it once the new server works.",
    { fromName: host.name, toName: lastMove.toHostName },
  );
  return host.status === "connected"
    ? base
    : t(
        "machines.oldServerCopy.descriptionOfflineSuffix",
        "{base} {name} has to be online to delete it.",
        { base, name: host.name },
      );
}

export function OldServerCopySection({
  host,
  lastMove,
}: {
  host: Host;
  lastMove: LastServerMove;
}) {
  const { t } = useTranslation();
  const deleteOldCopy = useDeleteOldServerCopy();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <OldServerCopySectionView
        host={host}
        lastMove={lastMove}
        onDelete={() => {
          deleteOldCopy.reset();
          setConfirmOpen(true);
        }}
      />
      <ConfirmDeleteDialog
        modal={false}
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!open && !deleteOldCopy.isPending) {
            deleteOldCopy.reset();
            setConfirmOpen(false);
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {t(
              "machines.oldServerCopy.confirmTitle",
              "Delete the old server copy?",
            )}
          </DialogTitle>
          <DialogDescription>
            {t(
              "machines.oldServerCopy.confirmDescription",
              "This permanently deletes the database, settings and plugin data {fromName} kept when the server moved to {toName}. The server on {toName} is not affected.",
              { fromName: host.name, toName: lastMove.toHostName },
            )}
          </DialogDescription>
        </DialogHeader>
        {deleteOldCopy.isError ? (
          <p className="text-sm text-destructive-text" role="alert">
            {getMutationErrorMessage({
              error: deleteOldCopy.error,
              fallbackMessage: t(
                "machines.oldServerCopy.deleteError",
                "Couldn't delete the old server copy on {name}.",
                { name: host.name },
              ),
            })}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="destructive"
            disabled={deleteOldCopy.isPending}
            onClick={() =>
              deleteOldCopy.mutate(host.id, {
                onSuccess: (result) => {
                  setConfirmOpen(false);
                  appToast.success(
                    result.deleted
                      ? t(
                          "machines.oldServerCopy.deletedToast",
                          "Deleted the old server copy on {name}",
                          { name: host.name },
                        )
                      : t(
                          "machines.oldServerCopy.noneLeftToast",
                          "No old server copy was left on {name}",
                          { name: host.name },
                        ),
                  );
                },
              })
            }
          >
            {deleteOldCopy.isPending
              ? t("machines.oldServerCopy.deleting", "Deleting…")
              : t("machines.oldServerCopy.deleteButton", "Delete old copy")}
          </Button>
        </DialogFooter>
      </ConfirmDeleteDialog>
    </>
  );
}

export function OldServerCopySectionView({
  host,
  lastMove,
  onDelete,
}: {
  host: Host;
  lastMove: LastServerMove;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SettingsSection
      title={t("machines.oldServerCopy.sectionTitle", "Old server copy")}
      description={oldServerCopyDescription(host, lastMove)}
    >
      <SettingsRowList>
        <SettingsRow>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={host.status !== "connected"}
            onClick={onDelete}
          >
            {t("machines.oldServerCopy.deleteButton", "Delete old copy")}
          </Button>
        </SettingsRow>
      </SettingsRowList>
    </SettingsSection>
  );
}
