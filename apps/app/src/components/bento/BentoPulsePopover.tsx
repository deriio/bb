import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ThreadListEntry } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bb/shared-ui/popover";
import { cn } from "@bb/shared-ui/lib/utils";
import { desktopAttentionThreads } from "@/components/layout/faviconAttentionDot";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { getThreadLocationPath, isProjectlessProjectId } from "@/lib/route-paths";
import { getThreadDisplayTitle } from "@/lib/thread-title";
import { formatRelativeTime } from "@/lib/relative-time";
import { useRelativeTimeNow } from "@/lib/bento/useRelativeTimeNow";

interface AttentionItem {
  thread: ThreadListEntry;
  projectName: string;
  kind: "pending" | "unread";
}

export function useBentoAttentionItems(): {
  items: AttentionItem[];
  pendingCount: number;
  unreadCount: number;
  totalCount: number;
} {
  const { data } = useSidebarNavigation();

  return useMemo(() => {
    if (!data) {
      return { items: [], pendingCount: 0, unreadCount: 0, totalCount: 0 };
    }
    const projectNameById = new Map<string, string>();
    projectNameById.set(data.personalProject.id, data.personalProject.name);
    for (const project of data.projects) {
      projectNameById.set(project.id, project.name);
    }

    const allThreads: ThreadListEntry[] = [
      ...data.projects.flatMap((project) => project.threads),
      ...data.personalProject.threads,
    ];
    const threadById = new Map(allThreads.map((thread) => [thread.id, thread]));
    const attention = desktopAttentionThreads(allThreads);

    const items: AttentionItem[] = [];
    for (const id of attention.pendingThreadIds) {
      const thread = threadById.get(id);
      if (!thread) continue;
      items.push({
        thread,
        projectName:
          projectNameById.get(thread.projectId) ??
          (isProjectlessProjectId(thread.projectId)
            ? data.personalProject.name
            : thread.projectId),
        kind: "pending",
      });
    }
    for (const id of attention.unreadThreadIds) {
      const thread = threadById.get(id);
      if (!thread) continue;
      items.push({
        thread,
        projectName:
          projectNameById.get(thread.projectId) ??
          (isProjectlessProjectId(thread.projectId)
            ? data.personalProject.name
            : thread.projectId),
        kind: "unread",
      });
    }

    return {
      items,
      pendingCount: attention.pendingThreadIds.length,
      unreadCount: attention.unreadThreadIds.length,
      totalCount: items.length,
    };
  }, [data]);
}

export function BentoPulsePopover({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { items, pendingCount, totalCount } = useBentoAttentionItems();
  const now = useRelativeTimeNow();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="bento-pulse-trigger"
          aria-label={`Пульс: ${totalCount} требуют внимания`}
          className={cn(
            "bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium tabular-nums",
            totalCount > 0
              ? "border-border bg-surface-raised text-foreground hover:bg-state-hover"
              : "border-transparent text-muted-foreground hover:bg-state-hover hover:text-foreground",
            className,
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full",
              pendingCount > 0
                ? "bg-primary"
                : totalCount > 0
                  ? "bg-success"
                  : "bg-muted-foreground/45",
            )}
          />
          <span>{totalCount}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={6}
        mobileTitle="Пульс агентов"
        className="bb-bento-popover w-80 p-3"
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="bb-bento-kicker">Пульс по всем проектам</span>
          <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
            {totalCount}
          </span>
        </div>
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/70 py-6 text-center">
            <Icon
              name="CircleCheck"
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-xs font-medium text-foreground">
              Все сессии спокойны
            </p>
            <p className="text-[11px] text-muted-foreground">
              Нет тредов, ожидающих ответа или просмотра
            </p>
          </div>
        ) : (
          <ul className="bb-bento-row-list max-h-72 px-1">
            {items.map(({ thread, projectName, kind }) => (
              <li key={thread.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    void navigate(
                      getThreadLocationPath({
                        projectId: thread.projectId,
                        threadId: thread.id,
                      }),
                    );
                  }}
                  className="bb-bento-row w-full cursor-pointer justify-between"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "size-2 shrink-0 rounded-full",
                        kind === "pending" ? "bg-primary" : "bg-success",
                      )}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-foreground">
                        {getThreadDisplayTitle(thread)}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {projectName} ·{" "}
                        {kind === "pending" ? "Ждёт ответа" : "Непрочитано"}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    {formatRelativeTime({
                      timestamp: thread.latestAttentionAt ?? thread.updatedAt,
                      now,
                    })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
