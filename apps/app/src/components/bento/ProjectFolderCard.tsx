import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
} from "react";
import { useAtom } from "jotai";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bb/shared-ui/popover";
import { cn } from "@bb/shared-ui/lib/utils";
import {
  bentoProjectFolderSkinsAtom,
  compressFolderImageFile,
  DEFAULT_FOLDER_PRESET_ID,
  FOLDER_EMBLEM_OPTIONS,
  PROJECT_FOLDER_PRESETS,
  resolveFolderPreset,
  type ProjectFolderSkin,
} from "@/lib/bento/project-folder-skins";

export interface ProjectFolderCardProps {
  projectId: string;
  name: string;
  threadCount: number;
  hasPending?: boolean;
  hasRuntime?: boolean;
  isFavorite?: boolean;
  compact?: boolean;
  editable?: boolean;
  onOpen: () => void;
  onToggleFavorite?: () => void;
}

const BACK_SILHOUETTE_PATH =
  "M 0 0.16 C 0 0.08 0.03 0.04 0.08 0.04 L 0.35 0.04 C 0.40 0.04 0.43 0.07 0.47 0.13 L 0.49 0.16 L 0.94 0.16 C 0.98 0.16 1 0.19 1 0.25 L 1 0.90 C 1 0.96 0.97 0.99 0.92 0.99 L 0.08 0.99 C 0.03 0.99 0 0.96 0 0.90 Z";

const FRONT_FLAP_PATH =
  "M 0 0.27 C 0 0.21 0.03 0.19 0.08 0.19 L 0.92 0.19 C 0.97 0.19 1 0.21 1 0.27 L 1 0.90 C 1 0.96 0.97 0.99 0.92 0.99 L 0.08 0.99 C 0.03 0.99 0 0.96 0 0.90 Z";

