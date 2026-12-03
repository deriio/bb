import { t } from "@bb/i18n";
import type { Thread } from "@bb/domain";

export function getThreadDisplayTitle(
  thread: Pick<Thread, "id" | "title" | "titleFallback">,
): string {
  if (thread.title && thread.title.trim().length > 0) return thread.title;
  if (thread.titleFallback && thread.titleFallback.trim().length > 0) {
    return thread.titleFallback;
  }
  return t("appLib.thread.fallbackTitle", "Thread {id}", {
    id: thread.id.slice(0, 8),
  });
}
