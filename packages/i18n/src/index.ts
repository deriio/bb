import type {
  PluralTranslationKey,
  TranslationKey,
} from "./locales/ru/index.js";
import type {
  Locale,
  LocaleLoader,
  LocalePreference,
  PluralForms,
  TranslationCatalog,
  TranslationParams,
} from "./types.js";

export type {
  Locale,
  LocaleLoader,
  LocalePreference,
  PluralForms,
  PluralTranslationKey,
  TranslationCatalog,
  TranslationKey,
  TranslationParams,
};

export const SUPPORTED_LOCALES: readonly Locale[] = ["en", "ru"];
export const LOCALE_STORAGE_KEY = "bb.locale";

type LocaleListener = () => void;

const catalogs: Record<Locale, Record<string, string>> = {
  en: {},
  ru: {},
};

const registeredLoaders: Record<Locale, LocaleLoader[]> = {
  en: [],
  ru: [],
};

const completedLoaders = new WeakSet<LocaleLoader>();
const inflightLoads = new Map<Locale, Promise<void>>();
const listeners = new Set<LocaleListener>();
const pluralRulesCache = new Map<Locale, Intl.PluralRules>();

function isTestEnvironment(): boolean {
  const maybeProcess = (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process;
  if (maybeProcess?.env?.VITEST) {
    return true;
  }
  const metaEnv = (
    import.meta as { env?: { VITEST?: unknown; MODE?: string } }
  ).env;
  return Boolean(metaEnv?.VITEST) || metaEnv?.MODE === "test";
}

export function getDefaultLocalePreference(): LocalePreference {
  return isTestEnvironment() ? "en" : "ru";
}

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "ru";
}

export function isLocalePreference(value: unknown): value is LocalePreference {
  return value === "system" || isLocale(value);
}

export function parseLocalePreference(value: unknown): LocalePreference | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === "system") return "system";
  if (normalized === "ru" || normalized.startsWith("ru-") || normalized.startsWith("ru_")) {
    return "ru";
  }
  if (normalized === "en" || normalized.startsWith("en-") || normalized.startsWith("en_")) {
    return "en";
  }
  return null;
}

export function detectSystemLocale(): Locale {
  const candidates: string[] = [];
  if (typeof navigator !== "undefined") {
    if (typeof navigator.language === "string") {
      candidates.push(navigator.language);
    }
    if (Array.isArray(navigator.languages)) {
      for (const entry of navigator.languages) {
        if (typeof entry === "string") candidates.push(entry);
      }
    }
  }
  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (typeof intlLocale === "string") {
      candidates.push(intlLocale);
    }
  } catch {
  }
  for (const candidate of candidates) {
    const parsed = parseLocalePreference(candidate);
    if (parsed === "ru") return "ru";
    if (parsed === "en") return "en";
  }
  return "en";
}

export function resolveLocale(preference: LocalePreference): Locale {
  return preference === "system" ? detectSystemLocale() : preference;
}

