import { useTranslation } from "@bb/i18n/react";
import { Button } from "@bb/shared-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@bb/shared-ui/dialog";
import type { TerminalLinkTarget } from "./terminal-links";

interface TerminalLinkOpenDialogProps {
  onConfirm: (target: TerminalLinkTarget) => void;
  onOpenChange: (open: boolean) => void;
  target: TerminalLinkTarget | null;
}

export function TerminalLinkOpenDialog({
  onConfirm,
  onOpenChange,
  target,
}: TerminalLinkOpenDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={target !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        {target ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {t("thread.terminal.linkDialog.title", "Open terminal link?")}
              </DialogTitle>
              <DialogDescription>
                {t(
                  "thread.terminal.linkDialog.description",
                  "Terminal output can disguise a link destination. Check the address before opening it.",
                )}
              </DialogDescription>
            </DialogHeader>
            <div
              aria-label={t(
                "thread.terminal.linkDialog.targetAria",
                "Link target",
              )}
              className="max-h-40 overflow-y-auto break-all rounded-md border bg-muted/40 p-3 font-mono text-xs text-foreground"
            >
              {target.uri}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t("common.cancel", "Cancel")}
              </Button>
              <Button type="button" onClick={() => onConfirm(target)}>
                {t("common.open", "Open")}
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
