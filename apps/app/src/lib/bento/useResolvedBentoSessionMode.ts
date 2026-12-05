import { useAtomValue } from "jotai";
import { getThreadConversationCollapsedAtom } from "@/components/secondary-panel/threadSecondaryPanelAtoms";
import { bentoSessionStageAtom } from "@/lib/bento/stage-atoms";
import {
  resolveSessionMode,
  type BentoSessionMode,
} from "@/lib/bento/session-stage";
import { useFixedPanelTabsStateSnapshot } from "@/lib/fixed-panel-tabs";

export function useResolvedBentoSessionMode(
  projectId: string | null | undefined,
  threadId: string | null | undefined,
): BentoSessionMode {
  const sessionStage = useAtomValue(bentoSessionStageAtom);
  const fixedPanelTabsSnapshot = useFixedPanelTabsStateSnapshot(threadId);
  const storedConversationCollapsed = useAtomValue(
    getThreadConversationCollapsedAtom(threadId),
  );
  const fallbackMode: BentoSessionMode = fixedPanelTabsSnapshot.secondary.isOpen
    ? storedConversationCollapsed
      ? "artifact"
      : "split"
    : "chat";

  return resolveSessionMode(sessionStage, projectId, threadId, fallbackMode);
}
