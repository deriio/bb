import { useMemo, useState } from "react";
import "./bento.css";
import { useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import type { ThreadListEntry } from "@bb/domain";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { getSettingsTargetPath } from "@/components/settings/settings-sections";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { useQuickCreateProjectController } from "@/hooks/useQuickCreateProject";
import { bentoFavoriteProjectIdsAtom } from "@/lib/bento/atoms";
import { getLegacyProjectComposeRoutePath } from "@/lib/route-paths";
import { ProjectFolderCard } from "./ProjectFolderCard";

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
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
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
                <ProjectFolderCard
                  key={project.id}
                  projectId={project.id}
                  name={project.name}
                  threadCount={activeThreads.length}
                  hasPending={hasPending}
                  hasRuntime={hasRuntime}
                  isFavorite={isFavorite}
                  onOpen={() => {
                    void navigate(getLegacyProjectComposeRoutePath(project.id));
                  }}
                  onToggleFavorite={() => toggleFavorite(project.id)}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
