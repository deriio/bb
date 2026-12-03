import type {
  PendingInteractionApprovalDecision,
  PendingInteractionCommandAction,
  PendingInteractionGrantablePermissionProfile,
  PendingInteractionGrantedPermissionProfile,
  PendingInteractionMacOsPermissions,
  PendingInteraction,
  PendingInteractionResolution,
  PendingInteractionRequestedPermissionProfile,
} from "@bb/domain";
import {
  isApprovalPendingInteractionPayload,
  isUserQuestionPendingInteractionPayload,
} from "@bb/domain";
import { t, tp } from "@bb/i18n";
import { assertNever } from "./assert-never.js";
import {
  describePendingInteractionToolUse,
  formatPendingInteractionToolUseDetailLines,
} from "./pending-interaction-tool-use.js";

type PendingInteractionPermissionSummaryProfile =
  | PendingInteractionGrantablePermissionProfile
  | PendingInteractionRequestedPermissionProfile;

function summarizeRequestedMacOsPermissions(
  permissions: PendingInteractionMacOsPermissions | null,
): string[] {
  if (permissions === null) {
    return [];
  }

  const summaries: string[] = [];
  if (permissions.accessibility) {
    summaries.push(t("coreUi.pending.macos.accessibility", "macOS accessibility"));
  }
  if (permissions.launchServices) {
    summaries.push(t("coreUi.pending.macos.launchServices", "macOS launch services"));
  }
  if (permissions.calendar) {
    summaries.push(t("coreUi.pending.macos.calendar", "macOS calendar"));
  }
  if (permissions.reminders) {
    summaries.push(t("coreUi.pending.macos.reminders", "macOS reminders"));
  }
  if (permissions.preferences !== "none") {
    summaries.push(
      t("coreUi.pending.macos.preferences", "macOS preferences ({access})", {
        access: permissions.preferences.replace("_", " "),
      }),
    );
  }
  if (permissions.contacts !== "none") {
    summaries.push(
      t("coreUi.pending.macos.contacts", "macOS contacts ({access})", {
        access: permissions.contacts.replace("_", " "),
      }),
    );
  }
  if (permissions.automations === "all") {
    summaries.push(
      t("coreUi.pending.macos.automationAll", "macOS automation (all apps)"),
    );
  } else if (
    permissions.automations !== "none" &&
    permissions.automations.bundleIds.length > 0
  ) {
    summaries.push(
      tp(
        "coreUi.pending.macos.automationCount",
        permissions.automations.bundleIds.length,
        {
          one: "macOS automation ({count} app)",
          other: "macOS automation ({count} apps)",
        },
      ),
    );
  }

  return summaries;
}

export function summarizePendingInteractionRequestedPermissions(
  permissions: PendingInteractionPermissionSummaryProfile,
): string[] {
  const summaries: string[] = [];
  if (permissions.network?.enabled === true) {
    summaries.push(t("coreUi.pending.networkAccess", "Network access"));
  }
  if (permissions.fileSystem) {
    if (permissions.fileSystem.read.length > 0) {
      summaries.push(
        tp("coreUi.pending.readPaths", permissions.fileSystem.read.length, {
          one: "Read {count} path",
          other: "Read {count} paths",
        }),
      );
    }
    if (permissions.fileSystem.write.length > 0) {
      summaries.push(
        tp("coreUi.pending.writePaths", permissions.fileSystem.write.length, {
          one: "Write {count} path",
          other: "Write {count} paths",
        }),
      );
    }
  }

  return [
    ...summaries,
    ...summarizeRequestedMacOsPermissions(
      "macos" in permissions ? permissions.macos : null,
    ),
  ];
}

function summarizeCommandActions(
  actions: PendingInteractionCommandAction[],
): string[] {
  return actions.map((action) => {
    switch (action.type) {
      case "read":
        return t("coreUi.pending.action.read", "Read {path}", {
          path: action.path,
        });
      case "listFiles":
        return action.path
          ? t("coreUi.pending.action.listFilesIn", "List files in {path}", {
              path: action.path,
            })
          : t("coreUi.pending.action.listFiles", "List files");
      case "search":
        return action.query
          ? action.path
            ? t(
                "coreUi.pending.action.searchIn",
                "Search for {query} in {path}",
                { query: action.query, path: action.path },
              )
            : t("coreUi.pending.action.search", "Search for {query}", {
                query: action.query,
              })
          : action.path
            ? t("coreUi.pending.action.searchDir", "Search in {path}", {
                path: action.path,
              })
            : t("coreUi.pending.action.searchFiles", "Search files");
      case "unknown":
        return action.command;
      default:
        return assertNever(action);
    }
  });
}

function formatPermissionSummaryLine(
  label: string,
  permissions: PendingInteractionGrantablePermissionProfile | null,
): string | null {
  if (permissions === null) {
    return null;
  }
  const summaries =
    summarizePendingInteractionRequestedPermissions(permissions);
  return summaries.length > 0 ? `${label}: ${summaries.join(", ")}` : null;
}

