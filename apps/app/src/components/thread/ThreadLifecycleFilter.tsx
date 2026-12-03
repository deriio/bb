import { t } from "@bb/i18n";
import { useTranslation } from "@bb/i18n/react";
import { Icon } from "@bb/shared-ui/icon";
import {
  normalizeThreadLifecycleFilter,
  type ThreadArchiveFilter,
} from "@/lib/thread-lifecycle-filter";
import { DropdownMenuItem } from "@bb/shared-ui/dropdown-menu";

function getThreadLifecycleOptions(): readonly {
  value: ThreadArchiveFilter;
  label: string;
}[] {
  return [
    { value: "active", label: t("thread.filter.active", "Active") },
    { value: "archived", label: t("thread.filter.archived", "Archived") },
  ];
}

export const THREAD_LIFECYCLE_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
] as const satisfies readonly { value: ThreadArchiveFilter; label: string }[];

interface ThreadLifecycleFilterProps {
  value: readonly ThreadArchiveFilter[];
  onChange: (value: ThreadArchiveFilter[]) => void;
}

export function ThreadLifecycleFilterItems({
  value: savedValue,
  onChange,
}: ThreadLifecycleFilterProps) {
  const { t } = useTranslation();
  const options = getThreadLifecycleOptions();
  const value = normalizeThreadLifecycleFilter(savedValue);
  return (
    <>
      {options.map((option) => {
        const checked = value.includes(option.value);
        const required = checked && value.length === 1;
        return (
          <DropdownMenuItem
            key={option.value}
            role="menuitemcheckbox"
            aria-checked={checked}
            title={
              required
                ? t(
                    "thread.filter.keepOne",
                    "Keep at least one filter selected",
                  )
                : undefined
            }
            onSelect={(event) => {
              event.preventDefault();
              if (required) return;
              onChange(
                options.flatMap((candidate) =>
                  (
                    candidate.value === option.value
                      ? !checked
                      : value.includes(candidate.value)
                  )
                    ? [candidate.value]
                    : [],
                ),
              );
            }}
          >
            {option.label}
            <span className="ml-auto inline-flex size-4 items-center justify-center">
              {checked && <Icon name="Check" className="size-4" />}
            </span>
          </DropdownMenuItem>
        );
      })}
    </>
  );
}

export function threadLifecycleFilterLabel(
  savedValue: readonly ThreadArchiveFilter[],
): string {
  const options = getThreadLifecycleOptions();
  const value = normalizeThreadLifecycleFilter(savedValue);
  return value.length === options.length
    ? t("thread.filter.all", "All")
    : options
        .filter((option) => value.includes(option.value))
        .map((option) => option.label)
        .join(", ");
}
