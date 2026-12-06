import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtomValue, useStore } from "jotai";
import type { ThreadListEntry } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { useIsCompactViewport } from "@bb/shared-ui/hooks/use-compact-viewport";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bb/shared-ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@bb/shared-ui/tooltip";
import { cn } from "@bb/shared-ui/lib/utils";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { useOpenNewThread } from "@/hooks/useOpenNewThread";
import { countPanes, findPaneByThread } from "@/lib/split-layout";
import { splitLayoutAtom } from "@/lib/split-layout/atoms";
import { openThread } from "@/lib/split-layout/openThread";
import { getThreadDisplayTitle } from "@/lib/thread-title";
import { createSinglePaneLayout } from "@/views/thread-detail/splitThreadNavigation";
import { BentoThreadHandoffButton } from "./BentoThreadHandoffButton";

export interface BentoThreadSplitControlsProps {
  projectId: string;
  threadId: string;
}

interface IndexedThreadEntry {
  thread: ThreadListEntry;
  projectName: string;
}

function getThreadStatusWeight(thread: ThreadListEntry): number {
  if (thread.hasPendingInteraction) return 3;
  if (thread.status === "active" || thread.status === "starting") return 2;
  return 1;
}

function getThreadStatusLabel(thread: ThreadListEntry): string {
  if (thread.hasPendingInteraction) return "Ждёт ответа";
  if (thread.status === "active" || thread.status === "starting") {
    return "Работает";
  }
  return "Готово";
}

function getThreadStatusDotClass(thread: ThreadListEntry): string {
  if (thread.hasPendingInteraction) return "bg-primary";
  if (thread.status === "active" || thread.status === "starting") {
    return "bg-success";
  }
  return "bg-muted-foreground/40";
}

