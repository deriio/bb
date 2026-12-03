import { t } from "@bb/i18n";
import { assertNever } from "@bb/core-ui";
import { BbHttpError } from "@bb/sdk/browser";
import {
  lifecycleApiErrorSchema,
  type LifecycleApiError,
} from "@bb/server-contract";
import { HttpError } from "./api";

type LifecycleErrorSeverity = "info" | "warning" | "error";
export type LifecycleErrorOperation =
  | "archive_thread"
  | "create_thread"
  | "edit_message"
  | "load_diff"
  | "load_git_status"
  | "load_thread_storage"
  | "open_terminal"
  | "queue_message"
  | "reorder_queued_message"
  | "resolve_interaction"
  | "send_message"
  | "send_queued_message"
  | "set_queued_message_group_boundary"
  | "stop_thread"
  | "update_queued_message"
  | "update_merge_base";

export interface LifecycleErrorDescription {
  body: string;
  severity: LifecycleErrorSeverity;
  title: string;
}

interface DescribeLifecycleErrorOptions {
  error: unknown;
  operation?: LifecycleErrorOperation | undefined;
}

interface LifecycleDescriptionArgs {
  body: string;
  operation?: LifecycleErrorOperation | undefined;
  severity: LifecycleErrorSeverity;
  title: string;
}

interface LifecycleDescriptionWithoutSeverityArgs {
  body: string;
  operation?: LifecycleErrorOperation | undefined;
  title: string;
}

interface EnvironmentNotReadyDescriptionArgs {
  error: Extract<LifecycleApiError, { code: "environment_not_ready" }>;
  operation?: LifecycleErrorOperation | undefined;
}

interface ThreadEnvironmentUnavailableDescriptionArgs {
  error: Extract<LifecycleApiError, { code: "thread_environment_unavailable" }>;
  operation?: LifecycleErrorOperation | undefined;
}

interface ThreadNotWritableDescriptionArgs {
  error: Extract<LifecycleApiError, { code: "thread_not_writable" }>;
  operation?: LifecycleErrorOperation | undefined;
}

interface HostUnavailableDescriptionArgs {
  error: Extract<LifecycleApiError, { code: "host_unavailable" }>;
  operation?: LifecycleErrorOperation | undefined;
}

interface ProjectUnavailableDescriptionArgs {
  error: Extract<LifecycleApiError, { code: "project_unavailable" }>;
  operation?: LifecycleErrorOperation | undefined;
}

interface ParentThreadInvalidDescriptionArgs {
  error: Extract<LifecycleApiError, { code: "parent_thread_invalid" }>;
  operation?: LifecycleErrorOperation | undefined;
}

interface DispatchRejectedDescriptionArgs {
  error: Extract<LifecycleApiError, { code: "dispatch_rejected" }>;
  operation?: LifecycleErrorOperation | undefined;
}

interface DispatchHookFailedDescriptionArgs {
  error: Extract<LifecycleApiError, { code: "dispatch_hook_failed" }>;
  operation?: LifecycleErrorOperation | undefined;
}

function operationTitle(operation: LifecycleErrorOperation): string {
  switch (operation) {
    case "archive_thread":
      return t("appLib.lifecycle.op.archiveThread", "Failed to archive thread");
    case "create_thread":
      return t("appLib.lifecycle.op.createThread", "Failed to create thread");
    case "edit_message":
      return t("appLib.lifecycle.op.editMessage", "Failed to edit message");
    case "load_diff":
      return t("appLib.lifecycle.op.loadDiff", "Failed to load diff");
    case "load_git_status":
      return t(
        "appLib.lifecycle.op.loadGitStatus",
        "Workspace status unavailable",
      );
    case "load_thread_storage":
      return t(
        "appLib.lifecycle.op.loadThreadStorage",
        "Failed to load thread storage",
      );
    case "open_terminal":
      return t("appLib.lifecycle.op.openTerminal", "Failed to open terminal");
    case "queue_message":
      return t("appLib.lifecycle.op.queueMessage", "Failed to queue message");
    case "reorder_queued_message":
      return t(
        "appLib.lifecycle.op.reorderQueuedMessage",
        "Failed to reorder queued message",
      );
    case "resolve_interaction":
      return t(
        "appLib.lifecycle.op.resolveInteraction",
        "Failed to submit response",
      );
    case "send_message":
      return t("appLib.lifecycle.op.sendMessage", "Failed to send message");
    case "send_queued_message":
      return t(
        "appLib.lifecycle.op.sendQueuedMessage",
        "Failed to send queued message",
      );
    case "set_queued_message_group_boundary":
      return t(
        "appLib.lifecycle.op.setQueuedMessageGroupBoundary",
        "Failed to group queued messages",
      );
    case "stop_thread":
      return t("appLib.lifecycle.op.stopThread", "Failed to stop thread");
    case "update_queued_message":
      return t(
        "appLib.lifecycle.op.updateQueuedMessage",
        "Failed to update queued message",
      );
    case "update_merge_base":
      return t(
        "appLib.lifecycle.op.updateMergeBase",
        "Failed to update merge base",
      );
    default:
      return assertNever(operation);
  }
}

