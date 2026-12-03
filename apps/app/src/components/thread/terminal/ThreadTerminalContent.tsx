import { useTranslation } from "@bb/i18n/react";
import { Button } from "@bb/shared-ui/button";
import type { MarkdownPreviewLinkHandler } from "@/components/ui/markdown-link";
import {
  SHORT_LIVED_STATUS_DELAY_MS,
  useSustainedFlag,
} from "@/hooks/useSustainedFlag";
import { ThreadTerminalView } from "./ThreadTerminalView";
import type { ThreadTerminalController } from "./useThreadTerminalController";

interface ThreadTerminalContentProps {
  autoFocus?: boolean;
  controller: ThreadTerminalController;
  onAutoFocusHandled?: () => void;
  onCloseStart: () => void;
  onOpenLink?: MarkdownPreviewLinkHandler;
  onRetryStart: () => void;
  onSelectionAddToChat?: (text: string) => void;
}

export function ThreadTerminalContent({
  autoFocus = false,
  controller,
  onAutoFocusHandled,
  onCloseStart,
  onOpenLink,
  onRetryStart,
  onSelectionAddToChat,
}: ThreadTerminalContentProps) {
  const { t } = useTranslation();
  if (!controller.shouldMountTerminalView) {
    return null;
  }

  if (!controller.activeSession && controller.start !== null) {
    if (controller.start.error === null) {
      return <TerminalStarting />;
    }
    return (
      <div
        role="alert"
        className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center text-sm"
      >
        <div className="space-y-1">
          <p className="font-medium text-foreground">
            {t("thread.terminal.startFailed", "Couldn't start terminal")}
          </p>
          <p className="text-muted-foreground">{controller.start.error}</p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetryStart}
          >
            {t("common.retry", "Retry")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCloseStart}
          >
            {t("common.close", "Close")}
          </Button>
        </div>
      </div>
    );
  }

  if (controller.hasTerminalQueryError) {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center text-sm text-destructive-text">
        {t("thread.terminal.loadFailed", "Failed to load terminals.")}
      </div>
    );
  }

  if (!controller.activeSession) {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
        {controller.terminalBodyMessage}
      </div>
    );
  }

  const status = controller.activeSession.status;
  if (status === "starting") {
    return <TerminalStarting />;
  }
  if (status === "exited") {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center text-sm">
        <p className="font-medium text-foreground">
          {t("thread.terminal.exited", "Terminal exited")}
        </p>
      </div>
    );
  }

  return (
    <ThreadTerminalView
      autoFocus={autoFocus}
      isPanelOpen={controller.isPanelOpen}
      onAutoFocusHandled={onAutoFocusHandled}
      onOpenLink={onOpenLink}
      onSelectionAddToChat={onSelectionAddToChat}
      onSessionChange={controller.handleActiveTerminalSessionChange}
      onTitleChange={controller.handleActiveTerminalTitleChange}
      session={controller.activeSession}
    />
  );
}

function TerminalStarting() {
  const { t } = useTranslation();
  const isSlow = useSustainedFlag(true, SHORT_LIVED_STATUS_DELAY_MS);
  return (
    <div
      aria-busy="true"
      aria-label={t("thread.terminal.starting", "Starting terminal")}
      className="flex h-full items-center justify-center px-4 text-center text-sm text-muted-foreground"
    >
      {isSlow
        ? t("thread.terminal.startingEllipsis", "Starting terminal…")
        : null}
    </div>
  );
}
