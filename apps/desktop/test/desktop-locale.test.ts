import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  registerLocaleMessages,
  resetI18nForTests,
  setLocale,
} from "@bb/i18n";
import { ruDesktop } from "@bb/i18n/ru/desktop";
import type { ContextMenuParams, MenuItemConstructorOptions } from "electron";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({
  app: { name: "bb" },
  clipboard: { writeText: vi.fn() },
  Menu: {
    buildFromTemplate: (template: MenuItemConstructorOptions[]) => ({
      popup: vi.fn(),
      template,
    }),
    sendActionToFirstResponder: vi.fn(),
  },
  shell: { openExternal: vi.fn() },
}));

import {
  buildDesktopAboutDetails,
  createDesktopAboutDialogOptions,
  formatBuildAge,
} from "../src/desktop-about-panel.js";
import { buildDesktopContextMenuTemplate } from "../src/desktop-context-menu.js";
import {
  DESKTOP_LOCALE_FILE_NAME,
  readPersistedDesktopLocale,
  writePersistedDesktopLocale,
} from "../src/desktop-locale.js";
import { renderExistingServerDialogHtml } from "../src/existing-server-dialog.js";
import { createFindBarViewUrl } from "../src/find-bar-view.js";
import { createLogViewerViewUrl } from "../src/log-viewer.js";
import { buildApplicationMenuTemplate } from "../src/menu.js";
import { builtinServerName } from "../src/server-target.js";

const tempDirs: string[] = [];

async function createTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "bb-desktop-locale-"));
  tempDirs.push(dir);
  return dir;
}

beforeEach(() => {
  registerLocaleMessages("ru", ruDesktop);
  setLocale("ru");
});

afterEach(async () => {
  resetI18nForTests();
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { force: true, recursive: true })),
  );
});

describe("desktop locale persistence", () => {
  it("returns null when no preference file exists or JSON is invalid", async () => {
    const dir = await createTempDir();
    await expect(
      readPersistedDesktopLocale({ userDataPath: dir }),
    ).resolves.toBeNull();

    await writeFile(join(dir, DESKTOP_LOCALE_FILE_NAME), "{not-json", "utf8");
    await expect(
      readPersistedDesktopLocale({ userDataPath: dir }),
    ).resolves.toBeNull();

    await writeFile(
      join(dir, DESKTOP_LOCALE_FILE_NAME),
      JSON.stringify({ locale: "fr" }),
      "utf8",
    );
    await expect(
      readPersistedDesktopLocale({ userDataPath: dir }),
    ).resolves.toBeNull();
  });

  it("round-trips a valid persisted locale preference", async () => {
    const dir = await createTempDir();
    await writePersistedDesktopLocale({ locale: "en", userDataPath: dir });
    await expect(
      readPersistedDesktopLocale({ userDataPath: dir }),
    ).resolves.toBe("en");

    await writePersistedDesktopLocale({ locale: "system", userDataPath: dir });
    await expect(
      readPersistedDesktopLocale({ userDataPath: dir }),
    ).resolves.toBe("system");
  });
});

