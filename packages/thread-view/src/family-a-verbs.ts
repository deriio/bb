import { t } from "@bb/i18n";

export const OWNERSHIP_CHANGE_VERBS = {
  assign: "assigned to",
  release: "released from",
  transfer: "transferred to",
} as const;

export type OwnershipChangeAction = keyof typeof OWNERSHIP_CHANGE_VERBS;

export function getOwnershipChangeVerb(action: OwnershipChangeAction): string {
  switch (action) {
    case "assign":
      return t("threadView.ownership.verb.assign", "assigned to");
    case "release":
      return t("threadView.ownership.verb.release", "released from");
    case "transfer":
      return t("threadView.ownership.verb.transfer", "transferred to");
  }
}

export function getOwnershipParentFallback(
  action: OwnershipChangeAction,
): string {
  switch (action) {
    case "assign":
      return t("threadView.ownership.parentFallback.assign", "parent");
    case "release":
      return t("threadView.ownership.parentFallback.release", "parent");
    case "transfer":
      return t("threadView.ownership.parentFallback.transfer", "parent");
  }
}
