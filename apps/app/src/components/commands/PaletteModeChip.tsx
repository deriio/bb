import { useTranslation } from "@bb/i18n/react";
import { Icon } from "@bb/shared-ui/icon";
import { TabPill } from "@/components/ui/tab-pill";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";

export interface PaletteModeChipProps {
  clearLabel: string;
  icon: Parameters<typeof Icon>[0]["name"];
  label: string;
  onClear: () => void;
  hideShortcut?: boolean;
}

export function PaletteModeChip({
  clearLabel,
  icon,
  label,
  onClear,
  hideShortcut,
}: PaletteModeChipProps) {
  const { t } = useTranslation();
  return (
    <span
      data-palette-mode-chip
      onKeyDown={(event) => {
        if (!isNonImeKey(event, "Escape")) return;
        event.preventDefault();
        event.stopPropagation();
        onClear();
      }}
    >
      <TabPill
        ariaLabel={t("commands.modeChip.searchAriaLabel", "{label} search", {
          label,
        })}
        label={label}
        title={label}
        isActive
        onSelect={() => undefined}
        leadingVisual={<Icon name={icon} aria-hidden />}
        closeAction={{
          onClose: onClear,
          closeLabel: clearLabel,
          tooltip: hideShortcut
            ? clearLabel
            : t("commands.modeChip.tooltipWithEsc", "{clearLabel} (Esc)", {
                clearLabel,
              }),
        }}
      />
    </span>
  );
}
