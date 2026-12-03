import { initializeLocale, registerLocaleMessages } from "@bb/i18n";
import { ruShared } from "@bb/i18n/ru/shared";
import { ruWeb } from "@bb/i18n/ru/web";
import { createRouter } from "@tanstack/react-router";
import { stringifySiteSearch } from "./lib/search-serialization";
import { routeTree } from "./routeTree.gen";

registerLocaleMessages("ru", { ...ruShared, ...ruWeb });
initializeLocale();

export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    stringifySearch: stringifySiteSearch,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
  interface StaticDataRouteOption {
    ownsCanonical?: boolean;
  }
}
