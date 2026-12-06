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
  kind: "pending" | "unread" | "active" | "recent";
}

function toTimestampMs(value: number | string | null | undefined): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === "string" && value.length > 0) {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function getThreadSortTimestamp(thread: ThreadListEntry): number {
  return toTimestampMs(
    thread.latestAttentionAt ?? thread.updatedAt ?? thread.createdAt,
  );
}

function getThreadRecentTimestamp(thread: ThreadListEntry): number {
  return toTimestampMs(thread.updatedAt ?? thread.createdAt);
}

export function useBentoAttentionItems(): {
  items: AttentionItem[];
  recentItems: AttentionItem[];
  pendingCount: number;
  unreadCount: number;
  totalCount: number;
} {
  const { data } = useSidebarNavigation();

  return useMemo(() => {
    if (!data) {
      return {
        items: [],
        recentItems: [],
        pendingCount: 0,
        unreadCount: 0,
        totalCount: 0,
      };
    }
    const projectNameById = new Map<string, string>();
    projectNameById.set(data.personalProject.id, data.personalProject.name);
    for (const project of data.projects) {
      projectNameById.set(project.id, project.name);
    }

    const resolveProjectName = (projectId: string) =>
      projectNameById.get(projectId) ??
      (isProjectlessProjectId(projectId)
        ? data.personalProject.name
        : projectId);

    const allThreads: ThreadListEntry[] = [
      ...data.projects.flatMap((project) => project.threads),
      ...data.personalProject.threads,
    ];
    const threadById = new Map(allThreads.map((thread) => [thread.id, thread]));
    const attention = desktopAttentionThreads(allThreads);

    const items: AttentionItem[] = [];
    const seenAttentionIds = new Set<string>();
    for (const thread of allThreads) {
      if (thread.status === "active" || thread.status === "starting") {
        seenAttentionIds.add(thread.id);
        items.push({
          thread,
          projectName: resolveProjectName(thread.projectId),
          kind: "active",
        });
      }
    }
    for (const id of attention.pendingThreadIds) {
      if (seenAttentionIds.has(id)) continue;
      const thread = threadById.get(id);
      if (!thread) continue;
      seenAttentionIds.add(id);
      items.push({
        thread,
        projectName: resolveProjectName(thread.projectId),
        kind: "pending",
      });
    }
    for (const id of attention.unreadThreadIds) {
      if (seenAttentionIds.has(id)) continue;
      const thread = threadById.get(id);
      if (!thread) continue;
      seenAttentionIds.add(id);
      items.push({
        thread,
        projectName: resolveProjectName(thread.projectId),
        kind: "unread",
      });
    }

    items.sort(
      (a, b) =>
        getThreadSortTimestamp(b.thread) - getThreadSortTimestamp(a.thread),
    );

    const recentItems: AttentionItem[] = [...allThreads]
      .sort(
        (a, b) =>
          getThreadRecentTimestamp(b) - getThreadRecentTimestamp(a),
      )
      .slice(0, 6)
      .map((thread) => ({
        thread,
        projectName: resolveProjectName(thread.projectId),
        kind:
          thread.status === "active" || thread.status === "starting"
            ? "active"
            : "recent",
      }));

    return {
      items,
      recentItems,
      pendingCount: attention.pendingThreadIds.length,
      unreadCount: attention.unreadThreadIds.length,
      totalCount: items.length,
    };
  }, [data]);
}

export function BentoPulsePopover({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { items, recentItems, pendingCount, totalCount } =
    useBentoAttentionItems();
  const now = useRelativeTimeNow();

  const renderRow = ({ thread, projectName, kind }: AttentionItem) => (
    <li key={`${kind}:${thread.id}`}>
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
              kind === "active" || kind === "pending"
                ? "bg-primary"
                : kind === "unread"
                  ? "bg-success"
                  : "bg-muted-foreground/45",
            )}
          />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium text-foreground">
              {getThreadDisplayTitle(thread)}
            </div>
            <div className="truncate text-[11px] text-muted-foreground">
              {projectName} ·{" "}
              {kind === "active"
                ? "В работе"
                : kind === "pending"
                  ? "Ждёт ответа"
                  : kind === "unread"
                    ? "Непрочитано"
                    : "Недавняя"}
            </div>
          </div>
        </div>
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
          {formatRelativeTime({
            timestamp: thread.updatedAt ?? thread.latestAttentionAt,
            now,
          })}
        </span>
      </button>
    </li>
  );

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
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="bb-bento-popover w-80 p-3"
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="bb-bento-kicker">Недавние сессии</span>
          <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
            {recentItems.length}
          </span>
        </div>
        {recentItems.length === 0 && items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border/70 py-6 text-center">
            <Icon
              name="CircleCheck"
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <p className="text-xs font-medium text-foreground">
              Нет недавних сессий
            </p>
          </div>
        ) : (
          <div className="max-h-80 space-y-2.5 overflow-y-auto px-0.5">
            {recentItems.length > 0 ? (
              <ul className="bb-bento-row-list">{recentItems.map(renderRow)}</ul>
            ) : null}
            {items.length > 0 ? (
              <div className="space-y-1 border-t border-border/60 pt-2">
                <div className="flex items-center justify-between px-1">
                  <span className="bb-bento-kicker">Ждут внимания</span>
                  <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                    {items.length}
                  </span>
                </div>
                <ul className="bb-bento-row-list">
                  {items.slice(0, 5).map(renderRow)}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