function ProjectFolderSkinPopover({
  projectId,
  projectName,
  skin,
  isFavorite,
  open,
  onOpenChange,
  onUpdateSkin,
  onToggleFavorite,
}: {
  projectId: string;
  projectName: string;
  skin: ProjectFolderSkin | undefined;
  isFavorite: boolean;
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
  onUpdateSkin: (updater: (current: ProjectFolderSkin | undefined) => ProjectFolderSkin | undefined) => void;
  onToggleFavorite?: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const activePresetId = skin?.presetId ?? DEFAULT_FOLDER_PRESET_ID;
  const hasCustomImage = Boolean(skin?.customImageUrl);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError(null);
    setIsUploading(true);
    try {
      const dataUrl = await compressFolderImageFile(file);
      onUpdateSkin((current) => ({
        ...current,
        customImageUrl: dataUrl,
      }));
    } catch (error) {
      setUploadError(
        error instanceof Error
          ? error.message
          : "Не удалось обработать изображение",
      );
    }
    setIsUploading(false);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid={`bento-project-skin-trigger-${projectId}`}
          aria-label={`Настроить папку ${projectName}`}
          onClick={(event) => {
            event.stopPropagation();
          }}
          className={cn(
            "bb-bento-pressable inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-black/55 text-white/85 backdrop-blur-sm transition-opacity hover:bg-black/75 hover:text-white",
            open
              ? "opacity-100"
              : "opacity-0 group-hover/folder:opacity-100 focus-visible:opacity-100",
          )}
        >
          <Icon name="Palette" className="size-3" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={6}
        mobileTitle={`Оформление · ${projectName}`}
        className="bb-bento-popover w-72 p-3"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="bb-bento-kicker">Материал папки</span>
            {onToggleFavorite ? (
              <button
                type="button"
                data-testid={`bento-folder-popover-star-${projectId}`}
                aria-pressed={isFavorite}
                onClick={onToggleFavorite}
                className={cn(
                  "bb-bento-pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors",
                  isFavorite
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-state-hover hover:text-foreground",
                )}
              >
                <Icon name="Star" className="size-3" aria-hidden="true" />
                <span>{isFavorite ? "В избранном" : "В избранное"}</span>
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {PROJECT_FOLDER_PRESETS.map((preset) => {
              const selected = !hasCustomImage && activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-label={preset.label}
                  aria-pressed={selected}
                  data-testid={`bento-folder-preset-${preset.id}`}
                  onClick={() => {
                    setUploadError(null);
                    onUpdateSkin((current) => ({
                      ...current,
                      presetId: preset.id,
                      customImageUrl: undefined,
                    }));
                  }}
                  style={{ backgroundColor: preset.swatchColor }}
                  className={cn(
                    "bb-bento-pressable relative flex size-7 cursor-pointer items-center justify-center rounded-md border transition-colors",
                    selected
                      ? "border-primary ring-1 ring-primary"
                      : "border-white/15 hover:border-white/40",
                  )}
                >
                  {selected ? (
                    <Icon
                      name="Check"
                      className="size-3.5 text-white drop-shadow"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5 border-t border-border/50 pt-2.5">
            <span className="bb-bento-kicker block">Своя текстура / фото</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              data-testid={`bento-folder-file-input-${projectId}`}
              onChange={(event) => void handleFileChange(event)}
              className="sr-only"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isUploading}
                data-testid={`bento-folder-upload-btn-${projectId}`}
                onClick={() => fileInputRef.current?.click()}
                className="bb-bento-pressable inline-flex h-7 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-background/60 px-2.5 text-[11.5px] font-medium text-foreground hover:bg-state-hover disabled:opacity-60"
              >
                <Icon
                  name={isUploading ? "Spinner" : "FolderPlus"}
                  className={cn("size-3.5", isUploading && "animate-spin")}
                  aria-hidden="true"
                />
                <span>{hasCustomImage ? "Заменить фото" : "Загрузить фото"}</span>
              </button>
              {hasCustomImage ? (
                <button
                  type="button"
                  data-testid={`bento-folder-clear-image-${projectId}`}
                  aria-label="Сбросить фото"
                  onClick={() =>
                    onUpdateSkin((current) =>
                      current
                        ? { ...current, customImageUrl: undefined }
                        : undefined,
                    )
                  }
                  className="bb-bento-pressable inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-border bg-background/60 text-muted-foreground hover:bg-state-hover hover:text-foreground"
                >
                  <Icon name="X" className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            {uploadError ? (
              <p role="alert" className="text-[11px] text-destructive-text">
                {uploadError}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5 border-t border-border/50 pt-2.5">
            <div className="flex items-center justify-between">
              <span className="bb-bento-kicker">Эмблема</span>
              {skin?.emblemIcon ? (
                <button
                  type="button"
                  data-testid={`bento-folder-clear-emblem-${projectId}`}
                  onClick={() =>
                    onUpdateSkin((current) =>
                      current ? { ...current, emblemIcon: undefined } : undefined,
                    )
                  }
                  className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Убрать
                </button>
              ) : null}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {FOLDER_EMBLEM_OPTIONS.map((option) => {
                const selected = skin?.emblemIcon === option.icon;
                return (
                  <button
                    key={option.icon}
                    type="button"
                    aria-label={option.label}
                    aria-pressed={selected}
                    data-testid={`bento-folder-emblem-${option.icon}`}
                    onClick={() =>
                      onUpdateSkin((current) => ({
                        ...current,
                        emblemIcon: selected ? undefined : option.icon,
                      }))
                    }
                    className={cn(
                      "bb-bento-pressable flex h-7 cursor-pointer items-center justify-center rounded-md border text-foreground transition-colors",
                      selected
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border/70 bg-background/50 text-muted-foreground hover:bg-state-hover hover:text-foreground",
                    )}
                  >
                    <Icon name={option.icon} className="size-3.5" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function ProjectFolderCard({
  projectId,
  name,
  threadCount,
  hasPending = false,
  hasRuntime = false,
  isFavorite = false,
  compact = false,
  editable = true,
  onOpen,
  onToggleFavorite,
}: ProjectFolderCardProps) {
  const [skins, setSkins] = useAtom(bentoProjectFolderSkinsAtom);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "");
  const backClipId = `bb-folder-back-${uid}`;
  const frontClipId = `bb-folder-front-${uid}`;

  const skin = skins[projectId];
  const preset = resolveFolderPreset(skin?.presetId);

  const handleUpdateSkin = (
    updater: (
      current: ProjectFolderSkin | undefined,
    ) => ProjectFolderSkin | undefined,
  ) => {
    setSkins((current) => {
      const nextSkin = updater(current[projectId]);
      const next = { ...current };
      if (
        !nextSkin ||
        (!nextSkin.presetId && !nextSkin.customImageUrl && !nextSkin.emblemIcon)
      ) {
        delete next[projectId];
      } else {
        next[projectId] = nextSkin;
      }
      return next;
    });
  };

  const frontFaceStyle: CSSProperties = skin?.customImageUrl
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(0,0,0,0.22) 100%), url("${skin.customImageUrl}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : preset.frontStyle;

  const backTabStyle: CSSProperties = skin?.customImageUrl
    ? {
        backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.58) 100%), url("${skin.customImageUrl}")`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }
    : {
        backgroundColor: preset.backColor,
      };

  const emblemColor = skin?.customImageUrl
    ? "rgba(255, 255, 255, 0.9)"
    : preset.emblemColor;

  return (
    <div
      data-testid={`bento-project-card-${projectId}`}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (isNonImeKey(event, "Enter") || isNonImeKey(event, " ")) {
          event.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "bb-bento-folder-card group/folder relative flex min-w-0 cursor-pointer flex-col items-center select-none focus:outline-none",
        compact ? "gap-1.5" : "gap-2",
      )}
    >
      <svg
        width="0"
        height="0"
        aria-hidden="true"
        className="pointer-events-none absolute overflow-hidden"
      >
        <defs>
          <clipPath id={backClipId} clipPathUnits="objectBoundingBox">
            <path d={BACK_SILHOUETTE_PATH} />
          </clipPath>
          <clipPath id={frontClipId} clipPathUnits="objectBoundingBox">
            <path d={FRONT_FLAP_PATH} />
          </clipPath>
        </defs>
      </svg>

      <div
        className={cn(
          "bb-bento-folder-visual relative w-full",
          compact ? "max-w-[118px]" : "max-w-[148px]",
        )}
        style={{ aspectRatio: "5 / 4" }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            ...backTabStyle,
            clipPath: `url(#${backClipId})`,
            WebkitClipPath: `url(#${backClipId})`,
          }}
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[17%] h-[4%]"
          style={{
            background:
              "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.42) 100%)",
          }}
        />

        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            ...frontFaceStyle,
            clipPath: `url(#${frontClipId})`,
            WebkitClipPath: `url(#${frontClipId})`,
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(0,0,0,0.3)",
          }}
        >
          <div
            className="pointer-events-none absolute inset-x-[2%] top-[19.2%] h-px"
            style={{ backgroundColor: "rgba(255, 255, 255, 0.22)" }}
          />
        </div>

        {skin?.emblemIcon ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center pt-[18%]"
          >
            <Icon
              name={skin.emblemIcon}
              className={cn(
                compact ? "size-5" : "size-6",
                "drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]",
              )}
              style={{ color: emblemColor }}
            />
          </div>
        ) : null}

        <div
          data-testid={`bento-project-dot-${projectId}`}
          className="pointer-events-none absolute top-[22%] right-1.5 z-10 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/55 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white/95 backdrop-blur-sm"
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 rounded-full",
              hasPending
                ? "bg-primary"
                : hasRuntime
                  ? "bg-success"
                  : "bg-white/40",
            )}
          />
          <span>{threadCount}</span>
        </div>

        {editable && onToggleFavorite ? (
          <button
            type="button"
            data-testid={`bento-project-star-${projectId}`}
            aria-pressed={isFavorite}
            aria-label={
              isFavorite
                ? `Убрать ${name} из избранного`
                : `Добавить ${name} в избранное`
            }
            onClick={(event) => {
              event.stopPropagation();
              onToggleFavorite();
            }}
            className={cn(
              "bb-bento-pressable absolute bottom-1.5 left-1.5 z-10 inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-white/15 bg-black/55 backdrop-blur-sm transition-opacity hover:bg-black/75",
              isFavorite
                ? "text-primary opacity-100"
                : "text-white/80 opacity-0 group-hover/folder:opacity-100 focus-visible:opacity-100",
            )}
          >
            <Icon name="Star" className="size-3" aria-hidden="true" />
          </button>
        ) : null}

        {editable ? (
          <div className="absolute right-1.5 bottom-1.5 z-10">
            <ProjectFolderSkinPopover
              projectId={projectId}
              projectName={name}
              skin={skin}
              isFavorite={isFavorite}
              open={popoverOpen}
              onOpenChange={setPopoverOpen}
              onUpdateSkin={handleUpdateSkin}
              onToggleFavorite={onToggleFavorite}
            />
          </div>
        ) : null}
      </div>

      <span
        title={name}
        className="w-full truncate text-center text-[12.5px] font-medium text-foreground"
      >
        {name}
      </span>
    </div>
  );
}
