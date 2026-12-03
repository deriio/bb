import { useTranslation, type TranslatorFn } from "@bb/i18n/react";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import Animated, {
  FadeInUp,
  FadeOutUp,
  LinearTransition,
} from "react-native-reanimated";
import { useConnectionBanner, useProfiles } from "@/app-shell";
import type { ConnectionBannerKind } from "@/lib/connection";
import { haptic } from "@/lib/haptics";
import { useTheme } from "@/theme";
import { Icon, Text, type IconName } from "@/ui";
import { connectEnrollHref } from "./hrefs";

interface BannerStyleConfig {
  icon: IconName;
  destructive: boolean;
}

const BANNER_CONFIG: Record<
  Exclude<ConnectionBannerKind, "hidden">,
  BannerStyleConfig
> = {
  connecting: {
    icon: "Loading",
    destructive: false,
  },
  reconnecting: {
    icon: "ArrowReloadHorizontal",
    destructive: false,
  },
  "auth-required": {
    icon: "Lock",
    destructive: true,
  },
  "auth-error": {
    icon: "AlertTriangle",
    destructive: false,
  },
};

function bannerMessage(
  t: TranslatorFn,
  kind: Exclude<ConnectionBannerKind, "hidden">,
  label: string,
): string {
  switch (kind) {
    case "connecting":
      return t("mobile.banner.connecting", "Connecting to {label}…", { label });
    case "reconnecting":
      return t(
        "mobile.banner.reconnecting",
        "Connection to {label} lost. Reconnecting…",
        { label },
      );
    case "auth-required":
      return t(
        "mobile.banner.authRequired",
        "{label} needs to be paired again.",
        { label },
      );
    case "auth-error":
      return t(
        "mobile.banner.authError",
        "Could not sign in to {label}. Retrying…",
        { label },
      );
  }
}

const ENTER_MS = 220;
const EXIT_MS = 160;

const CARD_RADIUS = 12;

export function ConnectionBanner() {
  const { t } = useTranslation();
  const router = useRouter();
  const kind = useConnectionBanner();
  const { activeProfile } = useProfiles();
  const { tokens } = useTheme();

  useEffect(() => {
    if (kind === "auth-required") haptic("warning");
  }, [kind]);

  if (kind === "hidden" || !activeProfile) return null;
  const config = BANNER_CONFIG[kind];
  const color = config.destructive ? tokens.destructiveText : tokens.warningText;
  const reauth =
    kind === "auth-required" && activeProfile.mode === "connect"
      ? () => router.push(connectEnrollHref({ profileId: activeProfile.id }))
      : null;
  const message = bannerMessage(t, kind, activeProfile.label);
  const signInAgainLabel = t("mobile.banner.signInAgain", "Sign in again");
  const cardStyle: ViewStyle = {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: CARD_RADIUS,
    borderCurve: "continuous",
    backgroundColor: config.destructive
      ? tokens.surfaceDestructive
      : tokens.surfaceAttention,
  };
  const content = (
    <>
      <Icon name={config.icon} size={18} weight="semibold" color={color} />
      <Text
        variant="footnote"
        weight="medium"
        numberOfLines={2}
        className="flex-1"
        style={{ color }}
        testID={`connection-banner-${kind}`}
      >
        {message}
      </Text>
      {reauth ? (
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 8,
            borderCurve: "continuous",
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: tokens.surfaceDestructiveBorder,
          }}
          testID="connection-banner-reauth"
        >
          <Text variant="footnote" weight="semibold" style={{ color }}>
            {signInAgainLabel}
          </Text>
        </View>
      ) : null}
    </>
  );
  return (
    <Animated.View
      entering={FadeInUp.duration(ENTER_MS)}
      exiting={FadeOutUp.duration(EXIT_MS)}
      layout={LinearTransition.duration(ENTER_MS)}
    >
      {reauth ? (
        <Pressable
          testID="connection-banner"
          accessibilityRole="button"
          accessibilityLabel={`${message} ${signInAgainLabel}`}
          accessibilityLiveRegion="polite"
          onPress={reauth}
          style={({ pressed }) => [cardStyle, { opacity: pressed ? 0.7 : 1 }]}
        >
          {content}
        </Pressable>
      ) : (
        <View
          testID="connection-banner"
          accessibilityLiveRegion="polite"
          style={cardStyle}
        >
          {content}
        </View>
      )}
    </Animated.View>
  );
}
