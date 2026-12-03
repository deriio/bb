import type { GitCheckoutRef } from "@bb/domain";
import { t } from "@bb/i18n";

const SHORT_SHA_LENGTH = 7;

export interface WorkspaceCheckoutDisplay {
  copyErrorMessage: string | null;
  copyLabel: string | null;
  copySuccessMessage: string | null;
  copyValue: string | null;
  label: string;
  rowLabel: string;
  title: string;
}

interface FormatWorkspaceCheckoutDisplayArgs {
  checkout: GitCheckoutRef;
}

function shortSha(sha: string): string {
  return sha.slice(0, SHORT_SHA_LENGTH);
}

export function formatWorkspaceCheckoutDisplay({
  checkout,
}: FormatWorkspaceCheckoutDisplayArgs): WorkspaceCheckoutDisplay {
  switch (checkout.kind) {
    case "branch":
      return {
        copyErrorMessage: t(
          "sharedUi.checkout.copyBranchError",
          "Failed to copy branch name",
        ),
        copyLabel: t("sharedUi.checkout.copyBranchLabel", "Copy branch name"),
        copySuccessMessage: t(
          "sharedUi.checkout.copyBranchSuccess",
          "Branch name copied",
        ),
        copyValue: checkout.branchName,
        label: checkout.branchName,
        rowLabel: t("sharedUi.checkout.rowLabelBranch", "Branch"),
        title: t(
          "sharedUi.checkout.copyBranchTitle",
          "Copy branch name: {branch}",
          { branch: checkout.branchName },
        ),
      };
    case "detached":
      if (checkout.headSha === null) {
        return {
          copyErrorMessage: null,
          copyLabel: null,
          copySuccessMessage: null,
          copyValue: null,
          label: t("sharedUi.checkout.detachedHead", "detached HEAD"),
          rowLabel: t("sharedUi.checkout.rowLabelCheckout", "Checkout"),
          title: t("sharedUi.checkout.detachedHeadTitle", "Detached HEAD"),
        };
      }
      return {
        copyErrorMessage: t(
          "sharedUi.checkout.copyShaError",
          "Failed to copy commit SHA",
        ),
        copyLabel: t("sharedUi.checkout.copyShaLabel", "Copy commit SHA"),
        copySuccessMessage: t(
          "sharedUi.checkout.copyShaSuccess",
          "Commit SHA copied",
        ),
        copyValue: checkout.headSha,
        label: t("sharedUi.checkout.detachedShaLabel", "detached {sha}", {
          sha: shortSha(checkout.headSha),
        }),
        rowLabel: t("sharedUi.checkout.rowLabelCheckout", "Checkout"),
        title: t("sharedUi.checkout.detachedShaTitle", "Detached HEAD: {sha}", {
          sha: checkout.headSha,
        }),
      };
    case "unborn":
      return {
        copyErrorMessage: null,
        copyLabel: null,
        copySuccessMessage: null,
        copyValue: null,
        label:
          checkout.branchName !== null
            ? t(
                "sharedUi.checkout.emptyBranchLabel",
                "{branch} (empty)",
                { branch: checkout.branchName },
              )
            : t("sharedUi.checkout.emptyRepoLabel", "empty repo"),
        rowLabel: t("sharedUi.checkout.rowLabelCheckout", "Checkout"),
        title:
          checkout.branchName !== null
            ? t(
                "sharedUi.checkout.emptyBranchTitle",
                "Empty branch: {branch}",
                { branch: checkout.branchName },
              )
            : t("sharedUi.checkout.emptyRepoTitle", "Empty repository"),
      };
    case "unknown":
      return {
        copyErrorMessage: null,
        copyLabel: null,
        copySuccessMessage: null,
        copyValue: null,
        label: t("sharedUi.checkout.unknownLabel", "unknown checkout"),
        rowLabel: t("sharedUi.checkout.rowLabelCheckout", "Checkout"),
        title: t("sharedUi.checkout.unknownTitle", "Unknown checkout: {reason}", {
          reason: checkout.reason,
        }),
      };
  }
}
