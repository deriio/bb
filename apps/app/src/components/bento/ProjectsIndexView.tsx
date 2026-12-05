import { useMemo, useState } from "react";
import "./bento.css";
import { useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import type { ThreadListEntry } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";
import { cn } from "@bb/shared-ui/lib/utils";
import { getSettingsTargetPath } from "@/components/settings/settings-sections";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { useQuickCreateProjectController } from "@/hooks/useQuickCreateProject";
import { bentoFavoriteProjectIdsAtom } from "@/lib/bento/atoms";
import { getLegacyProjectComposeRoutePath } from "@/lib/route-paths";

interface ProjectEntryItem {
  id: string;
  name: string;
  threads: readonly ThreadListEntry[];
  isPersonal: boolean;
}

export function ProjectsIndexView() {
  const navigate = useNavigate();
  const { data, isLoading } = useSidebarNavigation();
  const quickCreateProject = useQuickCreateProjectController();
  const [favoriteIds, setFavoriteIds] = useAtom(bentoFavoriteProjectIdsAtom);
  const [searchQuery, setSearchQuery] = useState("");

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const entries = useMemo<ProjectEntryItem[]>(() => {
    if (!data) return [];
    const list: ProjectEntryItem[] = data.projects.map((project) => ({
      id: project.id,
      name: project.name,
      threads: project.threads,
      isPersonal: false,
    }));
    if (data.personalProject.threads.length > 0) {
      list.push({
        id: data.personalProject.id,
        name: data.personalProject.name,
        threads: data.personalProject.threads,
        isPersonal: true,
      });
    }
    return list;
  }, [data]);

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const matched = query
      ? entries.filter((project) => project.name.toLowerCase().includes(query))
      : entries;

    return [...matched].sort((left, right) => {
      const leftFav = favoriteSet.has(left.id) ? 0 : 1;
      const rightFav = favoriteSet.has(right.id) ? 0 : 1;
      if (leftFav !== rightFav) return leftFav - rightFav;
      return 0;
    });
  }, [entries, favoriteSet, searchQuery]);

  const toggleFavorite = (projectId: string) => {
    setFavoriteIds((current) =>
      current.includes(projectId)
        ? current.filter((id) => id !== projectId)
        : [...current, projectId],
    );
  };

  const handleAddProject = () => {
    if (quickCreateProject.isAvailable) {
      quickCreateProject.openCreateDialogThen((projectId) => {
        void navigate(getLegacyProjectComposeRoutePath(projectId));
      });
      return;
    }
    void navigate(getSettingsTargetPath({ section: "projects" }));
  };

  return (
    <div
      data-testid="bento-projects-index-view"
      className="bb-bento-shell min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-6 md:py-6"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h1 className="bb-bento-headline text-xl">Все проекты</h1>
            <span className="rounded-md bg-secondary/70 px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
              {entries.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Icon
                name="Search"
                className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                data-testid="bento-projects-search"
                placeholder="Поиск проекта..."
                aria-label="Поиск проекта"
                className="h-8 w-56 rounded-lg border border-border bg-surface-raised pr-7 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none sm:w-64"
              />
              {searchQuery.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Очистить поиск"
                  className="absolute right-1.5 inline-flex size-5 cursor-pointer items-center justify-center rounded text-muted-foreground hover:text-foreground"
                >
                  <Icon name="X" className="size-3" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <button
              type="button"
              data-testid="bento-add-project-btn"
              onClick={handleAddProject}
              className="bb-bento-pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <Icon name="Plus" className="size-3.5" aria-hidden="true" />
              <span>Добавить проект</span>
            </button>
          </div>
        </div>

        {isLoading && !data ? (
          <div className="flex min-h-48 items-center justify-center text-xs text-muted-foreground">
            Загрузка проектов...
          </div>
        ) : entries.length === 0 ? (
          <div className="bb-bento-tile flex min-h-56 flex-col items-center justify-center gap-3 p-6 text-center">
            <Icon
              name="FolderPlus"
              className="size-6 text-muted-foreground"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">
                Пока нет проектов
              </p>
              <p className="text-xs text-muted-foreground">
                Добавьте локальную папку или репозиторий, чтобы открыть кабинет проекта
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddProject}
              className="bb-bento-pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background/60 px-3 text-xs font-medium text-foreground hover:bg-state-hover"
            >
              <Icon name="Plus" className="size-3.5" aria-hidden="true" />
              <span>Добавить проект</span>
            </button>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="bb-bento-tile flex min-h-40 flex-col items-center justify-center gap-2 p-6 text-center">
            <p className="text-xs font-medium text-foreground">
              По запросу «{searchQuery}» ничего не найдено
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center rounded-md border border-border bg-background/60 px-2.5 text-xs font-medium text-foreground hover:bg-state-hover"
            >
              Сбросить фильтр
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredEntries.map((project) => {
              const isFavorite = favoriteSet.has(project.id);
              const activeThreads = project.threads.filter(
                (thread) => thread.archivedAt == null,
              );
              const hasPending = activeThreads.some(
                (thread) => thread.hasPendingInteraction,
              );
              const hasRuntime = activeThreads.some(
                (thread) =>
                  thread.status === "active" || thread.status === "starting",
              );

              return (
                <div
                  key={project.id}
                  data-testid={`bento-project-card-${project.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    void navigate(getLegacyProjectComposeRoutePath(project.id));
                  }}
                  onKeyDown={(event) => {
                    if (
                      isNonImeKey(event, "Enter") ||
                      isNonImeKey(event, " ")
                    ) {
                      event.preventDefault();
                      void navigate(
                        getLegacyProjectComposeRoutePath(project.id),
                      );
                    }
                  }}
                  className="bb-bento-tile bb-bento-pressable group cursor-pointer justify-between p-4 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        data-testid={`bento-project-dot-${project.id}`}
                        className={cn(
                          "size-2.5 shrink-0 rounded-full",
                          hasPending
                            ? "bg-primary"
                            : hasRuntime
                              ? "bg-success"
                              : "bg-muted-foreground/35",
                        )}
                      />
                      <span className="truncate text-[15px] font-semibold tracking-tight text-foreground">
                        {project.name}
                      </span>
                    </div>

                    <button
                      type="button"
                      data-testid={`bento-project-star-${project.id}`}
                      aria-pressed={isFavorite}
                      aria-label={
                        isFavorite
                          ? `Убрать ${project.name} из избранного`
                          : `Добавить ${project.name} в избранное`
                      }
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleFavorite(project.id);
                      }}
                      className={cn(
                        "bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors",
                        isFavorite
                          ? "bg-primary/15 text-primary"
                          : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
                      )}
                    >
                      <Icon
                        name="Star"
                        className="size-3.5"
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/50 pt-2.5 text-xs text-muted-foreground">
                    <span className="tabular-nums">
                      {activeThreads.length} тредов
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                      <span>Открыть</span>
                      <Icon
                        name="ArrowRight"
                        className="size-3"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
