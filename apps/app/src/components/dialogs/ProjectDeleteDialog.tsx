import { useTranslation } from "@bb/i18n/react";
import {
  ConfirmDeleteDialog,
  ConfirmDeleteDialogContent,
} from "@bb/shared-ui/confirm-delete-dialog";

export interface ProjectDeleteDialogTarget {
  id: string;
  name: string;
}

export interface ProjectDeleteDialogProps {
  target: ProjectDeleteDialogTarget | null;
  pending: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (projectId: string) => void;
}

export function ProjectDeleteDialog({
  target,
  pending,
  onOpenChange,
  onDelete,
}: ProjectDeleteDialogProps) {
  return (
    <ConfirmDeleteDialog open={target !== null} onOpenChange={onOpenChange}>
      {target ? (
        <ProjectDeleteDialogContent
          target={target}
          pending={pending}
          onDelete={onDelete}
        />
      ) : null}
    </ConfirmDeleteDialog>
  );
}

interface ProjectDeleteDialogContentProps {
  target: ProjectDeleteDialogTarget;
  pending: boolean;
  onDelete: (projectId: string) => void;
}

export function ProjectDeleteDialogContent({
  target,
  pending,
  onDelete,
}: ProjectDeleteDialogContentProps) {
  const { t } = useTranslation();
  return (
    <ConfirmDeleteDialogContent
      title={t("dialogs.projectDelete.title", "Remove project?")}
      description={t(
        "dialogs.projectDelete.description",
        'Remove "{name}" and all of its threads? This cannot be undone.',
        { name: target.name },
      )}
      confirmLabel={t("dialogs.projectDelete.confirm", "Remove project")}
      pending={pending}
      onConfirm={() => onDelete(target.id)}
    />
  );
}