function readStoredLocalePreference(): LocalePreference | null {
  try {
    if (typeof globalThis.localStorage === "undefined") return null;
    const raw = globalThis.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isLocalePreference(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeStoredLocalePreference(preference: LocalePreference): void {
  try {
    if (typeof globalThis.localStorage === "undefined") return;
    globalThis.localStorage.setItem(LOCALE_STORAGE_KEY, preference);
  } catch {
  }
}

function syncDocumentLang(locale: Locale): void {
  try {
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.lang = locale;
    }
  } catch {
  }
}

let currentPreference: LocalePreference =
  readStoredLocalePreference() ?? getDefaultLocalePreference();
let currentLocale: Locale = resolveLocale(currentPreference);
let catalogRevision = 0;

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function getLocalePreference(): LocalePreference {
  return currentPreference;
}

export function getLocale(): Locale {
  return currentLocale;
}

export function getTranslationSnapshot(): string {
  return `${currentLocale}:${catalogRevision}`;
}

export function subscribeLocale(listener: LocaleListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setLocalePreference(preference: LocalePreference): void {
  writeStoredLocalePreference(preference);
  const nextLocale = resolveLocale(preference);
  const changed =
    preference !== currentPreference || nextLocale !== currentLocale;
  currentPreference = preference;
  currentLocale = nextLocale;
  syncDocumentLang(currentLocale);
  if (changed) {
    notifyListeners();
  }
  if (registeredLoaders[currentLocale].length > 0) {
    void ensureLocaleLoaded(currentLocale);
  }
}

export function setLocale(locale: Locale): void {
  setLocalePreference(locale);
}

export function initializeLocale(
  fallbackPreference: LocalePreference = getDefaultLocalePreference(),
): Locale {
  const stored = readStoredLocalePreference();
  const nextPreference = stored ?? fallbackPreference;
  const nextLocale = resolveLocale(nextPreference);
  const changed =
    nextPreference !== currentPreference || nextLocale !== currentLocale;
  currentPreference = nextPreference;
  currentLocale = nextLocale;
  syncDocumentLang(currentLocale);
  if (changed) {
    notifyListeners();
  }
  return currentLocale;
}

export function registerLocaleMessages(
  locale: Locale,
  messages: TranslationCatalog,
): void {
  const target = catalogs[locale];
  let updated = false;
  for (const [key, value] of Object.entries(messages)) {
    if (target[key] !== value) {
      target[key] = value;
      updated = true;
    }
  }
  if (updated) {
    catalogRevision += 1;
    if (locale === currentLocale) {
      notifyListeners();
    }
  }
}

export function registerLocaleLoader(
  locale: Locale,
  loader: LocaleLoader,
): void {
  if (!registeredLoaders[locale].includes(loader)) {
    registeredLoaders[locale].push(loader);
  }
}

export async function ensureLocaleLoaded(
  locale: Locale = currentLocale,
): Promise<void> {
  const pendingLoaders = registeredLoaders[locale].filter(
    (loader) => !completedLoaders.has(loader),
  );
  if (pendingLoaders.length === 0) return;

  const existing = inflightLoads.get(locale);
  if (existing) {
    await existing;
    return;
  }

  const loadPromise = (async () => {
    const loadedCatalogs = await Promise.all(
      pendingLoaders.map(async (loader) => {
        const messages = await loader();
        completedLoaders.add(loader);
        return messages;
      }),
    );
    let updated = false;
    const target = catalogs[locale];
    for (const messages of loadedCatalogs) {
      for (const [key, value] of Object.entries(messages)) {
        if (target[key] !== value) {
          target[key] = value;
          updated = true;
        }
      }
    }
    if (updated) {
      catalogRevision += 1;
      if (locale === currentLocale) {
        notifyListeners();
      }
    }
  })();

  inflightLoads.set(locale, loadPromise);
  try {
    await loadPromise;
  } finally {
    inflightLoads.delete(locale);
  }
}

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    const value = params[name];
    return value !== undefined ? String(value) : match;
  });
}

function getPluralRules(locale: Locale): Intl.PluralRules {
  let rules = pluralRulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(getIntlLocale(locale));
    pluralRulesCache.set(locale, rules);
  }
  return rules;
}

export function translateForLocale(
  locale: Locale,
  key: TranslationKey,
  defaultMessage: string,
  params?: TranslationParams,
): string {
  const translated = catalogs[locale][key];
  return interpolate(translated ?? defaultMessage, params);
}

export function translate(
  key: TranslationKey,
  defaultMessage: string,
  params?: TranslationParams,
): string {
  return translateForLocale(currentLocale, key, defaultMessage, params);
}

export const t = translate;

export function translatePluralForLocale(
  locale: Locale,
  key: PluralTranslationKey,
  count: number,
  forms: PluralForms,
  params?: TranslationParams,
): string {
  const category = getPluralRules(locale).select(count);
  const catalog = catalogs[locale];
  const candidate =
    catalog[`${key}.${category}`] ??
    catalog[`${key}.other`] ??
    forms[category as keyof PluralForms] ??
    forms.other;
  return interpolate(candidate, { count, ...params });
}

export function translatePlural(
  key: PluralTranslationKey,
  count: number,
  forms: PluralForms,
  params?: TranslationParams,
): string {
  return translatePluralForLocale(currentLocale, key, count, forms, params);
}

export const tp = translatePlural;

export function getIntlLocale(locale: Locale = currentLocale): string {
  return locale === "ru" ? "ru-RU" : "en-US";
}

export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
  locale: Locale = currentLocale,
): string {
  return new Intl.NumberFormat(getIntlLocale(locale), options).format(value);
}

export function formatDate(
  value: Date | number | string,
  options?: Intl.DateTimeFormatOptions,
  locale: Locale = currentLocale,
): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(getIntlLocale(locale), options).format(date);
}

export function formatTime(
  value: Date | number | string,
  options?: Intl.DateTimeFormatOptions,
  locale: Locale = currentLocale,
): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleTimeString(getIntlLocale(locale), options);
}

export function formatDateTime(
  value: Date | number | string,
  options?: Intl.DateTimeFormatOptions,
  locale: Locale = currentLocale,
): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleString(getIntlLocale(locale), options);
}

export function resetI18nForTests(): void {
  catalogs.en = {};
  catalogs.ru = {};
  registeredLoaders.en = [];
  registeredLoaders.ru = [];
  inflightLoads.clear();
  catalogRevision = 0;
  currentPreference = getDefaultLocalePreference();
  currentLocale = resolveLocale(currentPreference);
  try {
    if (typeof globalThis.localStorage !== "undefined") {
      globalThis.localStorage.removeItem(LOCALE_STORAGE_KEY);
    }
  } catch {
  }
  notifyListeners();
}
