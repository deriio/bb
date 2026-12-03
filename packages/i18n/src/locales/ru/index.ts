import { ruApp } from "./app.js";
import { ruDesktop } from "./desktop.js";
import { ruMobile } from "./mobile.js";
import { ruShared } from "./shared.js";
import { ruWeb } from "./web.js";

export const ruAll = {
  ...ruShared,
  ...ruApp,
  ...ruDesktop,
  ...ruMobile,
  ...ruWeb,
} as const satisfies Record<string, string>;

export type RuMessages = typeof ruAll;
export type TranslationKey = keyof RuMessages;
export type PluralTranslationKey = TranslationKey extends infer K
  ? K extends `${infer Base}.one`
    ? Base
    : never
  : never;

export { ruApp, ruDesktop, ruMobile, ruShared, ruWeb };
