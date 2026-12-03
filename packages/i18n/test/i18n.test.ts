import { beforeEach, describe, expect, it } from "vitest";
import {
  ensureLocaleLoaded,
  formatNumber,
  getIntlLocale,
  getLocale,
  registerLocaleLoader,
  registerLocaleMessages,
  resetI18nForTests,
  setLocale,
  setLocalePreference,
  t,
  tp,
} from "../src/index.js";
import { ruAll } from "../src/locales/ru/index.js";

describe("@bb/i18n", () => {
  beforeEach(() => {
    resetI18nForTests();
  });

  it("defaults to English in test environments and falls back to inline text", () => {
    expect(getLocale()).toBe("en");
    expect(t("common.cancel", "Cancel")).toBe("Cancel");
    expect(getIntlLocale()).toBe("en-US");
  });

  it("translates registered Russian messages and interpolates parameters", () => {
    registerLocaleMessages("ru", ruAll);
    setLocale("ru");
    expect(getLocale()).toBe("ru");
    expect(getIntlLocale()).toBe("ru-RU");
    expect(t("common.cancel", "Cancel")).toBe("Отмена");
    expect(t("common.save", "Save")).toBe("Сохранить");
  });

  it("supports lazy locale loaders", async () => {
    registerLocaleLoader("ru", async () => ({
      "common.cancel": "Отмена",
    }));
    setLocalePreference("ru");
    await ensureLocaleLoaded("ru");
    expect(t("common.cancel", "Cancel")).toBe("Отмена");
  });

  it("selects Russian plural forms accurately", () => {
    registerLocaleMessages("ru", {
      "test.files.one": "{count} файл",
      "test.files.few": "{count} файла",
      "test.files.many": "{count} файлов",
      "test.files.other": "{count} файла",
    });
    const forms = { one: "{count} file", other: "{count} files" };
    setLocale("en");
    expect(
      tp("settings.language.title" as never, 1, forms),
    ).toBe("1 file");
    expect(
      tp("settings.language.title" as never, 5, forms),
    ).toBe("5 files");

    setLocale("ru");
    expect(
      tp("test.files" as never, 1, forms),
    ).toBe("1 файл");
    expect(
      tp("test.files" as never, 2, forms),
    ).toBe("2 файла");
    expect(
      tp("test.files" as never, 5, forms),
    ).toBe("5 файлов");
    expect(
      tp("test.files" as never, 11, forms),
    ).toBe("11 файлов");
    expect(
      tp("test.files" as never, 21, forms),
    ).toBe("21 файл");
    expect(
      tp("test.files" as never, 24, forms),
    ).toBe("24 файла");
  });

  it("formats numbers using active locale", () => {
    setLocale("en");
    expect(formatNumber(1234)).toBe("1,234");
    setLocale("ru");
    expect(formatNumber(1234).replace(/\u00a0/g, " ")).toBe("1 234");
  });

  it("keeps all plural groups complete in Russian catalog", () => {
    const keys = Object.keys(ruAll);
    const pluralBases = new Set(
      keys
        .filter((key) => key.endsWith(".one"))
        .map((key) => key.slice(0, -4)),
    );
    for (const base of pluralBases) {
      expect(keys).toContain(`${base}.one`);
      expect(keys).toContain(`${base}.few`);
      expect(keys).toContain(`${base}.many`);
      expect(keys).toContain(`${base}.other`);
    }
  });
});
