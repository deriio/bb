import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { useTranslation } from "@bb/i18n/react";
import { Icon } from "./icon";
import { cn } from "../../lib/utils";

interface OpenInEditorButtonProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "type" | "onClick" | "title"
> {
  onClick: () => void;
  label?: string;
}

export const OpenInEditorButton = forwardRef<
  HTMLButtonElement,
  OpenInEditorButtonProps
>(function OpenInEditorButton({ className, onClick, label, ...props }, ref) {
  const { t } = useTranslation();
  const resolvedLabel =
    label ?? t("sharedUi.openInEditor", "Open in editor");
  return (
    <button
      ref={ref}
      type="button"
      {...props}
      onClick={onClick}
      aria-label={resolvedLabel}
      className={cn(
        "inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-state-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
        className,
      )}
    >
      <Icon name="ExternalLink" aria-hidden className="size-3" />
    </button>
  );
});
