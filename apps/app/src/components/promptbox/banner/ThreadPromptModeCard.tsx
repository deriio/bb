import { useTranslation } from "@bb/i18n/react";
import type { ThreadTimelineActivePromptMode } from "@bb/domain";
import { CollapsibleStackCard } from "@/components/promptbox/banner/CollapsibleStackCard";

interface ThreadPromptModeCardProps {
  activePromptMode: ThreadTimelineActivePromptMode | null;
  onExitPlanMode?: () => Promise<void>;
}

export function ThreadPromptModeCard({
  activePromptMode,
  onExitPlanMode,
}: ThreadPromptModeCardProps) {
  const { t } = useTranslation();
  if (activePromptMode?.mode !== "plan") {
    return null;
  }
  const promptText = activePromptMode.prompt.trim();
  const hasPrompt = promptText.length > 0;

  return (
    <CollapsibleStackCard
      label={t("promptbox.banner.plan.label", "Plan")}
      title={t("promptbox.banner.plan.label", "Plan")}
      icon="ListTodo"
      isActive
      {...(onExitPlanMode
        ? {
            dismiss: {
              label: t("promptbox.banner.plan.exit", "Exit plan mode"),
              failureMessage: t(
                "promptbox.banner.plan.exitFailed",
                "Failed to exit Plan mode.",
              ),
              onDismiss: onExitPlanMode,
            },
          }
        : {})}
    >
      <div className="px-3 pb-2.5 pt-2">
        <p
          className="whitespace-pre-wrap text-xs leading-relaxed text-foreground/90"
          title={promptText}
        >
          {hasPrompt
            ? promptText
            : t("promptbox.banner.plan.noPrompt", "No prompt text.")}
        </p>
      </div>
    </CollapsibleStackCard>
  );
}
