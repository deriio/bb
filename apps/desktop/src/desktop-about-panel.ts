import { t, tp } from "@bb/i18n";

export interface DesktopAboutFacts {
  applicationName: string;
  buildDate: string;
  channel: "latest" | "nightly";
  commit: string;
  electronVersion: string;
  osArch: string;
  osRelease: string;
  osType: string;
  platform: NodeJS.Platform;
  pluginSdkVersion: string;
  version: string;
}

export interface DesktopAboutPanelOptions {
  applicationName: string;
  applicationVersion: string;
  credits?: string;
}

export interface DesktopAboutDialogOptions {
  buttons: string[];
  cancelId: number;
  copyButtonId: number;
  defaultId: number;
  detail: string;
  message: string;
  type: "info";
}

export const ABOUT_DIALOG_COPY_BUTTON_LABEL = "Copy";
const ABOUT_DIALOG_DISMISS_BUTTON_LABEL = "OK";
const MILLISECONDS_PER_DAY = 86_400_000;

function displayValue(value: string): string {
  const trimmed = value.trim();
  return trimmed.length === 0 ? t("desktop.about.unknown", "unknown") : trimmed;
}

export function formatBuildAge(
  buildDate: string,
  nowMs: number,
): string | null {
  const buildMs = Date.parse(buildDate);
  if (Number.isNaN(buildMs)) {
    return null;
  }
  const days = Math.max(
    0,
    Math.floor((nowMs - buildMs) / MILLISECONDS_PER_DAY),
  );
  if (days === 0) {
    return t("desktop.about.buildAgeToday", "today");
  }
  return tp("desktop.about.buildAgeDays", days, {
    one: "{count} day old",
    other: "{count} days old",
  });
}

function formatBuildDate(buildDate: string, nowMs: number | null): string {
  const trimmed = buildDate.trim();
  if (trimmed.length === 0) {
    return t("desktop.about.unknown", "unknown");
  }
  if (nowMs === null) {
    return trimmed;
  }
  const age = formatBuildAge(trimmed, nowMs);
  return age === null ? trimmed : `${trimmed} (${age})`;
}

export function buildDesktopAboutDetails(
  facts: DesktopAboutFacts,
  nowMs: number | null,
): string {
  const lines: [string, string][] = [
    [t("desktop.about.version", "Version"), facts.version],
    [
      t("desktop.about.buildType", "Build Type"),
      facts.channel === "nightly"
        ? t("desktop.about.channelNightly", "Nightly")
        : t("desktop.about.channelStable", "Stable"),
    ],
    [t("desktop.about.commit", "Commit"), facts.commit],
    [t("desktop.about.date", "Date"), formatBuildDate(facts.buildDate, nowMs)],
    [t("desktop.about.pluginSdk", "Plugin SDK"), facts.pluginSdkVersion],
    [t("desktop.about.electron", "Electron"), facts.electronVersion],
    [
      t("desktop.about.os", "OS"),
      `${facts.osType} ${facts.osArch} ${facts.osRelease}`,
    ],
  ];
  return lines
    .map(([label, value]) => `${label}: ${displayValue(value)}`)
    .join("\n");
}

export function createDesktopAboutDialogOptions(
  facts: DesktopAboutFacts,
  nowMs: number,
): DesktopAboutDialogOptions {
  return {
    buttons: [
      t("desktop.about.ok", ABOUT_DIALOG_DISMISS_BUTTON_LABEL),
      t("desktop.about.copy", ABOUT_DIALOG_COPY_BUTTON_LABEL),
    ],
    cancelId: 0,
    copyButtonId: 1,
    defaultId: 0,
    detail: buildDesktopAboutDetails(facts, nowMs),
    message: facts.applicationName,
    type: "info",
  };
}

export function createDesktopAboutPanelOptions(
  facts: DesktopAboutFacts,
): DesktopAboutPanelOptions {
  const details = buildDesktopAboutDetails(facts, null);

  if (facts.platform === "linux") {
    return {
      applicationName: facts.applicationName,
      applicationVersion: `${facts.version}\n\n${details}`,
    };
  }

  return {
    applicationName: facts.applicationName,
    applicationVersion: facts.version,
    credits: details,
  };
}