function lifecycleDescription({
  body,
  operation,
  severity,
  title,
}: LifecycleDescriptionArgs): LifecycleErrorDescription {
  return {
    title: operation ? operationTitle(operation) : title,
    body,
    severity,
  };
}

function info({
  body,
  operation,
  title,
}: LifecycleDescriptionWithoutSeverityArgs): LifecycleErrorDescription {
  return lifecycleDescription({ title, body, operation, severity: "info" });
}

function warning({
  body,
  operation,
  title,
}: LifecycleDescriptionWithoutSeverityArgs): LifecycleErrorDescription {
  return lifecycleDescription({ title, body, operation, severity: "warning" });
}

function errorDescription({
  body,
  operation,
  title,
}: LifecycleDescriptionWithoutSeverityArgs): LifecycleErrorDescription {
  return lifecycleDescription({ title, body, operation, severity: "error" });
}

function describeEnvironmentNotReady({
  error,
  operation,
}: EnvironmentNotReadyDescriptionArgs): LifecycleErrorDescription {
  const { details } = error;
  switch (details.environmentStatus) {
    case "creating":
    case "provisioning":
      return info({
        operation,
        title: t("appLib.lifecycle.env.startingTitle", "Workspace starting"),
        body: t(
          "appLib.lifecycle.env.startingBody",
          "Workspace is still starting.",
        ),
      });
    case "ready":
      return warning({
        operation,
        title: t(
          "appLib.lifecycle.env.unavailableTitle",
          "Workspace unavailable",
        ),
        body: t(
          "appLib.lifecycle.env.unavailableBody",
          "Workspace is unavailable.",
        ),
      });
    case "error":
      return errorDescription({
        operation,
        title: t(
          "appLib.lifecycle.env.setupFailedTitle",
          "Workspace setup failed",
        ),
        body: t(
          "appLib.lifecycle.env.setupFailedBody",
          "Workspace setup failed.",
        ),
      });
    case "destroyed":
      return warning({
        operation,
        title: t(
          "appLib.lifecycle.env.unavailableTitle",
          "Workspace unavailable",
        ),
        body: t(
          "appLib.lifecycle.env.noLongerExistsBody",
          "Workspace no longer exists.",
        ),
      });
    default:
      return assertNever(details.environmentStatus);
  }
}

function describeThreadEnvironmentUnavailable({
  error,
  operation,
}: ThreadEnvironmentUnavailableDescriptionArgs): LifecycleErrorDescription {
  const { details } = error;
  switch (details.reason) {
    case "never_attached":
      return info({
        operation,
        title: t(
          "appLib.lifecycle.env.unavailableTitle",
          "Workspace unavailable",
        ),
        body: t(
          "appLib.lifecycle.env.notAvailableYetBody",
          "Workspace is not available yet.",
        ),
      });
    case "destroyed":
      return warning({
        operation,
        title: t(
          "appLib.lifecycle.env.unavailableTitle",
          "Workspace unavailable",
        ),
        body: t(
          "appLib.lifecycle.env.noLongerExistsBody",
          "Workspace no longer exists.",
        ),
      });
    case "provisioning":
      return info({
        operation,
        title: t("appLib.lifecycle.env.startingTitle", "Workspace starting"),
        body: t(
          "appLib.lifecycle.env.startingBody",
          "Workspace is still starting.",
        ),
      });
    case "errored":
      return errorDescription({
        operation,
        title: t(
          "appLib.lifecycle.env.setupFailedTitle",
          "Workspace setup failed",
        ),
        body: t(
          "appLib.lifecycle.env.setupFailedBody",
          "Workspace setup failed.",
        ),
      });
    default:
      return assertNever(details.reason);
  }
}

