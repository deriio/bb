import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useAtom } from "jotai";
import { atomWithStorage } from "jotai/utils";
import {
  findLocalPathProjectSourceForHost,
  PERSONAL_PROJECT_ID,
  type ThreadListEntry,
} from "@bb/domain";
import {
  PERSONAL_WORKSPACE_ENVIRONMENT_PROVIDER_ID,
  PROJECT_CHECKOUT_ENVIRONMENT_PROVIDER_ID,
} from "@bb/client-core";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bb/shared-ui/popover";
import { cn } from "@bb/shared-ui/lib/utils";
import { desktopAttentionThreads } from "@/components/layout/faviconAttentionDot";
import {
  encodeProviderValue,
  parseEnvironmentValue,
} from "@/components/pickers/environment-picker-value";
import {
  useCreateThread,
  useSendThreadMessage,
} from "@/hooks/mutations/thread-runtime-mutations";
import { useSystemEnvironmentProviders } from "@/hooks/queries/environment-provider-queries";
import { selectHosts, selectPrimaryHost, useHosts } from "@/hooks/queries/host-queries";
import { useProjectDefaultExecutionOptions } from "@/hooks/queries/project-default-execution-options-query";
import { stripProjectThreads } from "@/hooks/queries/project-queries";
import { useSidebarNavigation } from "@/hooks/queries/sidebar-navigation-query";
import { useSystemConfig } from "@/hooks/queries/system-queries";
import { useThreadTimeline } from "@/hooks/queries/thread-panel-queries";
import { useThread } from "@/hooks/queries/thread-queries";
import { useThreadCreationOptions } from "@/hooks/useThreadCreationOptions";
import { bentoOrchestratorThreadsAtom } from "@/lib/bento/stage-atoms";
import {
  BentoRolePicker,
  DEFAULT_PROJECT_ROLES,
  formatRoleAgentPrefix,
  type BentoProjectRole,
} from "./BentoRolePicker";
import { callPluginRpc } from "@/lib/plugin-sdk-hooks";
import { getMutationErrorMessage } from "@/lib/mutation-errors";
import { isProjectlessProjectId } from "@/lib/route-paths";
import { sdk } from "@/lib/sdk";
import { getThreadDisplayTitle } from "@/lib/thread-title";
import {
  buildReuseThreadOptions,
  resolveRootComposeEffectiveEnvironmentValue,
} from "@/views/root-compose-environment-selection";
import { resolveRootComposeThreadEnvironment } from "@/views/root-compose-thread-environment";

const SUMMARY_ROTATION_INTERVAL_MS = 4_500;

export interface BentoOrchestratorModelPreference {
  providerId?: string;
  model?: string;
}

export const bentoOrchestratorModelsAtom = atomWithStorage<
  Record<string, BentoOrchestratorModelPreference>
>("bb.bento.orchestratorModels.v1", {}, undefined, { getOnInit: true });

async function syncBoundThreadModel(
  threadId: string,
  model: string,
): Promise<void> {
  try {
    await sdk.threads.update({ threadId, model });
  } catch {
    return;
  }
}

export interface BentoOrchestratorWidgetProps {
  scope: "office" | "project";
  projectId?: string;
  rows?: number;
}

interface OrchestratorMessagePreview {
  id: string;
  role: "user" | "assistant";
  text: string;
}

interface SummaryHighlight {
  id: string;
  label: string;
  tone: "default" | "accent" | "success";
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

function cleanMessagePreviewText(raw: string): string {
  const withoutRolePrefix = raw
    .replace(/^\[Роль:[^\]]+\]\s*/u, "")
    .replace(/\s+/g, " ")
    .trim();
  return withoutRolePrefix;
}

