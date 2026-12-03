import { ipcMain, type BrowserWindow } from "electron";
import { getLocale, t } from "@bb/i18n";
import { escapeHtmlText } from "@bb/text-utils";
import {
  createDesktopDialogWindow,
  DESKTOP_DIALOG_BASE_CSS,
  showDesktopDialogHtml,
} from "./desktop-dialog-window.js";
import {
  BB_DESKTOP_EXISTING_SERVER_DIALOG_CHOOSE_CHANNEL,
  existingServerDialogChooseRequestSchema,
} from "./existing-server-dialog-ipc.js";
import type { ForeignRuntimeDetails } from "./foreign-runtime.js";
import { builtinServerName } from "./server-target.js";

type ExistingServerDialogChoice = "connect" | "quit" | "replace";

interface OpenExistingServerDialogArgs {
  details: ForeignRuntimeDetails | null;
  parentWindow: BrowserWindow | null;
  preloadPath: string;
  serverUrl: string;
}

interface DetailRow {
  label: string;
  value: string;
}

export function formatStartedAt(startedAt: string, now: Date): string {
  const started = new Date(startedAt);
  if (Number.isNaN(started.getTime())) {
    return startedAt;
  }

  const elapsedMinutes = Math.floor(
    (now.getTime() - started.getTime()) / 60_000,
  );
  if (elapsedMinutes < 1) {
    return t("desktop.existingServer.startedJustNow", "just now");
  }
  if (elapsedMinutes < 60) {
    return t("desktop.existingServer.startedMinutesAgo", "{count} min ago", {
      count: elapsedMinutes,
    });
  }
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) {
    return t("desktop.existingServer.startedHoursAgo", "{count} h ago", {
      count: elapsedHours,
    });
  }
  return t("desktop.existingServer.startedDaysAgo", "{count} d ago", {
    count: Math.floor(elapsedHours / 24),
  });
}

export function formatSurface(surface: string): string {
  return surface === "desktop"
    ? t("desktop.existingServer.surfaceDesktop", "the bb desktop app")
    : t("desktop.existingServer.surfaceTerminal", "a terminal");
}

function buildDetailRows(args: {
  details: ForeignRuntimeDetails | null;
  now: Date;
  serverUrl: string;
}): DetailRow[] {
  const rows: DetailRow[] = [
    {
      label: t("desktop.existingServer.labelAddress", "Address"),
      value: args.serverUrl,
    },
  ];
  if (args.details === null) {
    return rows;
  }
  rows.push(
    {
      label: t("desktop.existingServer.labelData", "Data"),
      value: args.details.dataDir,
    },
    {
      label: t("desktop.existingServer.labelVersion", "Version"),
      value: args.details.version,
    },
    {
      label: t("desktop.existingServer.labelStarted", "Started"),
      value: t(
        "desktop.existingServer.startedValue",
        "{when} by {surface} (pid {pid})",
        {
          when: formatStartedAt(args.details.startedAt, args.now),
          surface: formatSurface(args.details.surface),
          pid: String(args.details.pid),
        },
      ),
    },
  );
  return rows;
}

interface RenderExistingServerDialogHtmlArgs {
  details: ForeignRuntimeDetails | null;
  now: Date;
  serverUrl: string;
}

