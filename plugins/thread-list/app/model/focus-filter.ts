export const FOCUS_MAX_PROJECTS = 3;
export const FOCUS_MAX_THREADS_PER_PROJECT = 3;
export const FOCUS_RECENCY_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface FocusThreadShape {
  id: string;
  status?: string;
  isPinned?: boolean;
  updatedAt?: number;
  latestAttentionAt?: number;
  createdAt?: number;
}

export interface FocusProjectShape {
  id: string;
  threads: readonly FocusThreadShape[];
}

export function getThreadRecencyMs(thread: {
  updatedAt?: number;
  latestAttentionAt?: number;
  createdAt?: number;
}): number {
  return Math.max(
    thread.updatedAt ?? 0,
    thread.latestAttentionAt ?? 0,
    thread.createdAt ?? 0,
  );
}

export function selectFocusedProjects<T extends FocusProjectShape>(
  projects: readonly T[],
  options: {
    activeThreadId: string | null;
    now?: number;
    maxProjects?: number;
  },
): { focusedProjects: T[]; overflowProjects: T[] } {
  const now = options.now ?? Date.now();
  const maxProjects = Math.max(0, options.maxProjects ?? FOCUS_MAX_PROJECTS);
  const recentCutoff = now - FOCUS_RECENCY_WINDOW_MS;
  const activeThreadId = options.activeThreadId;

  const ranked = projects
    .map((project, index) => {
      const containsActive =
        activeThreadId !== null &&
        project.threads.some((thread) => thread.id === activeThreadId);
      const hasActiveOrPinned = project.threads.some(
        (thread) => thread.status === "active" || Boolean(thread.isPinned),
      );
      let maxRecencyMs = 0;
      for (const thread of project.threads) {
        const recencyMs = getThreadRecencyMs(thread);
        if (recencyMs > maxRecencyMs) {
          maxRecencyMs = recencyMs;
        }
      }
      const hasRecentActivity =
        project.threads.length > 0 && maxRecencyMs >= recentCutoff;
      return {
        project,
        index,
        containsActive,
        hasActiveOrPinned,
        hasRecentActivity,
        maxRecencyMs,
      };
    })
    .sort((left, right) => {
      if (left.containsActive !== right.containsActive) {
        return left.containsActive ? -1 : 1;
      }
      if (left.hasActiveOrPinned !== right.hasActiveOrPinned) {
        return left.hasActiveOrPinned ? -1 : 1;
      }
      if (left.hasRecentActivity !== right.hasRecentActivity) {
        return left.hasRecentActivity ? -1 : 1;
      }
      if (left.maxRecencyMs !== right.maxRecencyMs) {
        return right.maxRecencyMs - left.maxRecencyMs;
      }
      return left.index - right.index;
    })
    .map((entry) => entry.project);

  return {
    focusedProjects: ranked.slice(0, maxProjects),
    overflowProjects: ranked.slice(maxProjects),
  };
}

export function selectFocusedItems<T extends { id: string }>(
  items: readonly T[],
  options: {
    activeId?: string | null;
    maxItems?: number;
  } = {},
): { visible: T[]; hiddenCount: number } {
  const maxItems = Math.max(
    0,
    options.maxItems ?? FOCUS_MAX_THREADS_PER_PROJECT,
  );
  if (items.length <= maxItems) {
    return {
      visible: [...items],
      hiddenCount: 0,
    };
  }

  const visible = items.slice(0, maxItems);
  const activeId = options.activeId ?? null;
  if (activeId !== null) {
    const activeIndex = items.findIndex((item) => item.id === activeId);
    if (activeIndex >= maxItems) {
      const activeItem = items[activeIndex];
      if (activeItem !== undefined) {
        visible.push(activeItem);
      }
    }
  }

  return {
    visible,
    hiddenCount: items.length - visible.length,
  };
}