function buildOrchestratorContextPrefix(args: {
  scope: "office" | "project";
  projectId?: string;
  projectName?: string;
  projectCount: number;
  sessionCount: number;
}): string {
  const targetProjectId = args.projectId ?? PERSONAL_PROJECT_ID;
  const cliCheatSheet = [
    "Быстрая шпаргалка CLI (действуй сразу, не читай длинные SKILL.md и справки без необходимости):",
    `- Создать дочернюю сессию: bb thread spawn --parent-self --project ${targetProjectId} [--provider <id>] [--model <id>] --prompt "..."`,
    "- Список провайдеров/моделей (только если пользователь назвал конкретную модель): bb provider models",
    "- Список тредов / написать в тред: bb thread list | bb thread tell <id> \"...\"",
    "После запуска сессии верни короткий ответ со ссылкой @thread:<id>.",
  ].join("\n");

  if (args.scope === "office") {
    return `[Роль: Глава офиса — верхнеуровневый AI-оркестратор BB поверх всех проектов (${args.projectCount} проектов, ${args.sessionCount} сессий).]\n${cliCheatSheet}`;
  }
  const label = args.projectName ?? targetProjectId;
  return `[Роль: Оркестратор проекта «${label}» (${targetProjectId}, ${args.sessionCount} сессий).]\n${cliCheatSheet}`;
}