export function renderExistingServerDialogHtml(
  args: RenderExistingServerDialogHtmlArgs,
): string {
  const rows = buildDetailRows({
    details: args.details,
    now: args.now,
    serverUrl: args.serverUrl,
  });
  const detailHtml = rows
    .map(
      (row) =>
        `<div class="row"><span>${escapeHtmlText(row.label)}</span><code>${escapeHtmlText(
          row.value,
        )}</code></div>`,
    )
    .join("\n      ");
  const canReplace = args.details !== null;
  const replaceButtonHtml = canReplace
    ? `<button type="button" data-choice="replace">${escapeHtmlText(
        t("desktop.existingServer.quitOther", "Quit other bb"),
      )}</button>`
    : "";
  const replaceWarningHtml = canReplace
    ? `<p class="warning">${escapeHtmlText(
        t(
          "desktop.existingServer.replaceWarning",
          "If you stop the running copy, its agent threads stop too.",
        ),
      )}</p>`
    : "";
  const introText = canReplace
    ? t(
        "desktop.existingServer.introCanReplace",
        "This app can use the copy that is already running, or you can stop it and start a new one.",
      )
    : t(
        "desktop.existingServer.introCannotReplace",
        "This app can use the copy that is already running. bb cannot identify that copy, so it cannot stop it for you.",
      );
  const title = t("desktop.existingServer.title", "bb is already running");
  const heading = t(
    "desktop.existingServer.heading",
    "bb is already running on {serverName}",
    { serverName: builtinServerName(process.platform) },
  );

  return `<!doctype html>
<html lang="${getLocale()}">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
  <title>${escapeHtmlText(title)}</title>
  <style>
${DESKTOP_DIALOG_BASE_CSS}

    .details {
      border: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
      border-radius: 6px;
      padding: 8px 10px;
    }

    .row {
      display: flex;
      font-size: 12px;
      gap: 10px;
      line-height: 1.6;
    }

    .row span {
      color: color-mix(in srgb, CanvasText 55%, transparent);
      flex: 0 0 62px;
    }

    .row code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      overflow-wrap: anywhere;
    }

    .warning {
      margin: 12px 0 0;
    }

    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      justify-content: flex-end;
      margin-top: 14px;
    }

    button[data-choice="connect"] {
      background: AccentColor;
      border-color: AccentColor;
      color: AccentColorText;
    }
  </style>
</head>
<body>
  <h1>${escapeHtmlText(heading)}</h1>
  <p>${escapeHtmlText(introText)}</p>
  <div class="details">
      ${detailHtml}
  </div>
  ${replaceWarningHtml}
  <div class="actions">
    <button type="button" data-choice="quit">${escapeHtmlText(
      t("desktop.existingServer.quitThis", "Quit this bb"),
    )}</button>
    ${replaceButtonHtml}
    <button type="button" data-choice="connect">${escapeHtmlText(
      t("desktop.existingServer.connect", "Connect"),
    )}</button>
  </div>
</body>
</html>`;
}

export function openExistingServerDialog(
  args: OpenExistingServerDialogArgs,
): Promise<ExistingServerDialogChoice> {
  const dialogWindow = createDesktopDialogWindow({
    parentWindow: args.parentWindow,
    preloadPath: args.preloadPath,
    title: t("desktop.existingServer.title", "bb is already running"),
    width: 460,
  });

  return new Promise<ExistingServerDialogChoice>((resolvePromise) => {
    let settled = false;

    function finish(choice: ExistingServerDialogChoice): void {
      if (settled) {
        return;
      }
      settled = true;
      ipcMain.removeListener(
        BB_DESKTOP_EXISTING_SERVER_DIALOG_CHOOSE_CHANNEL,
        handleChoose,
      );
      if (!dialogWindow.isDestroyed()) {
        dialogWindow.close();
      }
      resolvePromise(choice);
    }

    function handleChoose(
      event: { sender: { id: number } },
      payload: unknown,
    ): void {
      if (event.sender.id !== dialogWindow.webContents.id) {
        return;
      }
      const parsed = existingServerDialogChooseRequestSchema.safeParse(payload);
      if (!parsed.success) {
        return;
      }
      finish(parsed.data.choice);
    }

    ipcMain.on(BB_DESKTOP_EXISTING_SERVER_DIALOG_CHOOSE_CHANNEL, handleChoose);
    dialogWindow.on("closed", () => {
      finish("quit");
    });

    showDesktopDialogHtml(
      dialogWindow,
      renderExistingServerDialogHtml({
        details: args.details,
        now: new Date(),
        serverUrl: args.serverUrl,
      }),
    );
  });
}
