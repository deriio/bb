import { useState } from "react";
import { useTranslation, type PluralTranslatorFn, type TranslatorFn } from "@bb/i18n/react";
import { arrayMove } from "@dnd-kit/sortable";
import {
  defaultAppSettings,
  IDLE_PROVIDER_SESSION_TIMEOUT_MINUTES,
  type AppSettings,
  type CompletedTurnDisplay,
  type ProviderInfo,
} from "@bb/domain";
import { Button } from "@bb/shared-ui/button";
import { COARSE_POINTER_ICON_SIZE_CLASS } from "@bb/shared-ui/coarse-pointer-sizing";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@bb/shared-ui/dropdown-menu";
import { Icon } from "@bb/shared-ui/icon";
import { cn } from "@bb/shared-ui/lib/utils";
import { Switch } from "@bb/shared-ui/switch";
import {
  SettingsBadge,
  SettingsRow,
  SettingsRowList,
  SettingsSection,
  SettingsWithControl,
} from "@bb/shared-ui/settings-section";
import { ProviderIcon } from "@/components/plugin/ProviderIcon";
import { useSetProviderEnabled } from "@/hooks/mutations/provider-mutations";
import {
  useSystemProviderCatalog,
  useSystemProviders,
} from "@/hooks/queries/system-queries";
import {
  SETTINGS_DROPDOWN_CONTENT_CLASS,
  SETTINGS_DROPDOWN_TRIGGER_CLASS,
} from "./settings-dropdown";
import {
  SortableSettingsRowList,
  useSortableSettingsRow,
} from "./sortable-settings-rows";

function idleTimeoutLabel(
  minutes: number,
  t: TranslatorFn,
  tp: PluralTranslatorFn,
): string {
  return minutes === 0
    ? t("settings.providers.idleTimeout.asap", "ASAP")
    : tp(
        "settings.providers.idleTimeout.minutes",
        minutes,
        { one: "{count} minute", other: "{count} minutes" },
        { count: minutes },
      );
}

interface ProvidersSettingsSectionProps {
  disabled: boolean;
  generalSettings: AppSettings;
  onGeneralSettingsChange: (
    patch: Partial<AppSettings>,
  ) => Promise<unknown> | void;
}

function applyProviderOrder(
  providers: readonly ProviderInfo[],
  ids: readonly string[] | null,
): readonly ProviderInfo[] {
  if (
    ids === null ||
    providers.length !== ids.length ||
    providers.some((provider) => !ids.includes(provider.id))
  ) {
    return providers;
  }
  const providersById = new Map(
    providers.map((provider) => [provider.id, provider]),
  );
  return ids.flatMap((id) => {
    const provider = providersById.get(id);
    return provider === undefined ? [] : [provider];
  });
}

export function reorderProviderIds(
  ids: readonly string[],
  activeId: string,
  overId: string,
): string[] | null {
  const activeIndex = ids.indexOf(activeId);
  const overIndex = ids.indexOf(overId);
  if (activeIndex === -1 || overIndex === -1 || activeIndex === overIndex) {
    return null;
  }
  return arrayMove([...ids], activeIndex, overIndex);
}

function withProviderCompletedTurnDisplay(
  settings: AppSettings,
  provider: ProviderInfo,
  display: CompletedTurnDisplay,
): Pick<AppSettings, "providerCompletedTurnDisplay"> {
  const overrides = Object.fromEntries(
    Object.entries(settings.providerCompletedTurnDisplay).filter(
      ([providerId]) => providerId !== provider.id,
    ),
  );
  return {
    providerCompletedTurnDisplay:
      display === provider.completedTurnDisplay
        ? overrides
        : { ...overrides, [provider.id]: display },
  };
}

function ProviderRowIcon({
  provider,
}: {
  provider: Pick<ProviderInfo, "id" | "logoUrl"> &
    Partial<Pick<ProviderInfo, "icon" | "strings">>;
}) {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center">
      <ProviderIcon
        providerKind="agent"
        provider={provider}
        className={COARSE_POINTER_ICON_SIZE_CLASS}
      />
    </span>
  );
}

