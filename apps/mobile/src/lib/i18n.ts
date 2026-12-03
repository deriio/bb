import {
  LOCALE_STORAGE_KEY,
  getDefaultLocalePreference,
  getLocalePreference,
  initializeLocale,
  isLocalePreference,
  registerLocaleMessages,
  subscribeLocale,
  type Locale,
  type LocalePreference,
} from "@bb/i18n";
import { ruMobile } from "@bb/i18n/ru/mobile";
import { ruShared } from "@bb/i18n/ru/shared";

export interface LocalePreferenceStorage {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export function readLocalePreference(
  storage: LocalePreferenceStorage,
): LocalePreference | null {
  const raw = storage.getString(LOCALE_STORAGE_KEY);
  return isLocalePreference(raw) ? raw : null;
}

export function writeLocalePreference(
  storage: LocalePreferenceStorage,
  preference: LocalePreference,
): void {
  storage.set(LOCALE_STORAGE_KEY, preference);
}

let unsubscribeLocalePersistence: (() => void) | null = null;

export function setupMobileI18n(storage: LocalePreferenceStorage): {
  locale: Locale;
  dispose: () => void;
} {
  registerLocaleMessages("ru", { ...ruShared, ...ruMobile });
  const stored = readLocalePreference(storage);
  const locale = initializeLocale(stored ?? getDefaultLocalePreference());
  let lastPreference = getLocalePreference();
  unsubscribeLocalePersistence?.();
  unsubscribeLocalePersistence = subscribeLocale(() => {
    const next = getLocalePreference();
    if (next === lastPreference) return;
    lastPreference = next;
    writeLocalePreference(storage, next);
  });
  return {
    locale,
    dispose: () => {
      unsubscribeLocalePersistence?.();
      unsubscribeLocalePersistence = null;
    },
  };
}
