import type { LocalePreference } from "@bb/i18n";
import { useLocalePreference, useTranslation } from "@bb/i18n/react";
import { nativeApplicationVersion, nativeBuildVersion } from "expo-application";
import { useProfiles } from "@/app-shell";
import { sendShellCommand } from "@/lib/shell";
import {
  ActionSheet,
  GroupedRow,
  Text,
  confirmDestructive,
  toast,
  useSheet,
} from "@/ui";
import { GroupedScreen } from "./GroupedScreen";
import { HapticsSettingsRow } from "./HapticsSettingsRow";
import { LinkRow } from "./LinkRow";
import { settingsSectionHref } from "@/screens/shell/hrefs";
import { SettingsSection } from "./SettingsRows";
import { useBadgeColors } from "./settings-badges";

export function DeviceSettingsScreen() {
  const { t, tp } = useTranslation();
  const [localePreference, setLocalePreference] = useLocalePreference();
  const colors = useBadgeColors();
  const clearDataSheet = useSheet();
  const languageSheet = useSheet();
  const clearWebsiteData = () => {
    const delivered = sendShellCommand({ kind: "clear-website-data" });
    toast[delivered ? "success" : "info"](
      delivered
        ? t("mobile.device.cleared", "Cleared")
        : t(
            "mobile.device.openWebViewFirst",
            "Open the web interface first",
          ),
    );
  };
  const clearDataMessage = t(
    "mobile.device.clearDataMessage",
    "The cached page and this device's session cookie are removed, then the page reloads. Your servers and pairing stay.",
  );
  const { profiles } = useProfiles();
  const version = nativeApplicationVersion ?? "0.0.0";
  const build = nativeBuildVersion ?? "dev";

  const languageOptions: readonly { value: LocalePreference; label: string }[] =
    [
      {
        value: "system",
        label: t("mobile.settings.language.system", "System"),
      },
      { value: "ru", label: t("mobile.settings.language.ru", "Русский") },
      { value: "en", label: t("mobile.settings.language.en", "English") },
    ];
  const currentLanguageLabel =
    languageOptions.find((option) => option.value === localePreference)
      ?.label ?? t("mobile.settings.language.system", "System");

  return (
    <>
      <GroupedScreen testID="device-settings-screen">
        <SettingsSection
          title={t("mobile.nav.device", "This device")}
          footnote={t(
            "mobile.device.sectionFootnote",
            "Preferences for this phone.",
          )}
        >
          <HapticsSettingsRow />
          <GroupedRow
            title={t("mobile.settings.language.title", "Language")}
            value={currentLanguageLabel}
            badge={{
              icon: "Globe",
              symbol: "globe",
              color: colors.blue,
            }}
            trailing="chevron"
            onPress={languageSheet.present}
            testID="device-language"
          />
          <LinkRow
            title={t("mobile.nav.appearance", "Appearance")}
            badge={{
              icon: "Palette",
              symbol: "paintpalette",
              color: colors.gray,
            }}
            href={settingsSectionHref("appearance")}
            testID="device-appearance"
          />
          <LinkRow
            title={t("mobile.nav.servers", "Servers")}
            subtitle={tp("mobile.device.serverCount", profiles.length, {
              one: "{count} server",
              other: "{count} servers",
            })}
            badge={{ icon: "Cloud", symbol: "server.rack", color: colors.blue }}
            href="/settings/servers"
            testID="device-servers"
          />
          <LinkRow
            title={t("mobile.nav.notifications", "Notifications")}
            badge={{ icon: "Bell", symbol: "bell.badge", color: colors.red }}
            href={settingsSectionHref("notifications")}
            testID="device-notifications"
          />
        </SettingsSection>

        <SettingsSection
          title={t("mobile.device.pageSection", "Page")}
          footnote={t(
            "mobile.device.pageFootnote",
            "Reload or clear cached data if the app gets stuck. Your saved servers stay paired.",
          )}
        >
          <GroupedRow
            title={t("mobile.device.reloadPage", "Reload the page")}
            badge={{
              icon: "RotateCcw",
              symbol: "arrow.clockwise",
              color: colors.gray,
            }}
            onPress={() => {
              const delivered = sendShellCommand({ kind: "reload" });
              toast[delivered ? "success" : "info"](
                delivered
                  ? t("mobile.device.reloading", "Reloading")
                  : t(
                      "mobile.device.openWebViewFirst",
                      "Open the web interface first",
                    ),
              );
            }}
            testID="device-reload-page"
          />
          <GroupedRow
            title={t("mobile.device.clearWebsiteData", "Clear website data")}
            destructive
            badge={{ icon: "Trash2", symbol: "trash", color: colors.red }}
            onPress={() => {
              if (process.env.EXPO_OS === "ios") {
                confirmDestructive({
                  title: t(
                    "mobile.device.clearConfirmTitle",
                    "Clear website data?",
                  ),
                  message: clearDataMessage,
                  actionLabel: t("mobile.common.clear", "Clear"),
                  onConfirm: clearWebsiteData,
                });
              } else {
                clearDataSheet.present();
              }
            }}
            testID="device-clear-website-data"
          />
        </SettingsSection>

        <SettingsSection title={t("mobile.device.aboutSection", "About")}>
          <GroupedRow
            title={t("mobile.device.version", "Version")}
            trailing={
              <Text className="text-sm text-muted-foreground">
                {version} ({build})
              </Text>
            }
            testID="device-version"
          />
        </SettingsSection>
      </GroupedScreen>
      <ActionSheet
        controller={languageSheet}
        presentation="menu"
        title={t("mobile.settings.language.title", "Language")}
        status={currentLanguageLabel}
        actions={languageOptions.map((option) => ({
          key: option.value,
          label: option.label,
          onPress: () => setLocalePreference(option.value),
        }))}
      />
      {process.env.EXPO_OS !== "ios" ? (
        <ActionSheet
          controller={clearDataSheet}
          presentation="prompt"
          title={t("mobile.device.clearConfirmTitle", "Clear website data?")}
          message={clearDataMessage}
          actions={[
            {
              key: "clear",
              label: t(
                "mobile.device.clearWebsiteData",
                "Clear website data",
              ),
              icon: "Trash2",
              destructive: true,
              onPress: clearWebsiteData,
            },
          ]}
        />
      ) : null}
    </>
  );
}
