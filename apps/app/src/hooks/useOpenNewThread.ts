import { useCallback } from "react";
import { useStore } from "jotai";
import { useNavigate } from "react-router-dom";
import { useIsCompactViewport } from "@bb/shared-ui/hooks/use-compact-viewport";
import { bentoWorkspaceEnabledAtom } from "@/lib/bento/enabled-atom";
import {
  openNewThread,
  type NewThreadOptions,
} from "@/lib/split-layout/openNewThread";
import { useRouteState } from "./useRouteState";

export function useOpenNewThread(): (options?: NewThreadOptions) => void {
  const navigate = useNavigate();
  const store = useStore();
  const isCompact = useIsCompactViewport();
  const { projectId: routeProjectId } = useRouteState();
  return useCallback(
    (options?: NewThreadOptions) =>
      openNewThread({
        navigate,
        store,
        isCompact,
        compose: store.get(bentoWorkspaceEnabledAtom),
        ...(options?.projectId === undefined && routeProjectId !== undefined
          ? { projectId: routeProjectId }
          : {}),
        ...options,
      }),
    [isCompact, navigate, routeProjectId, store],
  );
}
