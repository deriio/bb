import {
  ensureLocaleLoaded,
  getLocale,
  initializeLocale,
  registerLocaleLoader,
} from "@bb/i18n";

let registered = false;

export function registerAppLocaleLoaders(): void {
  if (registered) return;
  registered = true;
  registerLocaleLoader("ru", async () => {
    const [{ ruShared }, { ruApp }] = await Promise.all([
      import("@bb/i18n/ru/shared"),
      import("@bb/i18n/ru/app"),
    ]);
    return { ...ruShared, ...ruApp };
  });
}

export async function initializeAppI18n(): Promise<void> {
  registerAppLocaleLoaders();
  const locale = initializeLocale();
  if (locale !== "en") {
    await ensureLocaleLoaded(locale);
  }
}

export { getLocale };
