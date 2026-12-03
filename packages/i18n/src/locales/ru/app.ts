import { ruAppLib } from "./app-lib.js";
import { ruAppPanels } from "./app-panels.js";
import { ruAppPluginsUi } from "./app-plugins-ui.js";
import { ruAppSettings } from "./app-settings.js";
import { ruAppShell } from "./app-shell.js";
import { ruAppThread } from "./app-thread.js";

export const ruApp = {
  ...ruAppSettings,
  ...ruAppShell,
  ...ruAppThread,
  ...ruAppPanels,
  ...ruAppPluginsUi,
  ...ruAppLib,
} as const satisfies Record<string, string>;