function describeThreadNotWritable({
  error,
  operation,
}: ThreadNotWritableDescriptionArgs): LifecycleErrorDescription {
  const { details } = error;
  switch (details.reason) {
    case "archived":
      return info({
        operation,
        title: t("appLib.lifecycle.thread.archivedTitle", "Thread archived"),
        body: t(
          "appLib.lifecycle.thread.archivedBody",
          "Unarchive the thread first.",
        ),
      });
    case "stopping":
      return warning({
        operation,
        title: t("appLib.lifecycle.thread.stoppingTitle", "Thread stopping"),
        body: t(
          "appLib.lifecycle.thread.stoppingBody",
          "The thread is stopping.",
        ),
      });
    case "deleted":
      return errorDescription({
        operation,
        title: t("appLib.lifecycle.thread.deletedTitle", "Thread deleted"),
        body: t(
          "appLib.lifecycle.thread.deletedBody",
          "This thread was deleted.",
        ),
      });
    case "not_started":
      return info({
        operation,
        title: t("appLib.lifecycle.thread.startingTitle", "Thread starting"),
        body: t(
          "appLib.lifecycle.thread.startingBody",
          "The thread is still starting.",
        ),
      });
    case "not_active":
      return warning({
        operation,
        title: t(
          "appLib.lifecycle.thread.notRunningTitle",
          "Thread not running",
        ),
        body: t(
          "appLib.lifecycle.thread.notRunningBody",
          "The thread is not running.",
        ),
      });
    case "errored":
      return errorDescription({
        operation,
        title: t("appLib.lifecycle.thread.failedTitle", "Thread failed"),
        body: t(
          "appLib.lifecycle.thread.failedBody",
          "This thread failed and cannot continue.",
        ),
      });
    case "already_active":
      return warning({
        operation,
        title: t(
          "appLib.lifecycle.thread.alreadyRunningTitle",
          "Thread already running",
        ),
        body: t(
          "appLib.lifecycle.thread.alreadyRunningBody",
          "The thread is already running.",
        ),
      });
    case "still_starting":
      return info({
        operation,
        title: t("appLib.lifecycle.thread.startingTitle", "Thread starting"),
        body: t(
          "appLib.lifecycle.thread.startingBody",
          "The thread is still starting.",
        ),
      });
    default:
      return assertNever(details.reason);
  }
}

function describeHostUnavailable({
  error,
  operation,
}: HostUnavailableDescriptionArgs): LifecycleErrorDescription {
  const { details } = error;
  switch (details.reason) {
    case "suspended":
      return warning({
        operation,
        title: t("appLib.lifecycle.host.pausedTitle", "Host paused"),
        body: t("appLib.lifecycle.host.pausedBody", "Host is paused."),
      });
    case "disconnected":
      return warning({
        operation,
        title: t("appLib.lifecycle.host.offlineTitle", "Host offline"),
        body: t("appLib.lifecycle.host.offlineBody", "Host is offline."),
      });
    case "destroyed":
      return errorDescription({
        operation,
        title: t("appLib.lifecycle.host.removedTitle", "Host removed"),
        body: t("appLib.lifecycle.host.removedBody", "Host was removed."),
      });
    default:
      return assertNever(details.reason);
  }
}

function describeProjectUnavailable({
  error,
  operation,
}: ProjectUnavailableDescriptionArgs): LifecycleErrorDescription {
  switch (error.details.reason) {
    case "pending_deletion":
      return info({
        operation,
        title: t(
          "appLib.lifecycle.project.deletingTitle",
          "Project deletion in progress",
        ),
        body: t(
          "appLib.lifecycle.project.deletingBody",
          "This project is being deleted.",
        ),
      });
    case "deleted":
      return errorDescription({
        operation,
        title: t("appLib.lifecycle.project.deletedTitle", "Project deleted"),
        body: t(
          "appLib.lifecycle.project.deletedBody",
          "This project was deleted.",
        ),
      });
    default:
      return assertNever(error.details.reason);
  }
}