export function formatPendingInteractionSubjectDetailLines(
  interaction: PendingInteraction,
): string[] {
  if (isUserQuestionPendingInteractionPayload(interaction.payload)) {
    return interaction.payload.questions.map((question) => question.prompt);
  }
  if (!isApprovalPendingInteractionPayload(interaction.payload)) {
    return [];
  }
  switch (interaction.payload.subject.kind) {
    case "command": {
      const actionLines = summarizeCommandActions(
        interaction.payload.subject.actions,
      ).map((action) =>
        t("coreUi.pending.detail.action", "Action: {action}", { action }),
      );
      const sessionGrant = formatPermissionSummaryLine(
        t("coreUi.pending.detail.sessionGrant", "Session grant"),
        interaction.payload.subject.sessionGrant,
      );
      return [
        t("coreUi.pending.detail.command", "Command: {command}", {
          command: interaction.payload.subject.command,
        }),
        ...(interaction.payload.subject.cwd
          ? [
              t("coreUi.pending.detail.cwd", "Cwd: {cwd}", {
                cwd: interaction.payload.subject.cwd,
              }),
            ]
          : []),
        ...actionLines,
        ...(sessionGrant ? [sessionGrant] : []),
      ];
    }
    case "file_change": {
      const sessionGrant = formatPermissionSummaryLine(
        t("coreUi.pending.detail.sessionGrant", "Session grant"),
        interaction.payload.subject.sessionGrant,
      );
      return [
        t("coreUi.pending.detail.item", "Item: {itemId}", {
          itemId: interaction.payload.subject.itemId,
        }),
        ...(interaction.payload.subject.writeScope
          ? [
              t("coreUi.pending.detail.writeRoot", "Write root: {writeScope}", {
                writeScope: interaction.payload.subject.writeScope,
              }),
            ]
          : []),
        ...(sessionGrant ? [sessionGrant] : []),
      ];
    }
    case "permission_grant": {
      const permissions = summarizePendingInteractionRequestedPermissions(
        interaction.payload.subject.permissions,
      );
      return [
        ...(interaction.payload.subject.toolName
          ? [
              t("coreUi.pending.detail.tool", "Tool: {tool}", {
                tool: interaction.payload.subject.toolName,
              }),
            ]
          : []),
        ...permissions.map((permission) =>
          t("coreUi.pending.detail.permission", "Permission: {permission}", {
            permission,
          }),
        ),
      ];
    }
    case "plan": {
      return interaction.payload.subject.planFilePath
        ? [
            t("coreUi.pending.detail.planFile", "Plan file: {planFilePath}", {
              planFilePath: interaction.payload.subject.planFilePath,
            }),
          ]
        : [];
    }
    case "tool_use":
      return formatPendingInteractionToolUseDetailLines(
        describePendingInteractionToolUse({
          ...interaction.payload,
          subject: interaction.payload.subject,
        }),
      );
    default:
      return assertNever(interaction.payload.subject);
  }
}

function toGrantedPermissions(
  permissions: PendingInteractionPermissionSummaryProfile,
): PendingInteractionGrantedPermissionProfile {
  return {
    network: permissions.network?.enabled === true ? { enabled: true } : null,
    fileSystem: permissions.fileSystem
      ? {
          read: permissions.fileSystem.read,
          write: permissions.fileSystem.write,
        }
      : null,
  };
}

export function formatPendingInteractionApprovalResolutionOutcome(
  decision: PendingInteractionApprovalDecision,
): string {
  switch (decision) {
    case "allow_once":
      return t("coreUi.pending.resolution.allowOnce", "approved");
    case "allow_for_session":
      return t(
        "coreUi.pending.resolution.allowForSession",
        "approved for this session",
      );
    case "deny":
      return t("coreUi.pending.resolution.deny", "denied");
    default:
      return assertNever(decision);
  }
}

function resolveGrantedPermissionsForApproval(
  interaction: PendingInteraction,
  decision: PendingInteractionApprovalDecision,
): PendingInteractionGrantedPermissionProfile | null {
  if (!isApprovalPendingInteractionPayload(interaction.payload)) {
    return null;
  }
  if (interaction.payload.subject.kind === "permission_grant") {
    return toGrantedPermissions(interaction.payload.subject.permissions);
  }

  if (decision !== "allow_for_session") {
    return null;
  }

  if (
    interaction.payload.subject.kind === "command" ||
    interaction.payload.subject.kind === "file_change"
  ) {
    return interaction.payload.subject.sessionGrant;
  }

  return null;
}

export function buildPendingInteractionApprovalResolution(
  interaction: PendingInteraction,
  decision: PendingInteractionApprovalDecision,
): PendingInteractionResolution {
  if (decision === "deny") {
    return {
      decision,
    };
  }

  return {
    decision,
    grantedPermissions: resolveGrantedPermissionsForApproval(
      interaction,
      decision,
    ),
  };
}
