import { useRef, useState, type ChangeEvent } from "react";
import { useAtom } from "jotai";
import {
  BENTO_MEDIA_DATA_URL_MAX_LENGTH,
  isSafeBentoMediaUrl,
} from "@bb/domain/bento";
import { Icon } from "@bb/shared-ui/icon";
import "@bb/shared-ui/icon-extended";
import { isNonImeKey } from "@bb/shared-ui/lib/ime-keyboard";
import { cn } from "@bb/shared-ui/lib/utils";
import { compressFolderImageFile } from "@/lib/bento/project-folder-skins";
import {
  createLastKnownLocalStorageStore,
  createMigratingLegacyStore,
} from "@/lib/bento/stage-atoms";
import { sdk } from "@/lib/sdk";
import { createSyncedPreferenceAtom } from "@/lib/ui-preferences/synced-preference-atom";

export type BentoMediaFitPosition = "center" | "top" | "bottom";

export interface BentoMediaCoverConfig {
  url: string;
  mediaKind: "image" | "video";
  objectPosition?: BentoMediaFitPosition;
}

function parseBentoMediaCoversMap(
  raw: unknown,
): Record<string, BentoMediaCoverConfig> | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const result: Record<string, BentoMediaCoverConfig> = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (!key || typeof entry !== "object" || entry === null) continue;
    const candidate = entry as {
      url?: unknown;
      mediaKind?: unknown;
      objectPosition?: unknown;
    };
    if (
      typeof candidate.url !== "string" ||
      !isSafeBentoMediaUrl(candidate.url, { allowExternalHttp: true })
    ) {
      continue;
    }
    result[key] = {
      url: candidate.url,
      mediaKind: candidate.mediaKind === "video" ? "video" : "image",
      ...(candidate.objectPosition === "center" ||
      candidate.objectPosition === "top" ||
      candidate.objectPosition === "bottom"
        ? { objectPosition: candidate.objectPosition }
        : {}),
    };
  }
  return result;
}

export const bentoMediaCoversAtom = createSyncedPreferenceAtom(
  "bento.mediaCovers",
  createLastKnownLocalStorageStore<Record<string, BentoMediaCoverConfig>>(
    "bb.bento.mediaCovers.v1",
    parseBentoMediaCoversMap,
  ),
  createMigratingLegacyStore<Record<string, BentoMediaCoverConfig>>(
    "bb.bento.mediaCovers.v1",
    parseBentoMediaCoversMap,
  ),
);

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Не удалось прочитать файл"));
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error("Не удалось прочитать файл"));
    reader.readAsDataURL(file);
  });
}

async function uploadBentoMediaFile(
  file: File,
): Promise<{ url: string; mediaKind: "image" | "video" }> {
  const isVideo = file.type.startsWith("video/");
  const isGif = file.type === "image/gif";
  const dataUrl = await readFileAsDataUrl(file);
  try {
    const { url } = await sdk.theme.uploadBackground({
      themeId: "bento-media",
      dataUrl,
    });
    return { url, mediaKind: isVideo ? "video" : "image" };
  } catch {
    if (isVideo) {
      throw new Error("Не удалось загрузить видео на сервер");
    }
    const fallbackUrl = isGif ? dataUrl : await compressFolderImageFile(file);
    if (
      fallbackUrl.length > BENTO_MEDIA_DATA_URL_MAX_LENGTH ||
      !isSafeBentoMediaUrl(fallbackUrl, { allowExternalHttp: true })
    ) {
      throw new Error(
        "Файл слишком большой для локального фоллбека (>128 KB). Попробуйте другой файл или ссылку.",
      );
    }
    return { url: fallbackUrl, mediaKind: "image" };
  }
}

function inferMediaKindFromUrl(url: string): "image" | "video" {
  const clean = url.split("?")[0]?.toLowerCase() ?? "";
  if (
    clean.endsWith(".mp4") ||
    clean.endsWith(".webm") ||
    clean.endsWith(".mov") ||
    clean.endsWith(".m4v")
  ) {
    return "video";
  }
  return "image";
}

function nextPosition(current: BentoMediaFitPosition | undefined): BentoMediaFitPosition {
  if (current === "top") return "bottom";
  if (current === "bottom") return "center";
  return "top";
}

function positionLabel(pos: BentoMediaFitPosition | undefined): string {
  if (pos === "top") return "Верх";
  if (pos === "bottom") return "Низ";
  return "Центр";
}

export interface BentoMediaCoverWidgetProps {
  storageKey: string;
  isEditMode: boolean;
}

