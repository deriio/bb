import { useId, type FormEvent, type RefObject } from "react";
import { useTranslation, type TranslatorFn } from "@bb/i18n/react";
import { Button } from "./button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./dialog";
import { Input } from "./input";
import { RenameDialog } from "./rename-dialog";
import {
  useRenameSession,
  type RenameController,
  type RenameSession,
} from "./inline-rename";

export function RenameSessionDialog({
  controller,
}: {
  controller: RenameController;
}) {
  const session = useRenameSession(controller);
  const open = session?.presentation === "dialog";
  return (
    <RenameDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) controller.cancel();
      }}
      shellClassName="max-w-[24rem] sm:gap-3 sm:p-5"
    >
      {(inputRef) =>
        session?.presentation === "dialog" ? (
          <RenameSessionDialogContent
            session={session}
            controller={controller}
            inputRef={inputRef}
          />
        ) : null
      }
    </RenameDialog>
  );
}

function getRenameDialogTitle(
  kind: RenameSession["kind"],
  t: TranslatorFn,
): string {
  switch (kind) {
    case "thread":
      return t("sharedUi.renameDialog.title.thread", "Rename thread");
    case "project":
      return t("sharedUi.renameDialog.title.project", "Rename project");
    case "section":
      return t("sharedUi.renameDialog.title.section", "Rename section");
    case "environment":
      return t(
        "sharedUi.renameDialog.title.environment",
        "Rename environment",
      );
    case "machine":
      return t("sharedUi.renameDialog.title.machine", "Rename machine");
  }
}

function getRenameDialogDescription(
  kind: RenameSession["kind"],
  t: TranslatorFn,
): string {
  switch (kind) {
    case "thread":
      return t(
        "sharedUi.renameDialog.description.thread",
        "Choose a new name for this thread.",
      );
    case "project":
      return t(
        "sharedUi.renameDialog.description.project",
        "Choose a new name for this project.",
      );
    case "section":
      return t(
        "sharedUi.renameDialog.description.section",
        "Choose a new name for this section.",
      );
    case "environment":
      return t(
        "sharedUi.renameDialog.description.environment",
        "Choose a new name for this environment.",
      );
    case "machine":
      return t(
        "sharedUi.renameDialog.description.machine",
        "Choose a new name for this machine.",
      );
  }
}

function RenameSessionDialogContent({
  session,
  controller,
  inputRef,
}: {
  session: RenameSession;
  controller: RenameController;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const { t } = useTranslation();
  const inputId = useId();
  const errorId = useId();
  const isPending = Boolean(session.pending);
  const title = getRenameDialogTitle(session.kind, t);
  const description = getRenameDialogDescription(session.kind, t);
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void controller.save();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <form className="space-y-3" onSubmit={handleSubmit}>
        <div className="space-y-1.5">
          <Input
            ref={inputRef}
            id={inputId}
            aria-label={session.label}
            aria-invalid={Boolean(session.error)}
            aria-describedby={session.error ? errorId : undefined}
            value={session.draft}
            placeholder={session.placeholder}
            autoCapitalize="sentences"
            autoCorrect="off"
            spellCheck={false}
            readOnly={isPending || session.cannotRetry}
            onChange={(event) => controller.change(event.target.value)}
          />
          {session.error ? (
            <p id={errorId} role="alert" className="text-sm text-destructive">
              {session.error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          {session.onClear && session.name ? (
            <Button
              type="button"
              variant="outline"
              disabled={isPending || session.cannotRetry}
              onClick={() => void controller.save(true)}
            >
              {t("sharedUi.rename.clearCustomName", "Clear custom name")}
            </Button>
          ) : null}
          <Button type="submit" disabled={isPending || session.cannotRetry}>
            {title}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
