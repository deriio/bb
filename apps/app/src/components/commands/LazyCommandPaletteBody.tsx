import { useIsCompactViewport } from "@bb/shared-ui/hooks/use-compact-viewport";
import { useTranslation } from "@bb/i18n/react";
import { useId } from "react";
import { Skeleton } from "@bb/shared-ui/skeleton";
import { cn } from "@bb/shared-ui/lib/utils";
import { defineSplit, SplitLoadFailure } from "@/lib/define-split";
import type { CommandPaletteBodyProps } from "./CommandPaletteBody";
import {
  getCommandPaletteInput,
  PALETTE_INPUT_CLASS,
  PaletteInputBand,
} from "./PaletteInputBand";

const SKELETON_ROW_WIDTHS = [
  "w-1/3",
  "w-2/5",
  "w-1/4",
  "w-1/3",
  "w-1/2",
  "w-2/5",
  "w-1/4",
  "w-1/3",
  "w-2/5",
  "w-1/4",
  "w-1/2",
  "w-1/3",
];

function CommandPaletteBodyPlaceholder({
  query,
  onQueryChange,
  retry,
}: CommandPaletteBodyProps & { retry?: () => void }) {
  const { t } = useTranslation();
  const descriptionId = useId();
  const isCompact = useIsCompactViewport();
  const paletteInput = getCommandPaletteInput();
  return (
    <>
      <PaletteInputBand>
        <input
          autoFocus
          aria-label={paletteInput.label}
          aria-describedby={descriptionId}
          autoComplete="off"
          spellCheck={false}
          className={cn(PALETTE_INPUT_CLASS, isCompact && "text-base")}
          placeholder={paletteInput.placeholder}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
        />
        <span id={descriptionId} className="sr-only">
          {paletteInput.description}
        </span>
      </PaletteInputBand>
      <div className="min-h-0 overflow-hidden rounded-b-[inherit] bg-background">
        {retry ? (
          <SplitLoadFailure retry={retry} />
        ) : (
          <div
            role="status"
            aria-label={t(
              "commands.palette.loadingCommands",
              "Loading commands",
            )}
            className="h-[min(24rem,50dvh)] overflow-hidden p-1"
          >
            {SKELETON_ROW_WIDTHS.map((width, index) => (
              <div key={index} className="flex h-8 items-center px-2">
                <Skeleton className={cn("h-3 rounded-sm", width)} />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export const LazyCommandPaletteBody = defineSplit<CommandPaletteBodyProps>({
  id: "command-palette-body",
  load: () =>
    import("./CommandPaletteBody").then((module) => module.CommandPaletteBody),
  loading: CommandPaletteBodyPlaceholder,
  error: CommandPaletteBodyPlaceholder,
  tier: "preload",
});
