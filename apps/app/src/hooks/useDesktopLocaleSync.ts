import { useEffect } from "react";
import { useLocalePreference } from "@bb/i18n/react";
import { getBbDesktopInfo } from "@/lib/bb-desktop";

export function useDesktopLocaleSync(): void {
  const [localePreference] = useLocalePreference();
  useEffect(() => {
    const desktopApi = getBbDesktopInfo();
    desktopApi?.setLocale?.(localePreference);
  }, [localePreference]);
}
