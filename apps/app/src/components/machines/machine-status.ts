import { t } from "@bb/i18n";
import type { Host, MachineLifecycle } from "@bb/domain";
import { formatRelativeTime } from "@/lib/relative-time";

export type MachineStatusTone = "online" | "attention" | "failed" | "offline";

export function machinePhaseLabel(
  lifecycle: MachineLifecycle,
): string | null {
  if (
    lifecycle.phase === "removing" &&
    lifecycle.teardown?.status === "failed"
  ) {
    return t("machines.status.cleanupFailed", "Cleanup failed");
  }
  if (lifecycle.phase === "suspending") {
    return t("machines.status.pausing", "Pausing");
  }
  if (lifecycle.phase === "suspended") {
    return t("machines.status.paused", "Paused");
  }
  if (lifecycle.phase === "resuming") {
    return t("machines.status.resuming", "Resuming");
  }
  if (lifecycle.phase === "removing") {
    return t("machines.status.removing", "Removing");
  }
  return null;
}

export function machineStatusTone(host: Host): MachineStatusTone {
  if (
    host.lifecycle.phase === "removing" &&
    host.lifecycle.teardown?.status === "failed"
  )
    return "failed";
  if (
    host.lifecycle.phase === "removing" ||
    host.lifecycle.phase === "suspending" ||
    host.lifecycle.phase === "resuming"
  )
    return "attention";
  return host.status === "connected" ? "online" : "offline";
}

export function machineStatusLabel({
  host,
  now,
}: {
  host: Host;
  now: number;
}): string {
  const parts: string[] = [];
  const phase = machinePhaseLabel(host.lifecycle);
  parts.push(
    phase ??
      (host.status === "connected"
        ? t("machines.status.online", "Online")
        : t("machines.status.offline", "Offline")),
  );
  if (host.lifecycle.message !== null) parts.push(host.lifecycle.message);
  else if (host.status !== "connected" && host.lastSeenAt !== null) {
    parts.push(
      t("machines.status.lastSeen", "last seen {time}", {
        time: formatRelativeTime({ timestamp: host.lastSeenAt, now }),
      }),
    );
  }
  return parts.join(" · ");
}

export function canReconnectMachine(host: Host): boolean {
  return host.status !== "connected" && host.lifecycle.phase === "active";
}

export function canForceRemoveMachine(host: Host): boolean {
  return (
    host.status !== "connected" &&
    host.lifecycle.phase === "removing" &&
    host.lifecycle.teardown?.status === "failed"
  );
}
