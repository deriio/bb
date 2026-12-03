import type { ProviderErrorCategory } from "@bb/domain";
import { t } from "@bb/i18n";
import type { EventProjectionErrorMessage } from "./event-projection-types.js";

interface TimelineErrorDisplay {
  title: string;
  detail: string | null;
}

function getProviderErrorCategoryTitle(category: ProviderErrorCategory): string {
  switch (category) {
    case "active-turn-not-steerable":
      return t(
        "threadView.error.category.activeTurnNotSteerable",
        "Turn is not steerable",
      );
    case "bad-request":
      return t(
        "threadView.error.category.badRequest",
        "Provider rejected request",
      );
    case "billing":
      return t("threadView.error.category.billing", "Provider billing issue");
    case "budget-exceeded":
      return t(
        "threadView.error.category.budgetExceeded",
        "Provider budget exceeded",
      );
    case "connection-failed":
      return t(
        "threadView.error.category.connectionFailed",
        "Provider connection failed",
      );
    case "context-window-exceeded":
      return t(
        "threadView.error.category.contextWindowExceeded",
        "Context window exceeded",
      );
    case "internal":
      return t("threadView.error.category.internal", "Provider internal error");
    case "max-output-tokens":
      return t(
        "threadView.error.category.maxOutputTokens",
        "Provider output token limit reached",
      );
    case "max-turns":
      return t("threadView.error.category.maxTurns", "Maximum turns reached");
    case "overloaded":
      return t("threadView.error.category.overloaded", "Provider overloaded");
    case "policy":
      return t(
        "threadView.error.category.policy",
        "Provider policy blocked request",
      );
    case "rate-limit":
      return t(
        "threadView.error.category.rateLimit",
        "Provider rate limit reached",
      );
    case "sandbox":
      return t("threadView.error.category.sandbox", "Provider sandbox error");
    case "stream-disconnected":
      return t(
        "threadView.error.category.streamDisconnected",
        "Provider stream disconnected",
      );
    case "structured-output-retries":
      return t(
        "threadView.error.category.structuredOutputRetries",
        "Structured output retries exhausted",
      );
    case "thread-rollback-failed":
      return t(
        "threadView.error.category.threadRollbackFailed",
        "Thread rollback failed",
      );
    case "too-many-failed-attempts":
      return t(
        "threadView.error.category.tooManyFailedAttempts",
        "Provider failed after too many attempts",
      );
    case "unauthorized":
      return t(
        "threadView.error.category.unauthorized",
        "Provider authorization failed",
      );
    case "unknown":
      return t("threadView.error.category.unknown", "Provider error");
  }
}

const MAX_ERROR_TITLE_LENGTH = 80;

const reconnectProgressPattern = /^Reconnecting\.\.\.\s+(\d+\/\d+)$/u;

interface ReconnectDisplay {
  progress: string;
  cause: string | null;
}

function reconnectDisplay(
  message: EventProjectionErrorMessage,
): ReconnectDisplay | null {
  if (message.detail === null) {
    return null;
  }
  const [first, ...rest] = message.detail.split("\n");
  if (first === undefined) {
    return null;
  }
  const match = reconnectProgressPattern.exec(first.trim());
  if (!match?.[1]) {
    return null;
  }
  return {
    progress: t(
      "threadView.error.reconnectingProgress",
      "Reconnecting... {progress}",
      { progress: match[1] },
    ),
    cause: nonEmpty(rest.join("\n")),
  };
}

export function buildTimelineErrorDisplay(
  message: EventProjectionErrorMessage,
): TimelineErrorDisplay {
  const reconnect = reconnectDisplay(message);
  if (reconnect) {
    return { title: reconnect.progress, detail: reconnect.cause };
  }

  const { title, detail } = resolveErrorTitleDetail(message);
  if (title.length <= MAX_ERROR_TITLE_LENGTH) {
    return { title, detail };
  }
  return {
    title: genericErrorTitle(message.rawType),
    detail: detail ?? title,
  };
}

function resolveErrorTitleDetail(
  message: EventProjectionErrorMessage,
): TimelineErrorDisplay {
  if (
    message.rawType === "provider/error" &&
    message.providerErrorInfo &&
    message.providerErrorInfo.category !== "unknown"
  ) {
    const title = getProviderErrorCategoryTitle(
      message.providerErrorInfo.category,
    );
    return { title, detail: detailBeyondTitle(message.detail, title) };
  }

  if (message.rawType === "provider/error") {
    const content = message.detail ?? message.message;
    return { title: content, detail: null };
  }

  return {
    title: message.message,
    detail: detailBeyondTitle(message.detail, message.message),
  };
}

function genericErrorTitle(rawType: string): string {
  return rawType === "provider/error"
    ? t("threadView.error.providerGeneric", "Provider error")
    : t("threadView.error.systemGeneric", "System error");
}

function detailBeyondTitle(
  detail: string | null,
  title: string,
): string | null {
  if (detail === null || detail.trim() === title.trim()) {
    return null;
  }
  return detail;
}

function nonEmpty(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
