import { z } from "zod";
import { t, tp } from "@bb/i18n";
import type {
  SystemAppUpdateAvailable,
  SystemAppUpdateResult,
  SystemAppUpdateRevision,
  SystemAppUpdateStatus,
} from "@bb/server-contract";
import { asHttpError } from "@/lib/http-error";

export interface AppUpdateResultPresentation {
  description: string | null;
  title: string;
  tone: "error" | "success";
}

export function formatAppUpdateRevision(
  revision: SystemAppUpdateRevision,
): string {
  return revision.commit === null
    ? revision.version
    : revision.commit.slice(0, 7);
}

export function formatAppUpdateTarget(
  available: SystemAppUpdateAvailable,
): string {
  if (available.commit === null) return available.version;
  const count = available.commitCount ?? 0;
  return tp(
    "upd.targetCommits",
    count,
    {
      one: "{hash} (+{count} commit)",
      other: "{hash} (+{count} commits)",
    },
    { hash: available.commit.slice(0, 7) },
  );
}

export function describeAppUpdateResult(
  result: SystemAppUpdateResult,
): AppUpdateResultPresentation {
  const target = formatAppUpdateRevision(result.to);
  switch (result.outcome) {
    case "updated":
      return {
        description: null,
        title: t("upd.okTitle", "Updated bb to {target}", { target }),
        tone: "success",
      };
    case "failed":
      return {
        description: result.message,
        title: t("upd.failTitle", "Update to {target} failed", { target }),
        tone: "error",
      };
  }
}

export function pendingAppUpdateResult(
  status: SystemAppUpdateStatus | undefined,
): SystemAppUpdateResult | null {
  const result = status?.lastResult ?? null;
  return result === null || result.acknowledged ? null : result;
}

export function isDesktopOwnedServer(status: SystemAppUpdateStatus): boolean {
  return (
    status.support.kind === "unsupported" && status.support.reason === "desktop"
  );
}

export function hasActionableReleaseUpdate(
  status: SystemAppUpdateStatus | undefined,
): boolean {
  return (
    status !== undefined &&
    ((status.support.kind === "supported" && status.support.mode === "npm") ||
      status.desktopUpdateSupported === true) &&
    status.available !== null &&
    status.blocked === null
  );
}

export function restartingActivity(
  status: SystemAppUpdateStatus | undefined,
): { startedAt: string; targetRevision: string } | null {
  return status?.activity.phase === "restarting"
    ? {
        startedAt: status.activity.startedAt,
        targetRevision: formatAppUpdateRevision({
          commit: status.activity.targetCommit,
          version: status.activity.targetVersion,
        }),
      }
    : null;
}

export function appUpdateRevisionKey(status: SystemAppUpdateStatus): string {
  return `${status.current.version}:${status.current.commit ?? ""}`;
}

const threadsRunningErrorBodySchema = z.object({
  code: z.literal("threads_running"),
  details: z.object({ runningThreadCount: z.number().int().positive() }),
});

export function runningThreadCountFromError(error: unknown): number | null {
  const httpError = asHttpError(error);
  if (httpError === null) return null;
  const parsed = threadsRunningErrorBodySchema.safeParse(httpError.body);
  return parsed.success ? parsed.data.details.runningThreadCount : null;
}

export function runningThreadsCaption(count: number): string {
  return tp("upd.runningCap", count, {
    one: "{count} thread running",
    other: "{count} threads running",
  });
}

export function scheduledAppUpdateCaption(
  count: number,
  requiredIdleMs: number,
): string {
  if (requiredIdleMs >= 60_000) {
    const minutes = Math.round(requiredIdleMs / 60_000);
    const idle = tp("upd.idleMins", minutes, {
      one: "{count} minute",
      other: "{count} minutes",
    });
    return count === 0
      ? t("upd.schedIdle", "Updates once no thread has run for {idle}", {
          idle,
        })
      : t(
          "upd.schedIdleRun",
          "Updates once no thread has run for {idle} ({count} running)",
          { idle, count },
        );
  }
  return count === 0
    ? t("upd.schedSoon", "All threads are idle; updating shortly")
    : t(
        "upd.schedWhenIdle",
        "Updates when all threads are idle ({count} running)",
        { count },
      );
}

export function runningThreadsWarning(
  count: number,
  threadsResume: boolean,
): string {
  return threadsResume
    ? tp("upd.warnResume", count, {
        one: "{count} thread is running. Updating restarts bb, and it resumes after the update.",
        other:
          "{count} threads are running. Updating restarts bb, and they resume after the update.",
      })
    : tp("upd.warnStop", count, {
        one: "{count} thread is running. Updating restarts bb and interrupts it.",
        other:
          "{count} threads are running. Updating restarts bb and interrupts them.",
      });
}
