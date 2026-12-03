import {
  LOCALE_STORAGE_KEY,
  getLocale,
  getLocalePreference,
  resetI18nForTests,
  setLocalePreference,
  t,
  tp,
} from "@bb/i18n";
import { afterEach, describe, expect, it } from "vitest";
import {
  readLocalePreference,
  setupMobileI18n,
  writeLocalePreference,
  type LocalePreferenceStorage,
} from "./i18n";

function memoryStorage(
  initial: Record<string, string> = {},
): LocalePreferenceStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getString: (key) => data.get(key),
    set: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

describe("mobile i18n setup", () => {
  let dispose: (() => void) | null = null;

  afterEach(() => {
    dispose?.();
    dispose = null;
    resetI18nForTests();
  });

  it("registers Russian mobile and shared messages and defaults to English in Vitest", () => {
    const storage = memoryStorage();
    const setup = setupMobileI18n(storage);
    dispose = setup.dispose;

    expect(setup.locale).toBe("en");
    expect(getLocalePreference()).toBe("en");
    expect(t("mobile.common.settings", "Settings")).toBe("Settings");

    setLocalePreference("ru");
    expect(getLocale()).toBe("ru");
    expect(t("mobile.common.settings", "Settings")).toBe("Настройки");
    expect(t("common.cancel", "Cancel")).toBe("Отмена");
    expect(
      tp("mobile.device.serverCount", 5, {
        one: "{count} server",
        other: "{count} servers",
      }),
    ).toBe("5 серверов");
    expect(storage.data.get(LOCALE_STORAGE_KEY)).toBe("ru");
  });

  it("restores persisted locale preference from storage and ignores corrupt values", () => {
    const storage = memoryStorage({ [LOCALE_STORAGE_KEY]: "ru" });
    const setup = setupMobileI18n(storage);
    dispose = setup.dispose;

    expect(setup.locale).toBe("ru");
    expect(getLocalePreference()).toBe("ru");
    expect(t("mobile.nav.device", "This device")).toBe("Это устройство");

    const corruptStorage = memoryStorage({ [LOCALE_STORAGE_KEY]: "fr" });
    expect(readLocalePreference(corruptStorage)).toBeNull();
    writeLocalePreference(corruptStorage, "system");
    expect(readLocalePreference(corruptStorage)).toBe("system");
  });
});
