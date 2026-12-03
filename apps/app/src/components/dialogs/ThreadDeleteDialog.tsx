import { useTranslation } from "@bb/i18n/react";
import type { Thread } from "@bb/domain";
import {
  ConfirmDeleteDialog,
  ConfirmDeleteDialogContent,
} from "@bb/shared-ui/confirm-delete-dialog";

export interface ThreadDeleteDialogTarget {
  threads: readonly Thread[];
  childThreadCount?: number;
}

export interface ThreadDeleteDialogProps<
  Target extends ThreadDeleteDialogTarget,
> {
  target: Target | null;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (target: Target) => void;
}

export function ThreadDeleteDialog<Target extends ThreadDeleteDialogTarget>({
  target,
  pending,
  onOpenChange,
  onDelete,
}: ThreadDeleteDialogProps<Target>) {
  return (
    <ConfirmDeleteDialog open={target !== null} onOpenChange={onOpenChange}>
      {target ? (
        <ThreadDeleteDialogContent
          target={target}
          pending={pending}
          onOpenChange={onOpenChange}
          onDelete={onDelete}
        />
      ) : null}
    </ConfirmDeleteDialog>
  );
}

interface ThreadDeleteDialogContentProps<
  Target extends ThreadDeleteDialogTarget,
> {
  target: Target;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (target: Target) => void;
}

export function ThreadDeleteDialogContent<
  Target extends ThreadDeleteDialogTarget,
>({
  target,
  pending,
  onOpenChange,
  onDelete,
}: ThreadDeleteDialogContentProps<Target>) {
  const { t, tp } = useTranslation();
  const single = target.threads.length === 1;
  const childCountLabel = target.childThreadCount
    ? tp("dialogs.threadDelete.childCount", target.childThreadCount, {
        one: "{count} child thread",
        other: "{count} child threads",
      })
    : null;

  return (
    <ConfirmDeleteDialogContent
      title={
        single
          ? t("dialogs.threadDelete.titleSingle", "Delete thread?")
          : tp("dialogs.threadDelete.titleMultiple", target.threads.length, {
              one: "Delete {count} thread?",
              other: "Delete {count} threads?",
            })
      }
      description={
        <>
          {childCountLabel
            ? single
              ? t(
                  "dialogs.threadDelete.cascadeSingle",
                  "Its {childCount} will be deleted too. ",
                  { childCount: childCountLabel },
                )
              : t(
                  "dialogs.threadDelete.cascadeMultiple",
                  "Their {childCount} will be deleted too. ",
                  { childCount: childCountLabel },
                )
            : null}
          {t("dialogs.threadDelete.irreversible", "This action cannot be undone.")}
        </>
      }
      confirmLabel={
        single
          ? t("dialogs.threadDelete.confirmSingle", "Delete thread")
          : tp("dialogs.threadDelete.confirmMultiple", target.threads.length, {
              one: "Delete {count} thread",
              other: "Delete {count} threads",
            })
      }
      pending={pending}
      onConfirm={() => onDelete(target)}
      onCancel={() => onOpenChange(false)}
    />
  );
}
