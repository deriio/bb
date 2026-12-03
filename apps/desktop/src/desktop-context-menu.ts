import { getLocale, t } from "@bb/i18n";
import {
  clipboard,
  Menu,
  shell,
  type ContextMenuParams,
  type Event,
  type MenuItemConstructorOptions,
  type Session,
} from "electron";

export interface DesktopContextMenuWebContents {
  on(
    eventName: "context-menu",
    listener: (event: Event, params: ContextMenuParams) => void,
  ): void;
  copyImageAt(x: number, y: number): void;
  downloadURL(url: string): void;
  replaceMisspelling(text: string): void;
  session: Pick<
    Session,
    "addWordToSpellCheckerDictionary" | "setSpellCheckerEnabled"
  >;
}

interface DesktopContextMenuSpellcheckContext {
  dictionarySuggestions: string[];
  misspelledWord: string;
}

interface BuildDesktopContextMenuTemplateArgs {
  params: ContextMenuParams;
  allowSameOriginLinks: boolean;
  webContents: Pick<
    DesktopContextMenuWebContents,
    "copyImageAt" | "downloadURL" | "replaceMisspelling" | "session"
  >;
}

interface RegisterDesktopContextMenuArgs {
  webContents: DesktopContextMenuWebContents;
}

function pushSeparatorIfNeeded(template: MenuItemConstructorOptions[]): void {
  if (template.length === 0) {
    return;
  }
  if (template.at(-1)?.type === "separator") {
    return;
  }
  template.push({ type: "separator" });
}

function trimTrailingSeparator(
  template: MenuItemConstructorOptions[],
): MenuItemConstructorOptions[] {
  if (template.at(-1)?.type !== "separator") {
    return template;
  }
  return template.slice(0, -1);
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function isWebLink(
  { linkURL, pageURL }: Pick<ContextMenuParams, "linkURL" | "pageURL">,
  allowSameOriginLinks: boolean,
): boolean {
  const link = parseUrl(linkURL);
  if (link === null) {
    return false;
  }
  return (
    (link.protocol === "http:" || link.protocol === "https:") &&
    (allowSameOriginLinks || link.origin !== parseUrl(pageURL)?.origin)
  );
}

async function copyLink(url: string): Promise<void> {
  try {
    await clipboard.writeText(url);
  } catch (error) {
    console.error("Could not copy link", error);
  }
}

function getSpellcheckContextFromParams(
  params: ContextMenuParams,
): DesktopContextMenuSpellcheckContext | null {
  if (!params.isEditable || params.misspelledWord.length === 0) {
    return null;
  }
  return {
    dictionarySuggestions: params.dictionarySuggestions,
    misspelledWord: params.misspelledWord,
  };
}

function editRoleMenuItem(
  role: NonNullable<MenuItemConstructorOptions["role"]>,
  enabled: boolean,
  label: string,
): MenuItemConstructorOptions {
  return getLocale() === "en" ? { role, enabled } : { role, enabled, label };
}

export function buildDesktopContextMenuTemplate({
  params,
  webContents,
  allowSameOriginLinks,
}: BuildDesktopContextMenuTemplateArgs): MenuItemConstructorOptions[] {
  const template: MenuItemConstructorOptions[] = [];
  const spellcheckContext = getSpellcheckContextFromParams(params);

  if (spellcheckContext !== null) {
    if (spellcheckContext.dictionarySuggestions.length > 0) {
      for (const suggestion of spellcheckContext.dictionarySuggestions) {
        template.push({
          label: suggestion,
          click: () => {
            webContents.replaceMisspelling(suggestion);
          },
        });
      }
    } else {
      template.push({
        label: t(
          "desktop.contextMenu.noSpellingSuggestions",
          "No Spelling Suggestions",
        ),
        enabled: false,
      });
    }
    template.push({
      label: t(
        "desktop.contextMenu.addToDictionary",
        'Add "{word}" to Dictionary',
        { word: spellcheckContext.misspelledWord },
      ),
      click: () => {
        webContents.session.addWordToSpellCheckerDictionary(
          spellcheckContext.misspelledWord,
        );
      },
    });
    pushSeparatorIfNeeded(template);
  }

  if (isWebLink(params, allowSameOriginLinks)) {
    template.push({
      label: t("desktop.contextMenu.openInBrowser", "Open in Browser"),
      click: () => {
        void shell.openExternal(params.linkURL);
      },
    });
  }
  if (params.linkURL.length > 0) {
    template.push({
      label: t("desktop.contextMenu.copyLink", "Copy Link"),
      click: () => {
        void copyLink(params.linkURL);
      },
    });
    pushSeparatorIfNeeded(template);
  }

  if (params.mediaType === "image" && params.srcURL.length > 0) {
    template.push(
      {
        label: t("desktop.contextMenu.copyImage", "Copy Image"),
        enabled: params.hasImageContents,
        click: () => {
          webContents.copyImageAt(params.x, params.y);
        },
      },
      {
        label: t("desktop.contextMenu.saveImageAs", "Save Image As…"),
        click: () => {
          webContents.downloadURL(params.srcURL);
        },
      },
    );
    pushSeparatorIfNeeded(template);
  }

  if (params.isEditable) {
    const { editFlags } = params;
    template.push(
      editRoleMenuItem("undo", editFlags.canUndo, t("desktop.menu.undo", "Undo")),
      editRoleMenuItem("redo", editFlags.canRedo, t("desktop.menu.redo", "Redo")),
      { type: "separator" },
      editRoleMenuItem("cut", editFlags.canCut, t("desktop.menu.cut", "Cut")),
      editRoleMenuItem("copy", editFlags.canCopy, t("desktop.menu.copy", "Copy")),
      editRoleMenuItem(
        "paste",
        editFlags.canPaste,
        t("desktop.menu.paste", "Paste"),
      ),
      editRoleMenuItem(
        "delete",
        editFlags.canDelete,
        t("desktop.contextMenu.delete", "Delete"),
      ),
      { type: "separator" },
      editRoleMenuItem(
        "selectAll",
        editFlags.canSelectAll,
        t("desktop.menu.selectAll", "Select All"),
      ),
    );
    return trimTrailingSeparator(template);
  }

  if (params.selectionText.length > 0 && params.editFlags.canCopy) {
    template.push(editRoleMenuItem("copy", true, t("desktop.menu.copy", "Copy")));
  }
  if (params.editFlags.canSelectAll) {
    template.push(
      editRoleMenuItem(
        "selectAll",
        true,
        t("desktop.menu.selectAll", "Select All"),
      ),
    );
  }

  return trimTrailingSeparator(template);
}

function showDesktopContextMenu({
  params,
  webContents,
}: RegisterDesktopContextMenuArgs & {
  params: ContextMenuParams;
}): void {
  const template = buildDesktopContextMenuTemplate({
    allowSameOriginLinks: false,
    params,
    webContents,
  });
  if (template.length === 0) {
    return;
  }
  Menu.buildFromTemplate(template).popup();
}

export function registerDesktopContextMenu({
  webContents,
}: RegisterDesktopContextMenuArgs): void {
  webContents.session.setSpellCheckerEnabled(true);
  webContents.on("context-menu", (_event, params) => {
    showDesktopContextMenu({ params, webContents });
  });
}
