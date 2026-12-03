import type {
  PendingInteraction,
  PendingInteractionUserQuestionQuestion,
} from "@bb/domain";
import {
  isApprovalPendingInteractionPayload,
  isUserQuestionPendingInteractionPayload,
} from "@bb/domain";
import { t } from "@bb/i18n";
import { assertNever } from "./assert-never.js";
import { describePendingInteractionToolUse } from "./pending-interaction-tool-use.js";

interface FormatPendingInteractionSummaryArgs {
  interaction: PendingInteraction;
}

interface FormatPendingInteractionUserQuestionOptionLabelArgs {
  question: PendingInteractionUserQuestionQuestion;
  value: string;
}

export function formatPendingInteractionUserQuestionOptionLabel({
  question,
  value,
}: FormatPendingInteractionUserQuestionOptionLabelArgs): string {
  return (
    question.options?.find((option) => option.value === value)?.label ?? value
  );
}

export function formatPendingInteractionSummary(
  args: FormatPendingInteractionSummaryArgs,
): string {
  const { interaction } = args;

  if (isUserQuestionPendingInteractionPayload(interaction.payload)) {
    return (
      interaction.payload.questions[0]?.prompt ??
      t("coreUi.pending.userAnswerRequested", "User answer requested")
    );
  }

  if (!isApprovalPendingInteractionPayload(interaction.payload)) {
    return interaction.payload.title;
  }

  if (interaction.payload.reason) {
    return interaction.payload.reason;
  }

  switch (interaction.payload.subject.kind) {
    case "command":
      return interaction.payload.subject.command;
    case "file_change":
      return t(
        "coreUi.pending.fileChangesPending",
        "File changes pending approval",
      );
    case "plan":
      return t("coreUi.pending.planReady", "Plan ready for review");
    case "tool_use":
      return describePendingInteractionToolUse({
        ...interaction.payload,
        subject: interaction.payload.subject,
      }).title;
    case "permission_grant":
      break;
    default:
      return assertNever(interaction.payload.subject);
  }

  return (
    interaction.payload.subject.toolName ??
    t("coreUi.pending.permissionRequest", "Permission request")
  );
}
