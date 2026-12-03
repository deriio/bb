import { t, tp, type TranslationKey } from "@bb/i18n";
import {
  DESKTOP_BROWSER_IMPORT_FAILURE_COPY,
  type DesktopBrowserImportFailureReason,
  type DesktopBrowserImportOutcome,
  type DesktopBrowserImportSource,
} from "@bb/host-daemon-contract";

const FAILURE_REASON_KEYS: Record<DesktopBrowserImportFailureReason, TranslationKey> = {
  browserRunning: "settings.browser.failure.browserRunning",
  keychainItemMissing: "settings.browser.failure.keychainItemMissing",
  keychainUnavailable: "settings.browser.failure.keychainUnavailable",
  needsFullDiskAccess: "settings.browser.failure.needsFullDiskAccess",
  needsKeychainApproval: "settings.browser.failure.needsKeychainApproval",
  notInstalled: "settings.browser.failure.notInstalled",
  readFailed: "settings.browser.failure.readFailed",
  unknownSource: "settings.browser.failure.unknownSource",
  unknownSourceProfile: "settings.browser.failure.unknownSourceProfile",
  unsupportedPlatform: "settings.browser.failure.unsupportedPlatform",
};

export function formatBrowserImportFailure(
  reason: DesktopBrowserImportFailureReason,
): string {
  return t(
    FAILURE_REASON_KEYS[reason],
    DESKTOP_BROWSER_IMPORT_FAILURE_COPY[reason],
  );
}

export interface BrowserImportRecord {
  at: number;
  profileName: string;
  imported: number;
  skipped: number;
  skippedDomains: readonly string[];
}

export type BrowserImportRecords = Readonly<
  Partial<Record<DesktopBrowserImportSource["id"], BrowserImportRecord>>
>;

export const BROWSER_IMPORT_RECORDS_STORAGE_KEY = "bb:browser-import:records";

export function readBrowserImportRecords(
  storage: Pick<Storage, "getItem"> | null,
): BrowserImportRecords {
  try {
    const raw = storage?.getItem(BROWSER_IMPORT_RECORDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const records: Partial<Record<string, BrowserImportRecord>> = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (typeof value !== "object" || value === null) continue;
      const record = value as Partial<BrowserImportRecord>;
      if (
        typeof record.at !== "number" ||
        typeof record.profileName !== "string" ||
        typeof record.imported !== "number" ||
        typeof record.skipped !== "number" ||
        !Array.isArray(record.skippedDomains)
      )
        continue;
      records[id] = {
        at: record.at,
        profileName: record.profileName,
        imported: record.imported,
        skipped: record.skipped,
        skippedDomains: record.skippedDomains.filter(
          (domain): domain is string => typeof domain === "string",
        ),
      };
    }
    return records as BrowserImportRecords;
  } catch {
    return {};
  }
}

export type BrowserImportDialogStep =
  | { step: "configure" }
  | { step: "fullDiskAccess"; checked: boolean }
  | { step: "checking" }
  | { step: "importing" }
  | { step: "blocked"; reason: DesktopBrowserImportFailureReason };

export function initialDialogStep(
  source: DesktopBrowserImportSource,
): BrowserImportDialogStep {
  if (source.unavailable === "browserRunning")
    return { step: "blocked", reason: "browserRunning" };
  if (source.unavailable === "needsFullDiskAccess")
    return { step: "fullDiskAccess", checked: false };
  if (source.unavailable !== undefined)
    return { step: "blocked", reason: source.unavailable };
  if (source.profiles.length === 0)
    return { step: "blocked", reason: "unknownSourceProfile" };
  return { step: "configure" };
}

export function failedDialogStep(
  reason: DesktopBrowserImportFailureReason,
): BrowserImportDialogStep {
  if (reason === "needsFullDiskAccess")
    return { step: "fullDiskAccess", checked: true };
  return { step: "blocked", reason };
}

export function sourceAfterFailure(
  source: DesktopBrowserImportSource,
  reason: DesktopBrowserImportFailureReason,
): DesktopBrowserImportSource | null {
  switch (reason) {
    case "browserRunning":
    case "needsFullDiskAccess":
    case "needsKeychainApproval":
    case "keychainItemMissing":
      return { ...source, unavailable: reason };
    default:
      return null;
  }
}

export function refreshedDialogStep(
  source: DesktopBrowserImportSource | undefined,
  previous: BrowserImportDialogStep,
): BrowserImportDialogStep {
  if (source === undefined) return { step: "blocked", reason: "unknownSource" };
  const next = initialDialogStep(source);
  if (next.step === "fullDiskAccess" && previous.step === "fullDiskAccess")
    return { step: "fullDiskAccess", checked: true };
  return next;
}

export function canCloseDialog(step: BrowserImportDialogStep): boolean {
  return step.step !== "importing";
}

export function needsProfileChoice(
  source: DesktopBrowserImportSource,
): boolean {
  return source.unavailable === undefined && source.profiles.length > 1;
}

export function preferredSourceProfileDirectory(
  current: string | null,
  source: DesktopBrowserImportSource,
): string | null {
  if (
    current !== null &&
    source.profiles.some((profile) => profile.directory === current)
  )
    return current;
  return source.profiles[0]?.directory ?? null;
}

