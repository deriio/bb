export type Locale = "en" | "ru";

export type LocalePreference = "system" | Locale;

export type TranslationParams = Readonly<Record<string, string | number>>;

export interface PluralForms {
  one: string;
  few?: string;
  many?: string;
  other: string;
}

export type TranslationCatalog = Readonly<Record<string, string>>;

export type LocaleLoader = () => Promise<TranslationCatalog>;
