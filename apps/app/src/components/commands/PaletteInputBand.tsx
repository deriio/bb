import { t } from "@bb/i18n";
import type { ReactNode } from "react";

export const PALETTE_INPUT_CLASS =
  "min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle-foreground placeholder:font-light placeholder:opacity-70";

export function PaletteInputBand({ children }: { children: ReactNode }) {
  return (
    <div
      className="rounded-t-[inherit] border-b border-border bg-background px-3 py-1"
      data-palette-input-band
    >
      <div className="flex h-10 items-center gap-2" data-palette-input-frame>
        {children}
      </div>
    </div>
  );
}

export function getCommandPaletteInput() {
  return {
    label: t("commands.palette.inputLabel", "Search commands"),
    description: t(
      "commands.palette.inputDescription",
      "Use Escape to close the command palette.",
    ),
    placeholder: t("commands.palette.inputPlaceholder", "Search commands…"),
  };
}