describe("desktop Russian localization", () => {
  it("translates application menu and built-in server names dynamically", () => {
    expect(builtinServerName("darwin")).toBe("Этот Mac");
    expect(builtinServerName("linux")).toBe("Этот компьютер");

    const template = buildApplicationMenuTemplate({
      accelerators: {
        closeWindowOrSideTab: undefined,
        createNewWindow: undefined,
        forceReloadWindow: undefined,
        openNewTab: undefined,
        openNewThread: undefined,
        openSettings: undefined,
        reloadWindow: undefined,
        reopenClosedTab: undefined,
      },
      addServer: () => {},
      closeWindowOrSideTab: () => {},
      connectServersSkipReason: "no-credential",
      createNewWindow: () => {},
      isMac: true,
      openAbout: () => {},
      openLocalLogs: () => {},
      openNewTab: () => {},
      openNewThread: () => {},
      openSettings: () => {},
      reloadWindow: () => {},
      reopenClosedTab: () => {},
      selectServer: () => {},
      servers: [
        { checked: true, id: "builtin", name: builtinServerName("darwin") },
      ],
      setServerUrl: () => {},
      showBuiltinServer: true,
      signInToConnect: () => {},
      toggleBuiltinServer: () => {},
      zoomFocusedPage: () => {},
    });

    expect(template.map((item) => item.label)).toEqual([
      "bb",
      "Файл",
      "Правка",
      "Вид",
      "Окно",
      "Справка",
    ]);

    const windowMenu = template.find((item) => item.label === "Окно")
      ?.submenu as MenuItemConstructorOptions[];
    const serverSubmenu = windowMenu.find((item) => item.label === "Сервер")
      ?.submenu as MenuItemConstructorOptions[];
    expect(serverSubmenu.map((item) => item.label ?? `<${item.type}>`)).toEqual(
      [
        "Этот Mac",
        "<separator>",
        "Войти в bb Connect…",
        "Добавить сервер…",
        "Изменить сервер…",
        "<separator>",
        "Показывать Этот Mac",
      ],
    );

    setLocale("en");
    expect(builtinServerName("darwin")).toBe("This Mac");
  });

  it("translates context menu items in Russian", () => {
    const template = buildDesktopContextMenuTemplate({
      allowSameOriginLinks: false,
      params: {
        dictionarySuggestions: [],
        editFlags: {
          canCopy: true,
          canCut: false,
          canDelete: false,
          canEditRichly: false,
          canPaste: true,
          canRedo: false,
          canSelectAll: true,
          canUndo: false,
        },
        isEditable: true,
        linkURL: "https://example.com",
        misspelledWord: "bbapp",
        pageURL: "http://localhost:38886",
      } as unknown as ContextMenuParams,
      webContents: {
        copyImageAt: () => {},
        downloadURL: () => {},
        replaceMisspelling: () => {},
        session: {
          addWordToSpellCheckerDictionary: () => true,
          setSpellCheckerEnabled: () => {},
        },
      },
    });

    expect(template[0]).toMatchObject({ label: "Варианты не найдены" });
    expect(template[1]).toMatchObject({
      label: "Добавить «bbapp» в словарь",
    });
    expect(template[3]).toMatchObject({ label: "Открыть в браузере" });
    expect(template[4]).toMatchObject({ label: "Копировать ссылку" });
    expect(template[6]).toMatchObject({ label: "Отменить", role: "undo" });
  });

  it("formats Russian about panel details and pluralized build age", () => {
    const now = Date.parse("2026-08-10T12:00:00.000Z");
    expect(formatBuildAge("2026-08-10T01:00:00.000Z", now)).toBe("сегодня");
    expect(formatBuildAge("2026-08-09T12:00:00.000Z", now)).toBe(
      "1 день назад",
    );
    expect(formatBuildAge("2026-08-07T12:00:00.000Z", now)).toBe(
      "3 дня назад",
    );
    expect(formatBuildAge("2026-08-05T12:00:00.000Z", now)).toBe(
      "5 дней назад",
    );

    const options = createDesktopAboutDialogOptions(
      {
        applicationName: "bb",
        buildDate: "2026-08-05T12:00:00.000Z",
        channel: "latest",
        commit: "",
        electronVersion: "44.0.0",
        osArch: "arm64",
        osRelease: "24.0.0",
        osType: "Darwin",
        platform: "darwin",
        pluginSdkVersion: "1.0.0",
        version: "0.50.1",
      },
      now,
    );
    expect(options.buttons).toEqual(["ОК", "Копировать"]);
    expect(
      buildDesktopAboutDetails(
        {
          applicationName: "bb",
          buildDate: "",
          channel: "latest",
          commit: "",
          electronVersion: "44.0.0",
          osArch: "arm64",
          osRelease: "24.0.0",
          osType: "Darwin",
          platform: "darwin",
          pluginSdkVersion: "1.0.0",
          version: "0.50.1",
        },
        now,
      ),
    ).toContain("Тип сборки: Стабильная\nКоммит: неизвестно");
  });

  it("renders Russian HTML for find bar, log viewer, and existing server dialog", () => {
    const findHtml = decodeURIComponent(
      createFindBarViewUrl().replace("data:text/html;charset=utf-8,", ""),
    );
    expect(findHtml).toContain('<html lang="ru">');
    expect(findHtml).toContain('placeholder="Поиск в окне"');

    const logHtml = decodeURIComponent(
      createLogViewerViewUrl({ logDir: "/tmp/logs" }).replace(
        "data:text/html;charset=utf-8,",
        "",
      ),
    );
    expect(logHtml).toContain('<html lang="ru">');
    expect(logHtml).toContain("<h1>Локальные логи</h1>");
    expect(logHtml).toContain(">0 строк<");

    const serverHtml = renderExistingServerDialogHtml({
      details: {
        dataDir: "/tmp/bb",
        entryPath: "/opt/bb",
        pid: 123,
        startedAt: "2026-08-03T11:30:00.000Z",
        surface: "web",
        version: "0.50.1",
      },
      now: new Date("2026-08-03T12:00:00.000Z"),
      serverUrl: "http://127.0.0.1:38886",
    });
    expect(serverHtml).toContain('<html lang="ru">');
    expect(serverHtml).toContain(">Подключиться<");
    expect(serverHtml).toContain("30 мин назад в терминале (pid 123)");
  });
});
