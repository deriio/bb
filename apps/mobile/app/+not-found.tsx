import { useTranslation } from "@bb/i18n/react";
import { Link, Stack } from "expo-router";
import { View } from "react-native";
import { Text } from "@/ui";

export default function NotFoundScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen options={{ title: t("mobile.notFound.title", "Not found") }} />
      <View className="flex-1 items-center justify-center gap-3 bg-background p-6">
        <Text variant="heading">
          {t("mobile.notFound.heading", "This screen does not exist.")}
        </Text>
        <Link href="/">
          <Text tone="primary">{t("mobile.notFound.goHome", "Go home")}</Text>
        </Link>
      </View>
    </>
  );
}
