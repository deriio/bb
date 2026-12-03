import type { Environment } from "@bb/domain";
import { t } from "@bb/i18n";

type EnvironmentDisplayHostLocality = "local" | "remote";

interface EnvironmentDisplayHostIdentity {
  name: string;
  connected: boolean;
}

export interface EnvironmentDisplayHostContext {
  locality: EnvironmentDisplayHostLocality;
  identity: EnvironmentDisplayHostIdentity | null;
}

export interface EnvironmentDisplayProvider {
  id: string;
  displayName: string;
  icon: string | null;
}

export type EnvironmentDisplayProviderLookup =
  | { status: "loading" }
  | { status: "loaded"; provider: EnvironmentDisplayProvider | null };

export interface EnvironmentDisplayNameSource {
  name: string | null;
  branchName: string | null;
  path: string | null;
  environmentProviderId: string | null;
}

export interface EnvironmentDisplayInfo {
  modeLabel: string;
  compactModeLabel: string;
  providerLabel: string | null;
  lifecycle:
    | "provisioning"
    | "destroyed"
    | "removed"
    | "removing"
    | "cleanup-failed"
    | null;
  id: string;
}

interface FormatEnvironmentDisplayArgs {
  environment: Environment;
  host: EnvironmentDisplayHostContext;
  providerLookup: EnvironmentDisplayProviderLookup;
}

export function resolveEnvironmentDisplayProvider(
  lookup: EnvironmentDisplayProviderLookup,
): EnvironmentDisplayProvider | null {
  return lookup.status === "loaded" ? lookup.provider : null;
}

export function resolveEnvironmentProviderLabel(
  environmentProviderId: string | null,
  lookup: EnvironmentDisplayProviderLookup,
): string | null {
  if (environmentProviderId === null || lookup.status === "loading") {
    return null;
  }
  return lookup.provider === null
    ? environmentProviderId
    : lookup.provider.displayName;
}

function resolveWorkspaceFolderName(
  workspacePath: string | null,
): string | null {
  if (workspacePath === null) return null;
  const segments = workspacePath.split(/[\\/]+/u).filter(Boolean);
  return segments[segments.length - 1] ?? null;
}

export function resolveEnvironmentDisplayName(
  source: EnvironmentDisplayNameSource,
  lookup: EnvironmentDisplayProviderLookup,
): string | null {
  return (
    source.name ??
    source.branchName ??
    (source.environmentProviderId === null
      ? resolveWorkspaceFolderName(source.path)
      : resolveEnvironmentProviderLabel(source.environmentProviderId, lookup))
  );
}

export function formatEnvironmentDisplay({
  environment,
  host,
  providerLookup,
}: FormatEnvironmentDisplayArgs): EnvironmentDisplayInfo {
  const hostLifecycle =
    environment.hostLifecycle === "active" ? null : environment.hostLifecycle;
  const lifecycle: EnvironmentDisplayInfo["lifecycle"] =
    hostLifecycle ??
    (environment.status === "destroyed"
      ? "destroyed"
      : environment.status === "provisioning"
        ? "provisioning"
        : null);
  const lifecycleLabel =
    lifecycle === "removed"
      ? t("coreUi.env.lifecycle.removed", "Unavailable — machine removed")
      : lifecycle === "removing"
        ? t("coreUi.env.lifecycle.removing", "Machine removal in progress")
        : lifecycle === "cleanup-failed"
          ? t("coreUi.env.lifecycle.cleanupFailed", "Machine cleanup failed")
          : lifecycle === "destroyed"
            ? t("coreUi.env.lifecycle.destroyed", "Environment unavailable")
            : lifecycle === "provisioning"
              ? t("coreUi.env.lifecycle.provisioning", "Provisioning")
              : null;
  const providerLabel = resolveEnvironmentProviderLabel(
    environment.environmentProviderId,
    providerLookup,
  );
  const localityLabel =
    host.locality === "remote"
      ? t("coreUi.env.locality.remote", "Remote")
      : t("coreUi.env.locality.local", "Local");
  const namedLabel =
    providerLabel ??
    (host.locality === "remote"
      ? t("coreUi.env.workingRemotely", "Working remotely")
      : t("coreUi.env.workingLocally", "Working locally"));
  const namedCompactLabel = providerLabel ?? localityLabel;

  return {
    modeLabel:
      (hostLifecycle ? lifecycleLabel : null) ??
      environment.name ??
      lifecycleLabel ??
      namedLabel,
    compactModeLabel:
      (hostLifecycle ? lifecycleLabel : null) ??
      environment.name ??
      lifecycleLabel ??
      namedCompactLabel,
    providerLabel,
    lifecycle,
    id: environment.id,
  };
}