export function BentoOrchestratorWidget({
  scope,
  projectId,
}: BentoOrchestratorWidgetProps) {
  const [orchestratorThreads, setOrchestratorThreads] = useAtom(
    bentoOrchestratorThreadsAtom,
  );
  const [orchestratorModels, setOrchestratorModels] = useAtom(
    bentoOrchestratorModelsAtom,
  );
  const [selectedRole, setSelectedRole] = useState<BentoProjectRole>(
    () =>
      DEFAULT_PROJECT_ROLES.find((role) => role.id === "partner") ??
      DEFAULT_PROJECT_ROLES[0]!,
  );
  const [prompt, setPrompt] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [summaryIndex, setSummaryIndex] = useState(0);
  const [isStripPaused, setIsStripPaused] = useState(false);
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  const effectiveProjectId =
    scope === "project" && projectId ? projectId : PERSONAL_PROJECT_ID;
  const isProjectless = isProjectlessProjectId(effectiveProjectId);
  const modelScopeKey =
    scope === "office" ? "office" : `project:${effectiveProjectId}`;
  const savedModelPref = orchestratorModels[modelScopeKey];

  const boundThreadId =
    scope === "office"
      ? orchestratorThreads.office
      : projectId
        ? (orchestratorThreads.projects[projectId] ?? null)
        : null;

  const { data: sidebarData } = useSidebarNavigation();
  const threadQuery = useThread(boundThreadId ?? "", {
    enabled: Boolean(boundThreadId),
  });
  const timelineQuery = useThreadTimeline(boundThreadId ?? "", {
    enabled: Boolean(boundThreadId),
  });

  const isBoundThreadValid =
    Boolean(boundThreadId) &&
    !threadQuery.isError &&
    threadQuery.data?.deletedAt == null;
  const activeThreadId = isBoundThreadValid ? boundThreadId : null;

  const currentProject = useMemo(() => {
    if (!sidebarData) return undefined;
    if (isProjectless) {
      return stripProjectThreads(sidebarData.personalProject);
    }
    const found = sidebarData.projects.find(
      (candidate) => candidate.id === effectiveProjectId,
    );
    return found ? stripProjectThreads(found) : undefined;
  }, [effectiveProjectId, isProjectless, sidebarData]);

  const { scopeThreads, projectCount } = useMemo(() => {
    if (!sidebarData) {
      return {
        scopeThreads: [] as ThreadListEntry[],
        projectCount: 0,
      };
    }
    if (scope === "office") {
      const all = [
        ...sidebarData.projects.flatMap((project) => project.threads),
        ...sidebarData.personalProject.threads,
      ].filter((thread) => thread.archivedAt == null && thread.deletedAt == null);
      return {
        scopeThreads: all,
        projectCount: sidebarData.projects.length,
      };
    }
    const matched = isProjectless
      ? sidebarData.personalProject
      : sidebarData.projects.find((candidate) => candidate.id === effectiveProjectId);
    const projectThreads = (matched?.threads ?? []).filter(
      (thread) => thread.archivedAt == null && thread.deletedAt == null,
    );
    return {
      scopeThreads: projectThreads,
      projectCount: sidebarData.projects.length,
    };
  }, [effectiveProjectId, isProjectless, scope, sidebarData]);

  const attention = useMemo(
    () => desktopAttentionThreads(scopeThreads),
    [scopeThreads],
  );
  const activeRuntimeCount = useMemo(
    () =>
      scopeThreads.filter(
        (thread) => thread.status === "active" || thread.status === "starting",
      ).length,
    [scopeThreads],
  );

  const conversationMessages = useMemo<OrchestratorMessagePreview[]>(() => {
    const timelineRows = timelineQuery.data?.rows;
    if (!timelineRows || timelineRows.length === 0) return [];
    const collected: OrchestratorMessagePreview[] = [];
    for (const row of timelineRows) {
      if (row.kind !== "conversation") continue;
      const cleaned = cleanMessagePreviewText(row.text);
      if (!cleaned) continue;
      collected.push({
        id: row.id,
        role: row.role,
        text: cleaned,
      });
    }
    return collected;
  }, [timelineQuery.data?.rows]);

  const latestAssistantMessage = useMemo(() => {
    for (let index = conversationMessages.length - 1; index >= 0; index -= 1) {
      if (conversationMessages[index]!.role === "assistant") {
        return conversationMessages[index]!;
      }
    }
    return null;
  }, [conversationMessages]);

  const summaryHighlights = useMemo<SummaryHighlight[]>(() => {
    const items: SummaryHighlight[] = [];
    const pendingCount = attention.pendingThreadIds.length;
    const unreadCount = attention.unreadThreadIds.length;

    if (pendingCount > 0) {
      items.push({
        id: "pending",
        label: `Ждут ответа: ${pendingCount}${unreadCount > 0 ? ` · Непрочит.: ${unreadCount}` : ""}`,
        tone: "accent",
      });
    } else if (unreadCount > 0) {
      items.push({
        id: "unread",
        label: `Новые результаты: ${unreadCount} готово к просмотру`,
        tone: "success",
      });
    } else {
      items.push({
        id: "calm",
        label:
          scope === "office"
            ? "Офис спокоен · нет ожидающих подтверждения"
            : "Проект спокоен · нет ожидающих сессий",
        tone: "default",
      });
    }

    items.push({
      id: "activity",
      label:
        scope === "office"
          ? `Проектов: ${projectCount} · В работе: ${activeRuntimeCount} из ${scopeThreads.length}`
          : `Сессий проекта: ${scopeThreads.length} · Активных: ${activeRuntimeCount}`,
      tone: activeRuntimeCount > 0 ? "success" : "default",
    });

    if (latestAssistantMessage) {
      items.push({
        id: "reply",
        label: `Ответ: ${latestAssistantMessage.text}`,
        tone: "default",
      });
    } else if (activeThreadId && threadQuery.data) {
      items.push({
        id: "thread",
        label: `Оркестратор: ${getThreadDisplayTitle(threadQuery.data)}`,
        tone: "default",
      });
    }

    return items;
  }, [
    activeRuntimeCount,
    activeThreadId,
    attention.pendingThreadIds.length,
    attention.unreadThreadIds.length,
    latestAssistantMessage,
    projectCount,
    scope,
    scopeThreads.length,
    threadQuery.data,
  ]);

  const safeSummaryIndex =
    summaryHighlights.length > 0 ? summaryIndex % summaryHighlights.length : 0;

  useEffect(() => {
    if (
      summaryHighlights.length <= 1 ||
      isStripPaused ||
      prefersReducedMotion
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setSummaryIndex((current) => (current + 1) % summaryHighlights.length);
    }, SUMMARY_ROTATION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isStripPaused, prefersReducedMotion, summaryHighlights.length]);

  const hostsQuery = useHosts();
  const availableHosts = useMemo(
    () => selectHosts(hostsQuery.data, "persistent"),
    [hostsQuery.data],
  );
  const systemConfigQuery = useSystemConfig();
  const primaryHostId =
    selectPrimaryHost(
      availableHosts,
      systemConfigQuery.data?.primaryHostId ?? null,
    )?.id ?? null;
  const knownHostIds = useMemo(
    () => new Set(availableHosts.map((host) => host.id)),
    [availableHosts],
  );
  const { providers: registeredEnvironmentProviders } =
    useSystemEnvironmentProviders();
  const environmentProviders = useMemo(
    () =>
      registeredEnvironmentProviders?.filter((provider) =>
        isProjectless
          ? !provider.requires.projectCheckout && !provider.requires.gitRemote
          : !provider.requires.projectless,
      ),
    [isProjectless, registeredEnvironmentProviders],
  );
  const projectSources = useMemo(
    () => currentProject?.sources ?? [],
    [currentProject?.sources],
  );
  const reuseThreadOptions = useMemo(
    () => buildReuseThreadOptions(scopeThreads),
    [scopeThreads],
  );
  const projectDefaultsQuery = useProjectDefaultExecutionOptions(
    { projectId: effectiveProjectId },
    {
      enabled:
        currentProject !== undefined &&
        currentProject.defaultExecutionOptions === null,
    },
  );
  const projectDefaults =
    currentProject?.defaultExecutionOptions ?? projectDefaultsQuery.data ?? null;

  const resolveProviderRouting = useCallback(
    (environmentSelectionValue: string) => {
      const effectiveValue = resolveRootComposeEffectiveEnvironmentValue({
        environmentSelectionValue,
        environmentProviders,
        isProjectless,
        knownHostIds,
        primaryHostId,
        projectSources,
        reuseThreadOptions,
        reuseThreadOptionsLoading: false,
        selectedReuseEnvironment: null,
      });
      const parsed = parseEnvironmentValue(effectiveValue);
      if (parsed?.type === "reuse" && parsed.environmentId !== null) {
        return { environmentId: parsed.environmentId };
      }
      return primaryHostId !== null ? { hostId: primaryHostId } : {};
    },
    [
      environmentProviders,
      isProjectless,
      knownHostIds,
      primaryHostId,
      projectSources,
      reuseThreadOptions,
    ],
  );

  const creationOptions = useThreadCreationOptions({
    scope: "component-local",
    preferenceProjectId: effectiveProjectId,
    catalogProjectId: isProjectless ? undefined : effectiveProjectId,
    resetKey: `orchestrator:${scope}:${effectiveProjectId}`,
    resolveProviderRouting,
    initialProviderId: savedModelPref?.providerId ?? projectDefaults?.providerId,
    preferReadyProviderWhenUnset:
      savedModelPref?.providerId == null && projectDefaults == null,
    initialModel: savedModelPref?.model ?? projectDefaults?.model,
    initialServiceTier: projectDefaults?.serviceTier,
    initialReasoningLevel: projectDefaults?.reasoningLevel,
    initialPermissionMode: projectDefaults?.permissionMode,
  });

  const allModelOptions = useMemo(
    () => [
      ...(creationOptions.modelOptions ?? []),
      ...(creationOptions.moreModelOptions ?? []),
    ],
    [creationOptions.modelOptions, creationOptions.moreModelOptions],
  );
  const activeModelDisplayLabel =
    creationOptions.activeModel?.label ||
    allModelOptions.find((option) => option.value === creationOptions.selectedModel)
      ?.label ||
    creationOptions.selectedModel ||
    "Модель";

  const handleSelectProvider = useCallback(
    (nextProviderId: string) => {
      creationOptions.setSelectedProviderId(nextProviderId);
      setOrchestratorModels((current) => ({
        ...current,
        [modelScopeKey]: {
          providerId: nextProviderId,
          model: undefined,
        },
      }));
    },
    [creationOptions, modelScopeKey, setOrchestratorModels],
  );

  const handleSelectModel = useCallback(
    (nextModel: string) => {
      creationOptions.setSelectedModel(nextModel);
      setOrchestratorModels((current) => ({
        ...current,
        [modelScopeKey]: {
          providerId: creationOptions.selectedProviderId || undefined,
          model: nextModel,
        },
      }));
      if (activeThreadId) {
        void syncBoundThreadModel(activeThreadId, nextModel);
      }
      setModelPickerOpen(false);
    },
    [activeThreadId, creationOptions, modelScopeKey, setOrchestratorModels],
  );

  const handleResetBoundThread = useCallback(() => {
    setOrchestratorThreads((current) => {
      if (scope === "office") {
        return { ...current, office: null };
      }
      const nextProjects = { ...current.projects };
      delete nextProjects[projectId ?? effectiveProjectId];
      return { ...current, projects: nextProjects };
    });
    setModelPickerOpen(false);
  }, [effectiveProjectId, projectId, scope, setOrchestratorThreads]);

  const resolvedEnvironment = useMemo(() => {
    const effectiveValue = resolveRootComposeEffectiveEnvironmentValue({
      environmentSelectionValue: creationOptions.environmentSelectionValue,
      environmentProviders,
      isProjectless,
      knownHostIds,
      primaryHostId,
      projectSources,
      reuseThreadOptions,
      reuseThreadOptionsLoading: false,
      selectedReuseEnvironment: null,
    });
    const direct = resolveRootComposeThreadEnvironment({
      environmentValue: effectiveValue,
      projectId: effectiveProjectId,
      environmentProviders,
      providerHostId: primaryHostId,
      providerInputs: {},
    });
    if (direct !== null) return direct;

    if (
      !isProjectless &&
      primaryHostId !== null &&
      findLocalPathProjectSourceForHost(projectSources, primaryHostId) !==
        undefined &&
      environmentProviders?.some(
        (candidate) =>
          candidate.id === PROJECT_CHECKOUT_ENVIRONMENT_PROVIDER_ID,
      )
    ) {
      return {
        type: "provider" as const,
        environmentProviderId: PROJECT_CHECKOUT_ENVIRONMENT_PROVIDER_ID,
        machine: { type: "existing" as const, hostId: primaryHostId },
        inputs: {},
      };
    }

    if (reuseThreadOptions.length > 0) {
      return {
        type: "reuse" as const,
        environmentId: reuseThreadOptions[0]!.environmentId,
      };
    }

    if (
      isProjectless &&
      primaryHostId !== null &&
      environmentProviders?.some(
        (candidate) =>
          candidate.id === PERSONAL_WORKSPACE_ENVIRONMENT_PROVIDER_ID,
      )
    ) {
      return resolveRootComposeThreadEnvironment({
        environmentValue: encodeProviderValue(
          PERSONAL_WORKSPACE_ENVIRONMENT_PROVIDER_ID,
        ),
        projectId: effectiveProjectId,
        environmentProviders,
        providerHostId: primaryHostId,
        providerInputs: {},
      });
    }

    return null;
  }, [
    creationOptions.environmentSelectionValue,
    effectiveProjectId,
    environmentProviders,
    isProjectless,
    knownHostIds,
    primaryHostId,
    projectSources,
    reuseThreadOptions,
  ]);

  const createThread = useCreateThread();
  const sendMessage = useSendThreadMessage();
  const isSending = createThread.isPending || sendMessage.isPending;

  const isThreadRunning =
    threadQuery.data?.status === "active" ||
    threadQuery.data?.status === "starting";

  const handleSubmit = useCallback(async () => {
    const trimmed = prompt.trim();
    if (!trimmed || isSending) return;
    setSubmitError(null);

    if (activeThreadId) {
      try {
        await sendMessage.mutateAsync({
          id: activeThreadId,
          input: [{ type: "text", text: trimmed, mentions: [] }],
          mode: "auto",
        });
        setPrompt("");
      } catch (error) {
        setSubmitError(
          getMutationErrorMessage({
            error,
            fallbackMessage: "Не удалось отправить сообщение оркестратору",
          }),
        );
      }
      return;
    }

    if (resolvedEnvironment === null) {
      setSubmitError(
        "Нет готовой среды запуска — откройте полный экран ↗ для выбора хоста",
      );
      return;
    }

    const projectName = currentProject?.name;
    const basePrefix = buildOrchestratorContextPrefix({
      scope,
      projectId: effectiveProjectId,
      projectName,
      projectCount,
      sessionCount: scopeThreads.length,
    });
    const rolePrefix = formatRoleAgentPrefix(selectedRole);
    const contextPrefix = rolePrefix
      ? `${basePrefix}\n\n${rolePrefix}`
      : basePrefix;
    const resolvedModel =
      creationOptions.activeModel?.model || creationOptions.selectedModel;
    const createPayload = {
      projectId: effectiveProjectId,
      title:
        scope === "office"
          ? "Глава офиса"
          : `Оркестратор · ${projectName ?? effectiveProjectId}`,
      ...(creationOptions.selectedProviderId
        ? { providerId: creationOptions.selectedProviderId }
        : {}),
      ...(resolvedModel ? { model: resolvedModel } : {}),
      reasoningLevel: creationOptions.reasoningLevel,
      permissionMode: creationOptions.permissionMode,
      ...(creationOptions.supportsServiceTier && creationOptions.serviceTier
        ? { serviceTier: creationOptions.serviceTier }
        : {}),
      executionInputSources: creationOptions.executionInputSources,
      environment: resolvedEnvironment,
      input: [
        {
          type: "text" as const,
          text: contextPrefix,
          mentions: [],
          visibility: "agent-only" as const,
        },
        {
          type: "text" as const,
          text: trimmed,
          mentions: [],
        },
      ],
    };
    const scopeKey = projectId ?? effectiveProjectId;

    try {
      const created = await createThread.mutateAsync(createPayload);
      void callPluginRpc(fetch, "custom-instructions", "setThreadRole", {
        threadId: created.id,
        roleId: selectedRole.id,
      }).catch(() => {});
      setOrchestratorThreads((current) => {
        if (scope === "office") {
          return { ...current, office: created.id };
        }
        return {
          ...current,
          projects: {
            ...current.projects,
            [scopeKey]: created.id,
          },
        };
      });
      setPrompt("");
    } catch (error) {
      setSubmitError(
        getMutationErrorMessage({
          error,
          fallbackMessage: "Не удалось отправить сообщение оркестратору",
        }),
      );
    }
  }, [
    activeThreadId,
    createThread,
    creationOptions.activeModel,
    creationOptions.executionInputSources,
    creationOptions.permissionMode,
    creationOptions.reasoningLevel,
    creationOptions.selectedModel,
    creationOptions.selectedProviderId,
    creationOptions.serviceTier,
    creationOptions.supportsServiceTier,
    currentProject,
    effectiveProjectId,
    isSending,
    projectCount,
    projectId,
    prompt,
    resolvedEnvironment,
    scope,
    scopeThreads.length,
    selectedRole,
    sendMessage,
    setOrchestratorThreads,
  ]);

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (isNonImeKey(event, "Enter") && !event.shiftKey) {
        event.preventDefault();
        void handleSubmit();
      }
    },
    [handleSubmit],
  );

  const visibleMessages = useMemo(
    () => conversationMessages.slice(-16),
    [conversationMessages],
  );

  useEffect(() => {
    const container = chatScrollRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [visibleMessages.length, isThreadRunning]);

  const currentHighlight = summaryHighlights[safeSummaryIndex];
  const emptyHint =
    scope === "office"
      ? "Глава офиса · управляет всеми проектами и сессиями"
      : "Оркестратор проекта · видит сессии и запускает задачи";

  return (
    <div
      data-testid={`bento-orchestrator-widget-${scope}`}
      className="flex min-h-0 flex-1 flex-col justify-between gap-2"
    >
      <div
        data-testid="bento-orchestrator-summary-strip"
        onMouseEnter={() => setIsStripPaused(true)}
        onMouseLeave={() => setIsStripPaused(false)}
        onFocus={() => setIsStripPaused(true)}
        onBlur={() => setIsStripPaused(false)}
        className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-border/65 bg-background/45 px-2.5 py-1.5"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              currentHighlight?.tone === "accent"
                ? "bg-primary"
                : currentHighlight?.tone === "success"
                  ? "bg-success"
                  : "bg-muted-foreground/50",
            )}
          />
          <span
            data-testid="bento-orchestrator-summary-text"
            className="truncate text-[11.5px] font-medium text-foreground/90"
          >
            {currentHighlight?.label}
          </span>
        </div>

        {summaryHighlights.length > 1 ? (
          <div
            className="flex shrink-0 items-center gap-1"
            role="tablist"
            aria-label="Сводки оркестратора"
          >
            {summaryHighlights.map((item, index) => {
              const isActive = index === safeSummaryIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={`Сводка ${index + 1}`}
                  data-testid={`bento-orchestrator-dot-${index}`}
                  onClick={() => setSummaryIndex(index)}
                  className={cn(
                    "h-1.5 cursor-pointer rounded-full transition-all",
                    isActive
                      ? "w-3.5 bg-primary"
                      : "w-1.5 bg-muted-foreground/35 hover:bg-muted-foreground/65",
                  )}
                />
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {visibleMessages.length > 0 ? (
          <div
            ref={chatScrollRef}
            data-testid="bento-orchestrator-preview"
            className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto rounded-lg border border-border/55 bg-background/30 px-2.5 py-2 select-text"
          >
            {visibleMessages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex min-w-0 flex-col gap-0.5 rounded-md px-2 py-1 text-[12px] leading-relaxed",
                  message.role === "user"
                    ? "ml-6 bg-secondary/75 text-foreground"
                    : "mr-2 bg-surface-raised/60 text-foreground/95",
                )}
              >
                <span
                  className={cn(
                    "text-[10px] font-semibold uppercase tracking-wide",
                    message.role === "assistant"
                      ? "text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  {message.role === "assistant" ? "Оркестратор" : "Вы"}
                </span>
                <span className="whitespace-pre-wrap break-words">
                  {message.text}
                </span>
              </div>
            ))}
            {isThreadRunning ? (
              <div className="flex items-center gap-1.5 px-1 text-[11px] text-primary">
                <Icon
                  name="Spinner"
                  className="size-3 animate-spin"
                  aria-hidden="true"
                />
                <span>Оркестратор работает...</span>
              </div>
            ) : null}
          </div>
        ) : activeThreadId && timelineQuery.isLoading ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-border/65 px-2.5 py-2 text-xs text-muted-foreground">
            <Icon
              name="Spinner"
              className="size-3.5 animate-spin"
              aria-hidden="true"
            />
            <span>Загрузка диалога оркестратора...</span>
          </div>
        ) : (
          <div
            data-testid="bento-orchestrator-empty-hint"
            className="flex items-center gap-2 rounded-lg border border-dashed border-border/65 px-2.5 py-2 text-xs text-muted-foreground"
          >
            <Icon name="Bot" className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{emptyHint}</span>
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-1">
        {submitError ? (
          <p
            role="alert"
            data-testid="bento-orchestrator-error"
            className="truncate text-[11px] text-destructive-text"
          >
            {submitError}
          </p>
        ) : null}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void handleSubmit();
          }}
          className="flex items-end gap-1.5 rounded-lg border border-border/80 bg-background/60 p-1 focus-within:border-primary/50"
        >
          <textarea
            ref={inputRef}
            rows={1}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            data-testid="bento-orchestrator-input"
            aria-label={
              scope === "office"
                ? "Сообщение главе офиса"
                : "Сообщение оркестратору проекта"
            }
            placeholder={
              activeThreadId
                ? "Ответить оркестратору..."
                : scope === "office"
                  ? "Поручить задачу главе офиса..."
                  : "Поручить задачу оркестратору..."
            }
            className="max-h-20 min-h-[28px] flex-1 resize-none bg-transparent px-2 py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-60"
          />
          <BentoRolePicker
            compact
            selectedRoleId={selectedRole.id}
            onSelectRole={(role) => {
              setSelectedRole(role);
              if (role.modelId) {
                handleSelectModel(role.modelId);
              }
              if (activeThreadId) {
                void callPluginRpc(
                  fetch,
                  "custom-instructions",
                  "setThreadRole",
                  { threadId: activeThreadId, roleId: role.id },
                ).catch(() => {});
              }
            }}
            testId="bento-orchestrator-role-trigger"
          />
          <Popover open={modelPickerOpen} onOpenChange={setModelPickerOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                data-testid="bento-orchestrator-model-trigger"
                title={`Модель оркестратора: ${activeModelDisplayLabel}`}
                className="bb-bento-pressable inline-flex h-7 max-w-[140px] shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/70 bg-surface-raised/80 px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-state-hover hover:text-foreground"
              >
                <span className="truncate">{activeModelDisplayLabel}</span>
                <Icon
                  name="ChevronDown"
                  className="size-3 shrink-0 opacity-70"
                  aria-hidden="true"
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              sideOffset={6}
              mobileTitle="Модель оркестратора"
              className="bb-bento-popover w-72 p-2.5"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="bb-bento-kicker">Модель оркестратора</span>
                  {activeThreadId ? (
                    <button
                      type="button"
                      data-testid="bento-orchestrator-reset-thread"
                      onClick={handleResetBoundThread}
                      className="bb-bento-pressable inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[10.5px] font-medium text-muted-foreground hover:bg-state-hover hover:text-foreground"
                    >
                      <Icon name="Plus" className="size-3" aria-hidden="true" />
                      <span>Новый чат</span>
                    </button>
                  ) : null}
                </div>

                {(creationOptions.providerOptions?.length ?? 0) > 1 ? (
                  <div className="flex flex-wrap gap-1">
                    {creationOptions.providerOptions.map((providerOption) => {
                      const isCurrent =
                        providerOption.value ===
                        creationOptions.selectedProviderId;
                      return (
                        <button
                          key={providerOption.value}
                          type="button"
                          onClick={() =>
                            handleSelectProvider(providerOption.value)
                          }
                          className={cn(
                            "bb-bento-pressable h-6 cursor-pointer rounded-md border px-2 text-[11px] font-medium transition-colors",
                            isCurrent
                              ? "border-primary/45 bg-primary/15 text-primary"
                              : "border-border/70 bg-background/50 text-muted-foreground hover:bg-state-hover hover:text-foreground",
                          )}
                        >
                          {providerOption.label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {creationOptions.isLoadingModels ? (
                  <div className="flex items-center gap-1.5 px-2 py-3 text-xs text-muted-foreground">
                    <Icon
                      name="Spinner"
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Загрузка моделей...</span>
                  </div>
                ) : allModelOptions.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-muted-foreground">
                    Нет доступных моделей для выбранного провайдера
                  </p>
                ) : (
                  <ul className="bb-bento-row-list max-h-56 px-0.5">
                    {allModelOptions.map((option) => {
                      const isSelected =
                        option.value === creationOptions.selectedModel;
                      return (
                        <li key={option.value}>
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => handleSelectModel(option.value)}
                            className={cn(
                              "bb-bento-row w-full cursor-pointer justify-between",
                              isSelected && "bg-primary/12 text-primary",
                            )}
                          >
                            <span className="truncate text-xs font-medium">
                              {option.label}
                            </span>
                            {isSelected ? (
                              <Icon
                                name="Check"
                                className="size-3.5 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </PopoverContent>
          </Popover>
          <button
            type="submit"
            disabled={isSending || prompt.trim().length === 0}
            data-testid="bento-orchestrator-send"
            aria-label="Отправить оркестратору"
            className="bb-bento-pressable inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md bg-primary text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon
              name={isSending ? "Spinner" : "Sent"}
              className={cn("size-3.5", isSending && "animate-spin")}
              aria-hidden="true"
            />
          </button>
        </form>
      </div>
    </div>
  );
}
