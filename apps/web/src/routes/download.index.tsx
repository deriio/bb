import { t } from "@bb/i18n";
import { createFileRoute } from "@tanstack/react-router";

import { useInitAnalytics } from "../landing/analytics";
import {
  DownloadPage,
  getDownloadPageTitle,
} from "../landing/download-page";
import { pageMeta, siteHeadLinks } from "../landing/page-head";
import { DOWNLOAD_PAGE_PATH } from "../landing/site";

export const Route = createFileRoute("/download/")({
  head: () => ({
    meta: pageMeta(
      getDownloadPageTitle(t),
      t(
        "web.download.pageDescription",
        "Download bb for macOS, Windows, and Linux, install it from a terminal, or get the iPhone and Android apps. Free and open source.",
      ),
      DOWNLOAD_PAGE_PATH,
    ),
    links: siteHeadLinks(),
  }),
  component: DownloadRoute,
});

function DownloadRoute() {
  useInitAnalytics();
  return <DownloadPage />;
}