export function recordFromOutcome(
  outcome: DesktopBrowserImportOutcome & { ok: true },
  profileName: string,
  at: number,
): BrowserImportRecord {
  return {
    at,
    profileName,
    imported: outcome.imported,
    skipped: outcome.skipped,
    skippedDomains: outcome.skippedDomains,
  };
}

export function formatCookieCount(count: number): string {
  return tp(
    "settings.browser.cookiesCount",
    count,
    { one: "{formattedCount} cookie", other: "{formattedCount} cookies" },
    { formattedCount: count.toLocaleString() },
  );
}

export function formatSkippedDomains(domains: readonly string[]): string {
  if (domains.length === 0) return "";
  if (domains.length === 1) return domains[0];
  if (domains.length <= 3) {
    return t("settings.browser.listAnd", "{list} and {last}", {
      list: domains.slice(0, -1).join(", "),
      last: domains[domains.length - 1],
    });
  }
  const rest = domains.length - 3;
  return t("settings.browser.listAnd", "{list} and {last}", {
    list: domains.slice(0, 3).join(", "),
    last: tp(
      "settings.browser.andMore",
      rest,
      { one: "{count} more", other: "{count} more" },
      { count: rest },
    ),
  });
}

export function listedSources(
  sources: readonly DesktopBrowserImportSource[],
): DesktopBrowserImportSource[] {
  return sources.filter(
    (source) =>
      source.unavailable !== "unsupportedPlatform" &&
      source.unavailable !== "notInstalled",
  );
}

export type SourceRowTone = "ready" | "attention" | "idle";

export interface SourceRowPresentation {
  status: string;
  tone: SourceRowTone;
  details: string[];
  action: "import" | "recheck" | "grant" | "none";
  actionLabel: string;
}

export function totalCookies(
  source: DesktopBrowserImportSource,
): number | undefined {
  let total = 0;
  let known = false;
  for (const profile of source.profiles) {
    if (profile.cookieCount === undefined) return undefined;
    total += profile.cookieCount;
    known = true;
  }
  return known ? total : undefined;
}

export function presentSourceRow(
  source: DesktopBrowserImportSource,
  record: BrowserImportRecord | undefined,
): SourceRowPresentation {
  const profileCount = source.profiles.length;
  const profileLabel = tp(
    "settings.browser.profilesCount",
    profileCount,
    { one: "{count} profile", other: "{count} profiles" },
    { count: profileCount },
  );
  const cookies = totalCookies(source);
  switch (source.unavailable) {
    case "browserRunning":
      return {
        status: t(
          "settings.browser.status.running",
          "Running · quit {name} to import",
          { name: source.name },
        ),
        tone: "attention",
        details: [],
        action: "recheck",
        actionLabel: t("settings.browser.action.recheck", "Recheck"),
      };
    case "needsFullDiskAccess":
      return {
        status: t(
          "settings.browser.status.needsFullDiskAccess",
          "Needs Full Disk Access",
        ),
        tone: "attention",
        details: [],
        action: "grant",
        actionLabel: t("settings.browser.action.grant", "Grant access…"),
      };
    case "needsKeychainApproval":
      return {
        status: t(
          "settings.browser.status.needsKeychainApproval",
          "Needs Keychain access",
        ),
        tone: "attention",
        details: [],
        action: "import",
        actionLabel: t("settings.browser.action.import", "Import…"),
      };
    case "keychainItemMissing":
      return {
        status: t(
          "settings.browser.status.keychainMissing",
          "No encryption key in Keychain",
        ),
        tone: "idle",
        details: [],
        action: "recheck",
        actionLabel: t("settings.browser.action.recheck", "Recheck"),
      };
    case undefined:
      break;
    default:
      return {
        status: t("settings.browser.status.unavailable", "Unavailable"),
        tone: "idle",
        details: [],
        action: "none",
        actionLabel: t("settings.browser.action.import", "Import…"),
      };
  }
  if (profileCount === 0 || cookies === 0) {
    return {
      status: t("settings.browser.status.noCookies", "No cookies yet"),
      tone: "idle",
      details: profileCount === 0 ? [] : [profileLabel],
      action: "none",
      actionLabel: t("settings.browser.action.import", "Import…"),
    };
  }
  const details = record
    ? [
        t(
          "settings.browser.details.imported",
          "{profileName} · {cookies} imported",
          {
            profileName: record.profileName,
            cookies: formatCookieCount(record.imported),
          },
        ),
        ...(record.skipped > 0
          ? [
              `${tp(
                "settings.browser.details.skipped",
                record.skipped,
                {
                  one: "{formattedCount} skipped",
                  other: "{formattedCount} skipped",
                },
                { formattedCount: record.skipped.toLocaleString() },
              )}${
                record.skippedDomains.length > 0
                  ? ` (${formatSkippedDomains(record.skippedDomains)})`
                  : ""
              }`,
            ]
          : []),
      ]
    : cookies === undefined
      ? [profileLabel]
      : [profileLabel, formatCookieCount(cookies)];
  return {
    status: t("settings.browser.status.ready", "Ready"),
    tone: "ready",
    details,
    action: "import",
    actionLabel: t("settings.browser.action.import", "Import…"),
  };
}
