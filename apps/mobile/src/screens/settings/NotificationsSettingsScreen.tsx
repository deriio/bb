import { useTranslation } from "@bb/i18n/react";
import { useProfiles } from "@/app-shell";
import { usePushRegistration } from "@/notifications";
import type { ServerProfile } from "@/lib/profiles";
import { ActionSheet, toast, useSheet } from "@/ui";
import { GroupedScreen } from "./GroupedScreen";
import {
  SettingsHint,
  SettingsSection,
  SettingsSwitchRow,
} from "./SettingsRows";

export function NotificationsSettingsScreen() {
  const { t } = useTranslation();
  const { profiles } = useProfiles();
  return (
    <GroupedScreen testID="notifications-settings-screen">
      {profiles.length === 0 ? (
        <SettingsSection
          title={t("mobile.notifications.title", "Push notifications")}
        >
          <SettingsHint
            title={t("mobile.notifications.noServersTitle", "No servers")}
            message={t(
              "mobile.notifications.noServersMessage",
              "Add a server first.",
            )}
          />
        </SettingsSection>
      ) : (
        profiles.map((profile) => (
          <PushProfileSection key={profile.id} profile={profile} />
        ))
      )}
    </GroupedScreen>
  );
}

function PushProfileSection({ profile }: { profile: ServerProfile }) {
  const { t } = useTranslation();
  const push = usePushRegistration(profile);
  const permissionSheet = useSheet();
  const setEnabled = (enabled: boolean) => {
    void push.setEnabled(enabled).then((outcome) => {
      if (outcome.action !== "failed") return;
      toast.error(
        enabled
          ? t(
              "mobile.notifications.enableError",
              "Could not turn on notifications",
            )
          : t(
              "mobile.notifications.disableError",
              "Could not turn off notifications",
            ),
        { description: outcome.error },
      );
    });
  };
  return (
    <>
      <SettingsSection title={profile.label}>
        <SettingsSwitchRow
          label={t("mobile.notifications.title", "Push notifications")}
          checked={push.enabled}
          disabled={(!push.available && !push.enabled) || push.syncing}
          pending={push.syncing}
          onCheckedChange={(enabled) => {
            if (enabled && push.permission !== "granted") {
              permissionSheet.present();
              return;
            }
            setEnabled(enabled);
          }}
          testID={`settings-push-${profile.id}`}
        />
        <SettingsHint
          title={t("mobile.notifications.statusTitle", "Status")}
          message={push.statusText}
          testID={`settings-push-status-${profile.id}`}
        />
      </SettingsSection>
      <ActionSheet
        presentation="prompt"
        controller={permissionSheet}
        title={t(
          "mobile.notifications.promptTitle",
          "Allow push notifications?",
        )}
        message={t(
          "mobile.notifications.promptMessage",
          "bb will ask this phone for permission, then register it with {label}.",
          { label: profile.label },
        )}
        actions={[
          {
            key: "enable",
            label: t(
              "mobile.notifications.turnOn",
              "Turn on notifications",
            ),
            icon: "Bell",
            onPress: () => setEnabled(true),
          },
        ]}
      />
    </>
  );
}