export function BentoThreadSplitControls({
  projectId,
  threadId,
}: BentoThreadSplitControlsProps) {
  const navigate = useNavigate();
  const store = useStore();
  const isCompact = useIsCompactViewport();
  const openNewThread = useOpenNewThread();
  const { data: sidebarData } = useSidebarNavigation();
  const splitLayout = useAtomValue(splitLayoutAtom);

  const [childrenOpen, setChildrenOpen] = useState(false);
  const [splitPickerOpen, setSplitPickerOpen] = useState(false);
  const [splitFilter, setSplitFilter] = useState<"project" | "all">("project");
  const [searchQuery, setSearchQuery] = useState("");

  const allThreads = useMemo<IndexedThreadEntry[]>(() => {
    if (!sidebarData) return [];
    const collected: IndexedThreadEntry[] = [];
    for (const project of sidebarData.projects) {
      for (const thread of project.threads) {
        if (thread.archivedAt != null || thread.deletedAt != null) continue;
        collected.push({ thread, projectName: project.name });
      }
    }
    for (const thread of sidebarData.personalProject.threads) {
      if (thread.archivedAt != null || thread.deletedAt != null) continue;
      collected.push({
        thread,
        projectName: sidebarData.personalProject.name,
      });
    }
    return collected;
  }, [sidebarData]);

  const childThreads = useMemo(() => {
    return allThreads
      .filter(({ thread }) => thread.parentThreadId === threadId)
      .sort((a, b) => {
        const weightDiff =
          getThreadStatusWeight(b.thread) - getThreadStatusWeight(a.thread);
        if (weightDiff !== 0) return weightDiff;
        return (b.thread.updatedAt ?? 0) - (a.thread.updatedAt ?? 0);
      });
  }, [allThreads, threadId]);

  const activeChildCount = useMemo(
    () =>
      childThreads.filter(
        ({ thread }) =>
          thread.status === "active" || thread.status === "starting",
      ).length,
    [childThreads],
  );
  const pendingChildCount = useMemo(
    () =>
      childThreads.filter(({ thread }) => thread.hasPendingInteraction).length,
    [childThreads],
  );

  const openThreadSideBySide = useCallback(
    (target: { projectId: string; threadId: string }) => {
      if (!isCompact && store.get(splitLayoutAtom) === null) {
        store.set(
          splitLayoutAtom,
          createSinglePaneLayout({ projectId, threadId }),
        );
      }
      openThread({
        navigate,
        projectId: target.projectId,
        threadId: target.threadId,
        split: {
          zone: "right",
          store,
          isCompact,
        },
      });
    },
    [isCompact, navigate, projectId, store, threadId],
  );

  const paneCount = splitLayout ? countPanes(splitLayout.root) : 1;

  const sameProjectCandidates = useMemo(
    () =>
      allThreads.filter(
        ({ thread }) =>
          thread.id !== threadId && thread.projectId === projectId,
      ),
    [allThreads, projectId, threadId],
  );

  const effectiveSplitFilter =
    splitFilter === "project" && sameProjectCandidates.length === 0
      ? "all"
      : splitFilter;

  const filteredSplitCandidates = useMemo(() => {
    const base =
      effectiveSplitFilter === "project"
        ? sameProjectCandidates
        : allThreads.filter(({ thread }) => thread.id !== threadId);
    const normalized = searchQuery.trim().toLowerCase();
    const matched = normalized
      ? base.filter(({ thread, projectName }) => {
          const title = getThreadDisplayTitle(thread).toLowerCase();
          return (
            title.includes(normalized) ||
            projectName.toLowerCase().includes(normalized)
          );
        })
      : base;
    return matched
      .slice()
      .sort((a, b) => (b.thread.updatedAt ?? 0) - (a.thread.updatedAt ?? 0))
      .slice(0, 24);
  }, [
    allThreads,
    effectiveSplitFilter,
    sameProjectCandidates,
    searchQuery,
    threadId,
  ]);

  const handleCloseSplit = useCallback(() => {
    store.set(
      splitLayoutAtom,
      createSinglePaneLayout({ projectId, threadId }),
    );
    setSplitPickerOpen(false);
  }, [projectId, store, threadId]);

  const singleChild = childThreads.length === 1 ? childThreads[0] : null;
  const childPillDotClass =
    pendingChildCount > 0
      ? "bg-primary"
      : activeChildCount > 0
        ? "bg-success"
        : "bg-muted-foreground/45";
  const childPillLabel =
    singleChild !== null
      ? activeChildCount > 0
        ? "Субагент · работает"
        : pendingChildCount > 0
          ? "Субагент · ждёт"
          : "1 субагент"
      : activeChildCount > 0
        ? `Субагенты · ${activeChildCount}/${childThreads.length}`
        : `Субагенты · ${childThreads.length}`;

  return (
    <div className="flex shrink-0 items-center gap-1">
      {childThreads.length > 0 ? (
        singleChild !== null ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid="bento-child-sessions-trigger"
                onClick={() => {
                  openThreadSideBySide({
                    projectId: singleChild.thread.projectId,
                    threadId: singleChild.thread.id,
                  });
                }}
                className={cn(
                  "bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors",
                  pendingChildCount > 0
                    ? "border-primary/40 bg-primary/12 text-primary hover:bg-primary/18"
                    : activeChildCount > 0
                      ? "border-success/35 bg-success/10 text-foreground hover:bg-success/15"
                      : "border-border bg-surface-raised text-muted-foreground hover:bg-state-hover hover:text-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    childPillDotClass,
                  )}
                />
                <Icon
                  name="GitBranch"
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span className="hidden md:inline">{childPillLabel}</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>
              Открыть дочернюю сессию справа:{" "}
              {getThreadDisplayTitle(singleChild.thread)} (
              {getThreadStatusLabel(singleChild.thread)})
            </TooltipContent>
          </Tooltip>
        ) : (
          <Popover open={childrenOpen} onOpenChange={setChildrenOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-testid="bento-child-sessions-trigger"
                aria-expanded={childrenOpen}
                className={cn(
                  "bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors",
                  pendingChildCount > 0
                    ? "border-primary/40 bg-primary/12 text-primary hover:bg-primary/18"
                    : activeChildCount > 0
                      ? "border-success/35 bg-success/10 text-foreground hover:bg-success/15"
                      : "border-border bg-surface-raised text-muted-foreground hover:bg-state-hover hover:text-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    childPillDotClass,
                  )}
                />
                <Icon
                  name="GitBranch"
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span className="hidden md:inline">{childPillLabel}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={6}
              mobileTitle="Дочерние сессии"
              className="bb-bento-popover w-80 p-2.5"
            >
              <div className="mb-1.5 flex items-center justify-between px-1">
                <span className="bb-bento-kicker">Дочерние сессии</span>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {childThreads.length}
                </span>
              </div>
              <ul className="bb-bento-row-list max-h-64 px-0.5">
                {childThreads.map(({ thread }) => {
                  const isAlreadyOpen =
                    splitLayout !== null &&
                    findPaneByThread(
                      splitLayout.root,
                      thread.projectId,
                      thread.id,
                    ) !== null;
                  return (
                    <li key={thread.id}>
                      <button
                        type="button"
                        data-testid={`bento-child-session-item-${thread.id}`}
                        onClick={() => {
                          setChildrenOpen(false);
                          openThreadSideBySide({
                            projectId: thread.projectId,
                            threadId: thread.id,
                          });
                        }}
                        className="bb-bento-row w-full cursor-pointer justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              getThreadStatusDotClass(thread),
                            )}
                          />
                          <div className="min-w-0 text-left">
                            <div className="truncate text-[12.5px] font-medium text-foreground">
                              {getThreadDisplayTitle(thread)}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {getThreadStatusLabel(thread)}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 rounded bg-secondary/70 px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                          {isAlreadyOpen ? "Открыт" : "Справа"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </PopoverContent>
          </Popover>
        )
      ) : null}

      <Popover
        open={splitPickerOpen}
        onOpenChange={(nextOpen) => {
          setSplitPickerOpen(nextOpen);
          if (!nextOpen) {
            setSearchQuery("");
          }
        }}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-testid="bento-split-chat-trigger"
                aria-label="Открыть чат рядом"
                aria-expanded={splitPickerOpen}
                className={cn(
                  "bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors",
                  paneCount > 1
                    ? "border-primary/35 bg-primary/12 text-primary hover:bg-primary/18"
                    : "border-transparent text-muted-foreground hover:bg-state-hover hover:text-foreground",
                )}
              >
                <Icon
                  name="Columns2"
                  className="size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Рядом</span>
                {paneCount > 1 ? (
                  <span className="rounded bg-primary/20 px-1 text-[10px] font-semibold tabular-nums text-primary">
                    {paneCount}
                  </span>
                ) : null}
              </button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent>Открыть второй чат рядом (Split)</TooltipContent>
        </Tooltip>

        <PopoverContent
          align="end"
          sideOffset={6}
          mobileTitle="Открыть чат рядом"
          data-testid="bento-split-chat-popover"
          className="bb-bento-popover w-80 p-2.5"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="bb-bento-kicker">Открыть чат рядом</span>
              {paneCount > 1 ? (
                <button
                  type="button"
                  data-testid="bento-split-close-all"
                  onClick={handleCloseSplit}
                  className="bb-bento-pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded px-1.5 text-[11px] font-medium text-muted-foreground hover:bg-state-hover hover:text-foreground"
                >
                  <Icon name="X" className="size-3" aria-hidden="true" />
                  <span>1 окно</span>
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Icon
                  name="Search"
                  className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Найти сессию..."
                  data-testid="bento-split-search-input"
                  className="h-7 w-full rounded-md border border-border bg-background/60 pr-2 pl-7 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
                />
              </div>
              <button
                type="button"
                data-testid="bento-split-new-thread"
                onClick={() => {
                  setSplitPickerOpen(false);
                  if (!isCompact && store.get(splitLayoutAtom) === null) {
                    store.set(
                      splitLayoutAtom,
                      createSinglePaneLayout({ projectId, threadId }),
                    );
                  }
                  openNewThread({
                    projectId,
                    split: true,
                    focusPrompt: true,
                  });
                }}
                className="bb-bento-pressable inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border bg-surface-raised px-2 text-xs font-medium text-foreground hover:bg-state-hover"
              >
                <Icon name="Plus" className="size-3" aria-hidden="true" />
                <span>Новый</span>
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-md bg-secondary/50 p-0.5 text-[11px] font-medium">
              <button
                type="button"
                data-testid="bento-split-filter-project"
                onClick={() => setSplitFilter("project")}
                className={cn(
                  "flex-1 cursor-pointer rounded py-1 transition-colors",
                  effectiveSplitFilter === "project"
                    ? "bg-surface-raised text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Этот проект ({sameProjectCandidates.length})
              </button>
              <button
                type="button"
                data-testid="bento-split-filter-all"
                onClick={() => setSplitFilter("all")}
                className={cn(
                  "flex-1 cursor-pointer rounded py-1 transition-colors",
                  effectiveSplitFilter === "all"
                    ? "bg-surface-raised text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Все проекты
              </button>
            </div>

            {filteredSplitCandidates.length === 0 ? (
              <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                Нет других сессий для открытия рядом
              </p>
            ) : (
              <ul className="bb-bento-row-list max-h-60 px-0.5">
                {filteredSplitCandidates.map(({ thread, projectName }) => {
                  const isAlreadyOpen =
                    splitLayout !== null &&
                    findPaneByThread(
                      splitLayout.root,
                      thread.projectId,
                      thread.id,
                    ) !== null;
                  return (
                    <li key={thread.id}>
                      <button
                        type="button"
                        data-testid={`bento-split-chat-item-${thread.id}`}
                        onClick={() => {
                          setSplitPickerOpen(false);
                          openThreadSideBySide({
                            projectId: thread.projectId,
                            threadId: thread.id,
                          });
                        }}
                        className="bb-bento-row w-full cursor-pointer justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              getThreadStatusDotClass(thread),
                            )}
                          />
                          <div className="min-w-0 text-left">
                            <div className="truncate text-[12.5px] font-medium text-foreground">
                              {getThreadDisplayTitle(thread)}
                            </div>
                            {effectiveSplitFilter === "all" ? (
                              <div className="truncate text-[11px] text-muted-foreground">
                                {projectName}
                              </div>
                            ) : null}
                          </div>
                        </div>
                        <span className="shrink-0 rounded bg-secondary/70 px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                          {isAlreadyOpen ? "Открыт" : "Рядом"}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </PopoverContent>
      </Popover>

      <BentoThreadHandoffButton projectId={projectId} threadId={threadId} />
    </div>
  );
}