function describeParentThreadInvalid({
  error,
  operation,
}: ParentThreadInvalidDescriptionArgs): LifecycleErrorDescription {
  const isSenderThread = error.details.subject === "sender";
  const title = isSenderThread
    ? t(
        "appLib.lifecycle.parent.senderUnavailableTitle",
        "Sender thread unavailable",
      )
    : t(
        "appLib.lifecycle.parent.parentUnavailableTitle",
        "Parent thread unavailable",
      );

  switch (error.details.reason) {
    case "not_found":
      return errorDescription({
        operation,
        title,
        body: isSenderThread
          ? t(
              "appLib.lifecycle.parent.senderNotFoundBody",
              "The sender thread no longer exists.",
            )
          : t(
              "appLib.lifecycle.parent.parentNotFoundBody",
              "That parent thread no longer exists.",
            ),
      });
    case "archived":
      return warning({
        operation,
        title,
        body: isSenderThread
          ? t(
              "appLib.lifecycle.parent.senderArchivedBody",
              "The sender thread is archived.",
            )
          : t(
              "appLib.lifecycle.parent.parentArchivedBody",
              "Unarchive the parent thread first or choose another parent.",
            ),
      });
    case "deleted":
      return errorDescription({
        operation,
        title,
        body: isSenderThread
          ? t(
              "appLib.lifecycle.parent.senderDeletedBody",
              "The sender thread was deleted.",
            )
          : t(
              "appLib.lifecycle.parent.parentDeletedBody",
              "That parent thread was deleted.",
            ),
      });
    case "self":
      return errorDescription({
        operation,
        title,
        body: t(
          "appLib.lifecycle.parent.selfBody",
          "A thread cannot be its own parent.",
        ),
      });
    case "cycle":
      return errorDescription({
        operation,
        title,
        body: t(
          "appLib.lifecycle.parent.cycleBody",
          "Choose a thread that is not a child of this thread.",
        ),
      });
    case "too_deep":
      return errorDescription({
        operation,
        title,
        body: t(
          "appLib.lifecycle.parent.tooDeepBody",
          "Thread nesting is limited to 4 levels.",
        ),
      });
    default:
      return assertNever(error.details.reason);
  }
}

function describeDispatchRejected({
  error,
  operation,
}: DispatchRejectedDescriptionArgs): LifecycleErrorDescription {
  return warning({
    operation,
    title: t("appLib.lifecycle.plugin.blockedTitle", "Blocked by a plugin"),
    body: t(
      "appLib.lifecycle.plugin.blockedBody",
      'Blocked by the "{pluginId}" plugin: {message}',
      { pluginId: error.details.pluginId, message: error.message },
    ),
  });
}

function describeDispatchHookFailed({
  error,
  operation,
}: DispatchHookFailedDescriptionArgs): LifecycleErrorDescription {
  const reason = error.message.trim();
  const sentence = reason.endsWith(".") ? reason : `${reason}.`;
  return errorDescription({
    operation,
    title: t(
      "appLib.lifecycle.plugin.hookFailedTitle",
      "Plugin dispatch hook failed",
    ),
    body: t(
      "appLib.lifecycle.plugin.hookFailedBody",
      "{sentence} Disable that plugin to continue.",
      { sentence },
    ),
  });
}

function parseLifecycleError(error: unknown): LifecycleApiError | null {
  if (!(error instanceof HttpError) && !(error instanceof BbHttpError)) {
    return null;
  }

  const result = lifecycleApiErrorSchema.safeParse(error.body);
  return result.success ? result.data : null;
}

export function isHostDisconnectedError(error: unknown): boolean {
  const lifecycleError = parseLifecycleError(error);
  return (
    lifecycleError?.code === "host_unavailable" &&
    lifecycleError.details.reason === "disconnected"
  );
}

export function formatLifecycleErrorDescription(
  description: LifecycleErrorDescription,
): string {
  return `${description.title}. ${description.body}`;
}

export function describeLifecycleError({
  error,
  operation,
}: DescribeLifecycleErrorOptions): LifecycleErrorDescription | null {
  const lifecycleError = parseLifecycleError(error);
  if (!lifecycleError) {
    return null;
  }

  switch (lifecycleError.code) {
    case "environment_not_ready":
      return describeEnvironmentNotReady({
        error: lifecycleError,
        operation,
      });
    case "thread_environment_unavailable":
      return describeThreadEnvironmentUnavailable({
        error: lifecycleError,
        operation,
      });
    case "thread_not_writable":
      return describeThreadNotWritable({ error: lifecycleError, operation });
    case "host_unavailable":
      return describeHostUnavailable({ error: lifecycleError, operation });
    case "project_unavailable":
      return describeProjectUnavailable({
        error: lifecycleError,
        operation,
      });
    case "parent_thread_invalid":
      return describeParentThreadInvalid({
        error: lifecycleError,
        operation,
      });
    case "dispatch_rejected":
      return describeDispatchRejected({ error: lifecycleError, operation });
    case "dispatch_hook_failed":
      return describeDispatchHookFailed({ error: lifecycleError, operation });
    default:
      return assertNever(lifecycleError);
  }
}
