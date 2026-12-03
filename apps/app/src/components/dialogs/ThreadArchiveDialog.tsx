import { useRef } from "react";
import { useTranslation } from "@bb/i18n/react";
import type { Thread } from "@bb/domain";
import { Button } from "@bb/shared-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";

export interface ThreadArchiveDialogTarget {
  threads: readonly Thread[];
  childThreadCount: number;
  stopsRunningWork: boolean;
}

export interface ThreadArchiveDialogProps<
  Target extends ThreadArchiveDialogTarget,
> {
  target: Target | null;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onArchive: (target: Target) => void;
}

export function ThreadArchiveDialog<Target extends ThreadArchiveDialogTarget>({
  target,
  pending,
  onOpenChange,
  onArchive,
}: ThreadArchiveDialogProps<Target>) {
  const contentRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent
        ref={contentRef}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          contentRef.current
            ?.querySelector<HTMLButtonElement>('button[type="submit"]')
            ?.focus();
        }}
      >
        {target ? (
          <ThreadArchiveDialogContent
            target={target}
            pending={pending}
            onOpenChange={onOpenChange}
            onArchive={onArchive}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

interface ThreadArchiveDialogContentProps<
  Target extends ThreadArchiveDialogTarget,
> {
  target: Target;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onArchive: (target: Target) => void;
}

export function ThreadArchiveDialogContent<
  Target extends ThreadArchiveDialogTarget,
>({
  target,
  pending,
  onOpenChange,
  onArchive,
}: ThreadArchiveDialogContentProps<Target>) {
  const { t, tp } = useTranslation();
  const { childThreadCount, threads, stopsRunningWork } = target;
  const single = threads.length === 1;
  const childCountLabel = tp(
    "dialogs.threadArchive.childCount",
    childThreadCount,
    {
      one: "{count} child thread",
      other: "{count} child threads",
    },
  );

  const childCountNode = (
    <span className="font-semibold text-foreground">{childCountLabel}</span>
  );
  const cascadeTemplate = single
    ? t(
        "dialogs.threadArchive.cascadeSingle",
        "Its {childCount} will be archived too. Archived threads stay available and can be unarchived.",
      )
    : t(
        "dialogs.threadArchive.cascadeMultiple",
        "Their {childCount} will be archived too. Archived threads stay available and can be unarchived.",
      );
  const [cascadeBefore, cascadeAfter = ""] =
    cascadeTemplate.split("{childCount}");

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) {
          onArchive(target);
        }
      }}
    >
      <DialogHeader>
        <DialogTitle>
          {single
            ? t("dialogs.threadArchive.titleSingle", "Archive thread?")
            : tp("dialogs.threadArchive.titleMultiple", threads.length, {
                one: "Archive {count} thread?",
                other: "Archive {count} threads?",
              })}
        </DialogTitle>
        <DialogDescription>
          {stopsRunningWork
            ? t(
                "dialogs.threadArchive.stopsWork",
                "This will stop current work. ",
              )
            : null}
          {cascadeBefore}
          {childCountNode}
          {cascadeAfter}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => onOpenChange(false)}
        >
          {t("dialogs.threadArchive.cancel", "Cancel")}
        </Button>
        <Button type="submit" disabled={pending}>
          {t("dialogs.threadArchive.confirm", "Archive")}
        </Button>
      </DialogFooter>
    </form>
  );
}
