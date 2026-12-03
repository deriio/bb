import { capitalize } from "@bb/thread-view";
import { useId, useState, type FormEvent, type RefObject } from "react";
import { useTranslation } from "@bb/i18n/react";
import { Button } from "@bb/shared-ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";
import { Input } from "@bb/shared-ui/input";
import { useNameValidation } from "@bb/shared-ui/rename-dialog";

interface RenameDialogContentProps {
  entityLabel: string;
  initialName: string;
  pending: boolean;
  autoCapitalize: "words" | "sentences";
  onRename: (name: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

export function RenameDialogContent({
  entityLabel,
  initialName,
  pending,
  autoCapitalize,
  onRename,
  inputRef,
}: RenameDialogContentProps) {
  const { t } = useTranslation();
  const inputId = useId();
  const [nextName, setNextName] = useState(initialName);
  const capitalizedLabel = capitalize(entityLabel);
  const emptyMessage =
    entityLabel === "project"
      ? t("dialogs.renameProject.emptyMessage", "Project name cannot be empty.")
      : entityLabel === "thread"
        ? t("dialogs.renameThread.emptyMessage", "Thread name cannot be empty.")
        : t("dialogs.rename.emptyMessage", "{label} name cannot be empty.", {
            label: capitalizedLabel,
          });
  const title =
    entityLabel === "project"
      ? t("dialogs.renameProject.title", "Rename project")
      : entityLabel === "thread"
        ? t("dialogs.renameThread.title", "Rename thread")
        : t("dialogs.rename.title", "Rename {entityLabel}", { entityLabel });
  const description =
    entityLabel === "project"
      ? t(
          "dialogs.renameProject.description",
          "Choose a new name for this project.",
        )
      : entityLabel === "thread"
        ? t(
            "dialogs.renameThread.description",
            "Choose a new name for this thread.",
          )
        : t(
            "dialogs.rename.description",
            "Choose a new name for this {entityLabel}.",
            { entityLabel },
          );
  const inputAriaLabel =
    entityLabel === "project"
      ? t("dialogs.renameProject.inputAriaLabel", "Project name")
      : entityLabel === "thread"
        ? t("dialogs.renameThread.inputAriaLabel", "Thread name")
        : t("dialogs.rename.inputAriaLabel", "{label} name", {
            label: capitalizedLabel,
          });
  const submitLabel =
    entityLabel === "project"
      ? t("dialogs.renameProject.submitLabel", "Rename project")
      : entityLabel === "thread"
        ? t("dialogs.renameThread.submitLabel", "Rename thread")
        : t("dialogs.rename.submitLabel", "Rename {entityLabel}", {
            entityLabel,
          });
  const { validationMessage, validate, clearMessage } = useNameValidation({
    emptyMessage,
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;

    const trimmedName = validate(nextName);
    if (trimmedName === null) return;

    onRename(trimmedName);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <form
        className="space-y-4"
        onSubmit={handleSubmit}
      >
        <div className="space-y-2">
          <Input
            ref={inputRef}
            id={inputId}
            aria-label={inputAriaLabel}
            value={nextName}
            autoCapitalize={autoCapitalize}
            autoCorrect="off"
            spellCheck={false}
            disabled={pending}
            onChange={(event) => {
              setNextName(event.target.value);
              clearMessage();
            }}
          />
          {validationMessage ? (
            <p className="text-sm text-destructive">{validationMessage}</p>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="submit" disabled={pending}>
            {submitLabel}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
