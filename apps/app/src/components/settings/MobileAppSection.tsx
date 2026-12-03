import { useTranslation } from "@bb/i18n/react";
import { PluginMobileSettingsSections } from "@/components/plugin/PluginSettingsSections";
import { MobilePlatformIcon } from "@bb/shared-ui/mobile-platform-icon";
import { MobileServerAccess } from "./MachineAccessSettings";
import { mobileAppDownloads } from "@bb/domain";
import { buttonVariants } from "@bb/shared-ui/button";
import { useQuery } from "@tanstack/react-query";
import { SettingsSection } from "@bb/shared-ui/settings-section";
import { sdk } from "@/lib/sdk";
import { getNativeShell } from "@/lib/native-shell";

export function MobileAppSection() {
  const { locale, t } = useTranslation();
  const releases = useQuery({
    queryKey: ["system", "mobile-app-releases"],
    queryFn: () => sdk.system.mobileAppReleases(),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const android = releases.data?.android;
  const handshake = getNativeShell()?.handshake;
  const installedAndroid = handshake?.platform === "android" ? handshake : null;
  return (
    <section
      aria-label={t("settings.mobile.downloadsAria", "Mobile app downloads")}
      className="space-y-5"
    >
      <div>
        <h2 className="text-base font-semibold">
          {t("settings.mobile.title", "Mobile apps")}
        </h2>
        <p className="mt-1 text-sm text-subtle-foreground">
          {t("settings.mobile.subtitle", "Use bb from your phone")}
        </p>
      </div>
      <div className="space-y-5">
        <SettingsSection
          title={
            <span className="flex items-center gap-2">
              <MobilePlatformIcon platform="ios" />
              iOS
            </span>
          }
          description={t(
            "settings.mobile.ios.description",
            "Available through TestFlight",
          )}
          bodyClassName="space-y-4"
        >
          <p className="text-sm text-subtle-foreground">
            {t("settings.mobile.ios.instructionsBefore", "Install")}{" "}
            <a
              href="https://apps.apple.com/app/testflight/id899247664"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2"
            >
              TestFlight
            </a>
            {t(
              "settings.mobile.ios.instructionsAfter",
              ", then join the bb beta to install the app on your iPhone.",
            )}
          </p>
          <a
            href={mobileAppDownloads.ios}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants()}
          >
            {t("settings.mobile.ios.button", "Join iOS TestFlight")}
          </a>
        </SettingsSection>
        <SettingsSection
          title={
            <span className="flex items-center gap-2">
              <MobilePlatformIcon platform="android" />
              Android
            </span>
          }
          description={t(
            "settings.mobile.android.description",
            "Direct download for Android phones",
          )}
          bodyClassName="space-y-4"
        >
          <p className="text-sm text-subtle-foreground">
            {t(
              "settings.mobile.android.instructions",
              "Download the APK and open it on your phone to install. Allow installation from your browser if prompted.",
            )}
          </p>
          <p className="text-sm text-subtle-foreground">
            {t(
              "settings.mobile.android.googlePlayNote",
              "Google Play access is under review. For now, return here for updates.",
            )}
          </p>
          {installedAndroid && (
            <div className="space-y-1 text-sm">
              <p>
                {t("settings.mobile.android.installed", "Installed: {version}", {
                  version: installedAndroid.appVersion,
                })}
                {installedAndroid.androidVersionCode !== undefined &&
                  ` ${t("settings.mobile.android.build", "(build {code})", {
                    code: installedAndroid.androidVersionCode,
                  })}`}
              </p>
              <p role="status">
                {installedAndroid.androidVersionCode === undefined
                  ? t(
                      "settings.mobile.android.noBuildNumber",
                      "This app does not report its build number. Download the latest APK to check for updates.",
                    )
                  : releases.isPending
                    ? t(
                        "settings.mobile.android.checkingUpdates",
                        "Checking for updates…",
                      )
                    : !android
                      ? t(
                          "settings.mobile.android.unableToCheck",
                          "Unable to check for updates. You can still download the latest APK.",
                        )
                      : installedAndroid.androidVersionCode <
                          android.versionCode
                        ? t(
                            "settings.mobile.android.updateAvailable",
                            "Update available",
                          )
                        : installedAndroid.androidVersionCode ===
                            android.versionCode
                          ? t(
                              "settings.mobile.android.upToDate",
                              "You’re up to date",
                            )
                          : t(
                              "settings.mobile.android.newerBuild",
                              "You’re running a newer build than the latest published release",
                            )}
              </p>
            </div>
          )}
          {android ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-subtle-foreground">
                {t("settings.mobile.android.versionLabel", "Version")}
              </dt>
              <dd>
                {t(
                  "settings.mobile.android.versionValue",
                  "{version} (build {code})",
                  { version: android.version, code: android.versionCode },
                )}
              </dd>
              <dt className="text-subtle-foreground">
                {t("settings.mobile.android.updatedLabel", "Updated")}
              </dt>
              <dd>
                <time dateTime={android.updatedAt}>
                  {new Date(android.updatedAt).toLocaleDateString(
                    locale === "ru" ? "ru-RU" : undefined,
                    {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    },
                  )}
                </time>
              </dd>
              <dt className="text-subtle-foreground">
                {t(
                  "settings.mobile.android.sizeLabel",
                  "Download size",
                )}
              </dt>
              <dd>
                {t("settings.mobile.android.sizeValue", "{size} MB", {
                  size: Math.ceil(android.size / 1024 / 1024),
                })}
              </dd>
            </dl>
          ) : (
            <p className="text-sm text-subtle-foreground" role="status">
              {releases.isPending
                ? t(
                    "settings.mobile.android.checkingRelease",
                    "Checking the latest release…",
                  )
                : t(
                    "settings.mobile.android.releaseUnavailable",
                    "Release details are unavailable. You can still download the APK.",
                  )}
            </p>
          )}
          <a
            href={mobileAppDownloads.android}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants()}
          >
            {t("settings.mobile.android.downloadButton", "Download Android APK")}
          </a>
        </SettingsSection>
      </div>
      <MobileServerAccess
        renderPluginSettings={(pluginId) => (
          <PluginMobileSettingsSections pluginId={pluginId} />
        )}
      />
    </section>
  );
}