function ProviderActionsMenu({
  provider,
  enabled,
  isDefault,
  disabled,
  onToggle,
  onMakeDefault,
}: {
  provider: Pick<ProviderInfo, "displayName">;
  enabled: boolean;
  isDefault: boolean;
  disabled: boolean;
  onToggle: () => void;
  onMakeDefault: (() => void) | null;
}) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 text-muted-foreground data-[state=open]:bg-state-active data-[state=open]:text-foreground"
          aria-label={t(
            "settings.providers.actionsAria",
            "Actions for {name}",
            { name: provider.displayName },
          )}
        >
          <Icon name="MoreHorizontal" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" mobileTitle={provider.displayName}>
        {enabled ? (
          <DropdownMenuCheckboxItem
            checked={isDefault}
            disabled={disabled || onMakeDefault === null}
            onCheckedChange={(checked) => {
              if (checked) onMakeDefault?.();
            }}
          >
            {t("settings.providers.defaultAction", "Default")}
          </DropdownMenuCheckboxItem>
        ) : null}
        <DropdownMenuItem
          disabled={disabled}
          onSelect={onToggle}
          variant={enabled ? "destructive" : "default"}
        >
          {enabled
            ? t("settings.providers.disableAction", "Disable")
            : t("settings.providers.enableAction", "Enable")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface SortableProviderRowProps {
  disabled: boolean;
  generalSettings: AppSettings;
  index: number;
  onGeneralSettingsChange: ProvidersSettingsSectionProps["onGeneralSettingsChange"];
  provider: ProviderInfo;
  onDisable: () => void;
}

function SortableProviderRow({
  disabled,
  generalSettings,
  index,
  onGeneralSettingsChange,
  provider,
  onDisable,
}: SortableProviderRowProps) {
  const { t } = useTranslation();
  const { setNodeRef, style, isDragging, handle } = useSortableSettingsRow({
    id: provider.id,
    disabled,
    label: provider.displayName,
  });
  const isDefault =
    generalSettings.defaultProviderId === provider.id ||
    (generalSettings.defaultProviderId === null && index === 0);

  return (
    <SettingsRow
      ref={setNodeRef}
      style={style}
      className={cn(
        "group/provider-row",
        isDragging && "relative z-10 rounded-md bg-card shadow-lift",
      )}
    >
      {handle}
      <ProviderRowIcon provider={provider} />
      <span className="min-w-0 flex-1 truncate font-medium">
        {provider.displayName}
      </span>
      {!provider.available ? (
        <SettingsBadge>
          {t("settings.providers.unavailableBadge", "Unavailable")}
        </SettingsBadge>
      ) : isDefault ? (
        <SettingsBadge>
          {t("settings.providers.defaultBadge", "Default")}
        </SettingsBadge>
      ) : null}
      <ProviderActionsMenu
        provider={provider}
        enabled
        isDefault={isDefault}
        disabled={disabled}
        onToggle={onDisable}
        onMakeDefault={
          provider.available
            ? () => {
                void onGeneralSettingsChange({
                  defaultProviderId: provider.id,
                });
              }
            : null
        }
      />
    </SettingsRow>
  );
}

interface CompletedTurnDisplayRowProps {
  disabled: boolean;
  generalSettings: AppSettings;
  onGeneralSettingsChange: ProvidersSettingsSectionProps["onGeneralSettingsChange"];
  provider: ProviderInfo;
}

function CompletedTurnDisplayRow({
  disabled,
  generalSettings,
  onGeneralSettingsChange,
  provider,
}: CompletedTurnDisplayRowProps) {
  const { t } = useTranslation();
  const display =
    generalSettings.providerCompletedTurnDisplay[provider.id] ??
    provider.completedTurnDisplay;
  return (
    <SettingsRow>
      <ProviderRowIcon provider={provider} />
      <span className="min-w-0 flex-1 truncate font-medium">
        {provider.displayName}
      </span>
      <Switch
        checked={display === "collapse"}
        disabled={disabled}
        aria-label={t(
          "settings.providers.collapseAria",
          "Collapse finished {name} turns",
          { name: provider.displayName },
        )}
        onCheckedChange={(checked) =>
          void onGeneralSettingsChange(
            withProviderCompletedTurnDisplay(
              generalSettings,
              provider,
              checked ? "collapse" : "flat",
            ),
          )
        }
      />
    </SettingsRow>
  );
}

export function ProvidersSettingsSection({
  disabled,
  generalSettings,
  onGeneralSettingsChange,
}: ProvidersSettingsSectionProps) {
  const { t, tp } = useTranslation();
  const providersQuery = useSystemProviders();
  const catalogQuery = useSystemProviderCatalog();
  const setEnabled = useSetProviderEnabled();
  const catalog = catalogQuery.data ?? [];
  const disabledProviders = catalog.filter(
    (provider) => !provider.enabled || !provider.pluginEnabled,
  );
  const controlsDisabled = disabled || setEnabled.isPending;
  const serverProviders: ProviderInfo[] = providersQuery.data ?? [];
  const [optimisticOrder, setOptimisticOrder] = useState<string[] | null>(null);
  const providers = applyProviderOrder(serverProviders, optimisticOrder);
  const ids = providers.map((provider) => provider.id);

  const handleReorder = (activeId: string, overId: string): void => {
    const next = reorderProviderIds(ids, activeId, overId);
    if (next === null) return;
    setOptimisticOrder(next);
    let write: Promise<unknown> | void;
    try {
      write = onGeneralSettingsChange({
        providerOrder: next,
      });
    } catch {
      setOptimisticOrder(null);
      return;
    }
    void Promise.resolve(write)
      .catch(() => undefined)
      .finally(() => setOptimisticOrder(null));
  };

  const fastTierLabel = t(
    "settings.providers.fastTier.label",
    "Allow faster service tiers",
  );
  const idleTimeoutSettingLabel = t(
    "settings.providers.idleTimeout.label",
    "Release idle agent sessions",
  );

  return (
    <>
      <SettingsSection
        title={t("settings.providers.title", "Providers")}
        description={t(
          "settings.providers.description",
          "Choose which agents you use in BB. Drag to reorder them in provider pickers.",
        )}
      >
        {providersQuery.isPending ? (
          <p className="text-sm text-muted-foreground">
            {t("settings.providers.loading", "Loading providers…")}
          </p>
        ) : providers.length === 0 && disabledProviders.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t(
              "settings.providers.empty",
              "No providers available. Install a provider plugin in Settings → Plugins.",
            )}
          </p>
        ) : (
          <SortableSettingsRowList
            ids={ids}
            disabled={disabled}
            onReorder={handleReorder}
          >
            {providers.map((provider, index) => (
              <SortableProviderRow
                key={provider.id}
                disabled={controlsDisabled}
                onDisable={() =>
                  setEnabled.mutate({ providerId: provider.id, enabled: false })
                }
                generalSettings={generalSettings}
                index={index}
                onGeneralSettingsChange={onGeneralSettingsChange}
                provider={provider}
              />
            ))}
            {disabledProviders.map((provider) => (
              <SettingsRow key={provider.id} className="text-muted-foreground">
                <span className="-ml-2 w-7 shrink-0" aria-hidden="true" />
                <span className="shrink-0 opacity-60 grayscale">
                  <ProviderRowIcon provider={provider.info ?? provider} />
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">
                  {provider.displayName}
                </span>
                <SettingsBadge>
                  {t("settings.providers.disabledBadge", "Disabled")}
                </SettingsBadge>
                <ProviderActionsMenu
                  provider={provider}
                  enabled={false}
                  isDefault={false}
                  disabled={controlsDisabled}
                  onToggle={() =>
                    setEnabled.mutate({
                      providerId: provider.id,
                      enabled: true,
                    })
                  }
                  onMakeDefault={null}
                />
              </SettingsRow>
            ))}
          </SortableSettingsRowList>
        )}
      </SettingsSection>
      <SettingsSection
        title={t("settings.providers.configTitle", "Configuration")}
      >
        <div className="space-y-5">
          <SettingsWithControl
            label={fastTierLabel}
            description={t(
              "settings.providers.fastTier.description",
              "Turn this off to use the default service tier for all new turns, including those from queued messages and automations.",
            )}
          >
            <Switch
              checked={generalSettings.allowFastServiceTier}
              disabled={disabled}
              onCheckedChange={(enabled) =>
                void onGeneralSettingsChange({
                  allowFastServiceTier: enabled,
                })
              }
              aria-label={fastTierLabel}
            />
          </SettingsWithControl>
          <SettingsWithControl
            label={idleTimeoutSettingLabel}
            description={t(
              "settings.providers.idleTimeout.description",
              "Stop agents that have been idle this long to free memory. Threads keep their history and pick up on your next message. Checked every 5 minutes.",
            )}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={SETTINGS_DROPDOWN_TRIGGER_CLASS}
                  disabled={disabled}
                  aria-label={idleTimeoutSettingLabel}
                >
                  {idleTimeoutLabel(
                    generalSettings.idleProviderSessionTimeoutMinutes,
                    t,
                    tp,
                  )}
                  <Icon
                    name="ChevronDown"
                    className="size-3.5 text-muted-foreground"
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className={SETTINGS_DROPDOWN_CONTENT_CLASS}
              >
                {IDLE_PROVIDER_SESSION_TIMEOUT_MINUTES.map((minutes) => (
                  <DropdownMenuItem
                    key={minutes}
                    onSelect={() =>
                      void onGeneralSettingsChange({
                        idleProviderSessionTimeoutMinutes: minutes,
                      })
                    }
                  >
                    {idleTimeoutLabel(minutes, t, tp)}
                    {minutes ===
                    defaultAppSettings.idleProviderSessionTimeoutMinutes
                      ? t(
                          "settings.providers.idleTimeout.defaultSuffix",
                          " (default)",
                        )
                      : null}
                    <Icon
                      name="Check"
                      className={cn(
                        "ml-auto",
                        minutes !==
                          generalSettings.idleProviderSessionTimeoutMinutes &&
                          "opacity-0",
                        COARSE_POINTER_ICON_SIZE_CLASS,
                      )}
                    />
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </SettingsWithControl>
        </div>
        {providers.length === 0 ? null : (
          <div className="mt-4 space-y-3 border-t border-border pt-4">
            <div>
              <h3 className="text-sm font-medium text-foreground">
                {t(
                  "settings.providers.collapseTitle",
                  "Collapse finished turns",
                )}
              </h3>
              <p className="mt-0.5 text-xs leading-snug text-subtle-foreground/75">
                {t(
                  "settings.providers.collapseDescription",
                  "When a turn finishes, fold its work into one Worked for row and keep the final answer visible. Turn off collapsing to keep every step of a finished turn visible.",
                )}
              </p>
            </div>
            <SettingsRowList>
              {providers.map((provider) => (
                <CompletedTurnDisplayRow
                  key={provider.id}
                  disabled={disabled}
                  generalSettings={generalSettings}
                  onGeneralSettingsChange={onGeneralSettingsChange}
                  provider={provider}
                />
              ))}
            </SettingsRowList>
          </div>
        )}
      </SettingsSection>
    </>
  );
}
