import { ExpandableText } from "@bb/shared-ui/expandable-text";
import { t } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import type { ReactNode } from "react";
import type { SystemExecutionOptionsModelLoadError } from "@bb/server-contract";
import { useUrlAnchorClickHandler } from "@/lib/url-open-routing";

interface ModelLoadErrorMessageProps {
  error: SystemExecutionOptionsModelLoadError;
  providerLabel: string;
  installUrl?: string;
}

interface FormatModelLoadErrorTextArgs {
  error: SystemExecutionOptionsModelLoadError;
  providerLabel: string;
}

export function formatModelLoadErrorSummary({
  providerLabel,
}: Pick<FormatModelLoadErrorTextArgs, "providerLabel">): string {
  return t(
    "pickers.modelLoadError.summary",
    "Could not load models for {providerLabel}.",
    { providerLabel },
  );
}

export function formatModelLoadErrorReason({
  error,
}: Pick<FormatModelLoadErrorTextArgs, "error">): string | null {
  switch (error.code) {
    case "provider_unavailable":
      return t(
        "pickers.modelLoadError.providerUnavailable",
        "Provider plugin failed to load",
      );
    case "missing_executable":
      return t("pickers.modelLoadError.missingExecutable", "CLI not found");
    case "auth_required":
      return t("pickers.modelLoadError.authRequired", "Not signed in");
    case "timeout":
      return t("pickers.modelLoadError.timeout", "Timed out");
    case "failed":
      return error.detail;
  }
}

export function formatModelLoadErrorText(
  args: FormatModelLoadErrorTextArgs,
): string {
  const summary = formatModelLoadErrorSummary(args);
  const reason = formatModelLoadErrorReason(args);
  return reason === null ? summary : `${summary} ${reason}.`;
}

export function formatModelLoadErrorTitle(
  args: FormatModelLoadErrorTextArgs,
): string {
  const summary = formatModelLoadErrorSummary(args);
  const detail = args.error.detail ?? formatModelLoadErrorReason(args);
  return detail === null ? summary : `${summary}\n${detail}`;
}

export function ModelLoadErrorMessage({
  error,
  providerLabel,
  installUrl,
}: ModelLoadErrorMessageProps): ReactNode {
  const { t } = useTranslation();
  const helpUrl = error.code === "missing_executable" ? installUrl : undefined;
  const handleHelpLinkClick = useUrlAnchorClickHandler(helpUrl);
  const reason = formatModelLoadErrorReason({ error });
  const signInGuidance =
    error.code === "auth_required" && error.detail !== reason
      ? error.detail
      : null;

  return (
    <>
      <span className="block">
        {formatModelLoadErrorSummary({ providerLabel })}
      </span>
      {reason === null ? null : (
        <ExpandableText
          expandLabel={t(
            "pickers.modelLoadError.showDetails",
            "Show details",
          )}
          className="mt-1 opacity-80"
        >
          {helpUrl === undefined ? (
            reason
          ) : (
            <a
              href={helpUrl}
              target="_blank"
              rel="noreferrer"
              onClick={handleHelpLinkClick}
              className="underline underline-offset-2 hover:text-foreground"
            >
              {reason}
            </a>
          )}
        </ExpandableText>
      )}
      {signInGuidance === null ? null : (
        <ExpandableText
          expandLabel={t(
            "pickers.modelLoadError.showDetails",
            "Show details",
          )}
          className="mt-1 opacity-80"
        >
          {signInGuidance}
        </ExpandableText>
      )}
    </>
  );
}
