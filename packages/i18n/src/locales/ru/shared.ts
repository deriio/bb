import { ruCoreUi } from "./core-ui.js";
import { ruSharedUi } from "./shared-ui.js";
import { ruThreadView } from "./thread-view.js";

export const ruShared = {
  ...ruCoreUi,
  ...ruThreadView,
  ...ruSharedUi,
} as const satisfies Record<string, string>;
