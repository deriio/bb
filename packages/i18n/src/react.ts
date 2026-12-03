import { useMemo, useSyncExternalStore } from "react";
import {
  getLocale,
  getLocalePreference,
  getTranslationSnapshot,
  setLocale,
  setLocalePreference,
  subscribeLocale,
  translateForLocale,
  translatePluralForLocale,
  type Locale,
  type LocalePreference,
  type PluralForms,
  type PluralTranslationKey,
  type TranslationKey,
  type TranslationParams,
} from "./index.js";

export type TranslatorFn = (
  key: TranslationKey,
  defaultMessage: string,
  params?: TranslationParams,
) => string;

export type PluralTranslatorFn = (
  key: PluralTranslationKey,
  count: number,
  forms: PluralForms,
  params?: TranslationParams,
) => string;

export interface UseTranslationResult {
  locale: Locale;
  t: TranslatorFn;
  tp: PluralTranslatorFn;
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}

export function useLocalePreference(): readonly [
  LocalePreference,
  (preference: LocalePreference) => void,
] {
  const preference = useSyncExternalStore(
    subscribeLocale,
    getLocalePreference,
    getLocalePreference,
  );
  return [preference, setLocalePreference];
}

export function useTranslation(): UseTranslationResult {
  const snapshot = useSyncExternalStore(
    subscribeLocale,
    getTranslationSnapshot,
    getTranslationSnapshot,
  );
  return useMemo(() => {
    const locale: Locale = snapshot.startsWith("ru:") ? "ru" : "en";
    return {
      locale,
      t: (key, defaultMessage, params) =>
        translateForLocale(locale, key, defaultMessage, params),
      tp: (key, count, forms, params) =>
        translatePluralForLocale(locale, key, count, forms, params),
    };
  }, [snapshot]);
}

export { setLocale, setLocalePreference };