export function BentoMediaCoverWidget({
  storageKey,
  isEditMode,
}: BentoMediaCoverWidgetProps) {
  const [covers, setCovers] = useAtom(bentoMediaCoversAtom);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const cover = covers[storageKey];
  const safeCover =
    cover && isSafeBentoMediaUrl(cover.url, { allowExternalHttp: true })
      ? cover
      : undefined;
  const objectPositionClass =
    safeCover?.objectPosition === "top"
      ? "object-top"
      : safeCover?.objectPosition === "bottom"
        ? "object-bottom"
        : "object-center";

  const saveCover = (next: BentoMediaCoverConfig | null) => {
    setCovers((current) => {
      const updated = { ...current };
      if (next === null) {
        delete updated[storageKey];
      } else {
        updated[storageKey] = next;
      }
      return updated;
    });
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const currentPosition = safeCover?.objectPosition ?? "center";
    setIsUploading(true);
    setErrorMessage(null);

    try {
      const uploaded = await uploadBentoMediaFile(file);
      saveCover({
        url: uploaded.url,
        mediaKind: uploaded.mediaKind,
        objectPosition: currentPosition,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Не удалось загрузить медиа",
      );
    }
    setIsUploading(false);
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    if (!isSafeBentoMediaUrl(trimmed, { allowExternalHttp: true })) {
      setErrorMessage(
        "Укажите https://, http://, путь /api/v1/settings/themes/... или растровый data:image/...",
      );
      return;
    }
    setErrorMessage(null);
    saveCover({
      url: trimmed,
      mediaKind: inferMediaKindFromUrl(trimmed),
      objectPosition: safeCover?.objectPosition ?? "center",
    });
    setUrlDraft("");
    setShowUrlInput(false);
  };

  return (
    <div
      data-testid={`bento-media-cover-${storageKey}`}
      className="relative flex h-full w-full flex-1 overflow-hidden"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/mp4,video/webm,video/quicktime"
        data-testid={`bento-media-file-input-${storageKey}`}
        onChange={(event) => void handleFileChange(event)}
        className="sr-only"
      />

      {safeCover ? (
        safeCover.mediaKind === "video" ? (
          <video
            src={safeCover.url}
            autoPlay
            loop
            muted
            playsInline
            className={cn("h-full w-full object-cover", objectPositionClass)}
          />
        ) : (
          <img
            src={safeCover.url}
            alt="Обложка"
            draggable={false}
            className={cn("h-full w-full object-cover", objectPositionClass)}
          />
        )
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-[var(--bb-bento-tile-radius)] border border-dashed border-border/70 bg-surface-raised/40 p-4 text-center">
          <Icon
            name="Image"
            className="size-5 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-foreground">
            Обложка · фото, GIF или видео
          </p>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              disabled={isUploading}
              data-testid={`bento-media-upload-btn-${storageKey}`}
              onClick={() => fileInputRef.current?.click()}
              className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              <Icon
                name={isUploading ? "Spinner" : "Plus"}
                className={cn("size-3.5", isUploading && "animate-spin")}
                aria-hidden="true"
              />
              <span>{isUploading ? "Загрузка..." : "Загрузить"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowUrlInput((current) => !current)}
              className="bb-bento-pressable inline-flex h-7 cursor-pointer items-center rounded-md border border-border bg-background/60 px-2 text-xs font-medium text-foreground hover:bg-state-hover"
            >
              По ссылке
            </button>
          </div>
          {showUrlInput ? (
            <div className="mt-1 flex w-full max-w-xs items-center gap-1">
              <input
                type="url"
                value={urlDraft}
                onChange={(event) => setUrlDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (isNonImeKey(event, "Enter")) {
                    event.preventDefault();
                    handleApplyUrl();
                  }
                }}
                placeholder="https://... (png, gif, mp4)"
                className="h-7 min-w-0 flex-1 rounded-md border border-border bg-background/80 px-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="bb-bento-pressable inline-flex h-7 shrink-0 cursor-pointer items-center rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground"
              >
                ОК
              </button>
            </div>
          ) : null}
          {errorMessage ? (
            <p role="alert" className="text-[11px] text-destructive-text">
              {errorMessage}
            </p>
          ) : null}
        </div>
      )}

      {safeCover && isEditMode ? (
        <div
          onPointerDown={(event) => event.stopPropagation()}
          className="absolute right-2 bottom-2 left-2 z-15 flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-white/15 bg-black/65 px-2 py-1.5 text-white backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              disabled={isUploading}
              data-testid={`bento-media-replace-btn-${storageKey}`}
              onClick={() => fileInputRef.current?.click()}
              className="bb-bento-pressable inline-flex h-6 cursor-pointer items-center gap-1 rounded-md bg-white/15 px-2 text-[11px] font-medium hover:bg-white/25"
            >
              <Icon
                name={isUploading ? "Spinner" : "Image"}
                className={cn("size-3", isUploading && "animate-spin")}
                aria-hidden="true"
              />
              <span>Заменить</span>
            </button>
            <button
              type="button"
              onClick={() => setShowUrlInput((current) => !current)}
              className="bb-bento-pressable inline-flex h-6 cursor-pointer items-center rounded-md bg-white/10 px-2 text-[11px] font-medium hover:bg-white/20"
            >
              URL
            </button>
            <button
              type="button"
              onClick={() =>
                saveCover({
                  ...safeCover,
                  objectPosition: nextPosition(safeCover.objectPosition),
                })
              }
              className="bb-bento-pressable inline-flex h-6 cursor-pointer items-center rounded-md bg-white/10 px-2 text-[11px] font-medium hover:bg-white/20"
            >
              {positionLabel(safeCover.objectPosition)}
            </button>
          </div>
          <button
            type="button"
            aria-label="Очистить обложку"
            onClick={() => saveCover(null)}
            className="bb-bento-pressable inline-flex size-6 cursor-pointer items-center justify-center rounded-md bg-white/10 text-white/85 hover:bg-destructive/80 hover:text-white"
          >
            <Icon name="X" className="size-3" aria-hidden="true" />
          </button>

          {showUrlInput ? (
            <div className="flex w-full items-center gap-1 pt-1">
              <input
                type="url"
                value={urlDraft}
                onChange={(event) => setUrlDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (isNonImeKey(event, "Enter")) {
                    event.preventDefault();
                    handleApplyUrl();
                  }
                }}
                placeholder="https://... (png, gif, mp4)"
                className="h-6 min-w-0 flex-1 rounded bg-black/60 px-2 text-[11px] text-white placeholder:text-white/50 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="bb-bento-pressable inline-flex h-6 shrink-0 cursor-pointer items-center rounded bg-primary px-2 text-[11px] font-medium text-primary-foreground"
              >
                ОК
              </button>
            </div>
          ) : null}
          {errorMessage ? (
            <p role="alert" className="w-full text-[11px] text-red-300">
              {errorMessage}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
