import { useCallback } from "react";
import { t } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import { toast } from "sonner";
import { experimental_copyToClipboard } from "@get-bb/plugin-sdk/app";
import { useCopiedFeedback } from "./copy-button";

export function useSdkClipboardCopy({
  text,
  successMessage = null,
  errorMessage,
}: {
  text: string;
  successMessage?: string | null;
  errorMessage?: string;
}) {
  const { t: translate } = useTranslation();
  const { copied, markCopied } = useCopiedFeedback();
  const resolvedErrorMessage =
    errorMessage ??
    translate("sharedUi.clipboard.failedToCopy", "Failed to copy");
  const copy = useCallback(async () => {
    if (!text || copied) return;
    if (await experimental_copyToClipboard({ text })) {
      markCopied();
      if (successMessage !== null) toast.success(successMessage);
    } else {
      toast.error(resolvedErrorMessage);
    }
  }, [copied, markCopied, resolvedErrorMessage, successMessage, text]);
  return { copied, copy };
}

export async function copyTextWithSdkToast(
  text: string,
  { successMessage }: { successMessage?: string } = {},
): Promise<void> {
  if (await experimental_copyToClipboard({ text })) {
    toast.success(successMessage ?? t("sharedUi.clipboard.copied", "Copied"));
  } else {
    toast.error(t("sharedUi.clipboard.failedToCopy", "Failed to copy"));
  }
}
