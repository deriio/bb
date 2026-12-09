import type { CSSProperties } from "react";
import { isSafeBentoMediaUrl } from "@bb/domain/bento";
import {
  createLastKnownLocalStorageStore,
  createMigratingLegacyStore,
} from "@/lib/bento/stage-atoms";
import { createSyncedPreferenceAtom } from "@/lib/ui-preferences/synced-preference-atom";

export interface ProjectFolderSkin {
  presetId?: string;
  customImageUrl?: string;
  emblemIcon?: string;
}

export type ProjectFolderPresetId =
  | "obsidian"
  | "leather"
  | "burgundy"
  | "titanium"
  | "sand"
  | "cobalt"
  | "forest";

export interface ProjectFolderPreset {
  id: ProjectFolderPresetId;
  label: string;
  backColor: string;
  swatchColor: string;
  emblemColor: string;
  frontStyle: CSSProperties;
}

function svgDataUri(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}")`;
}

const CARBON_WEAVE_PATTERN = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8"><rect width="8" height="8" fill="none"/><path d="M0 0h4v4H0zm4 4h4v4H4z" fill="rgba(255,255,255,0.045)"/><path d="M4 0h4v4H4zM0 4h4v4H0z" fill="rgba(0,0,0,0.18)"/></svg>',
);

const LEATHER_GRAIN_PATTERN = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.08 0"/></filter><rect width="120" height="120" filter="url(#g)"/></svg>',
);

const BRUSHED_METAL_PATTERN = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="12" viewBox="0 0 160 12"><line x1="0" y1="1.5" x2="160" y2="1.5" stroke="rgba(255,255,255,0.08)" stroke-width="0.7"/><line x1="0" y1="4.5" x2="160" y2="4.5" stroke="rgba(0,0,0,0.12)" stroke-width="0.6"/><line x1="0" y1="8.5" x2="160" y2="8.5" stroke="rgba(255,255,255,0.06)" stroke-width="0.6"/><line x1="0" y1="11" x2="160" y2="11" stroke="rgba(0,0,0,0.09)" stroke-width="0.6"/></svg>',
);

const SUEDE_NAP_PATTERN = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><filter id="s"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="14" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0.25 0 0 0 0 0.18 0 0 0 0 0.1 0 0 0 0.12 0"/></filter><rect width="96" height="96" filter="url(#s)"/></svg>',
);

const TWILL_WEAVE_PATTERN = svgDataUri(
  '<svg xmlns="http://www.w3.org/2000/svg" width="6" height="6" viewBox="0 0 6 6"><path d="M0 6L6 0M-1.5 1.5L1.5 -1.5M4.5 7.5L7.5 4.5" stroke="rgba(255,255,255,0.05)" stroke-width="1"/></svg>',
);

export const DEFAULT_FOLDER_PRESET_ID: ProjectFolderPresetId = "obsidian";

export const PROJECT_FOLDER_PRESETS: readonly ProjectFolderPreset[] = [
  {
    id: "obsidian",
    label: "Обсидиан",
    backColor: "#141518",
    swatchColor: "#1e2026",
    emblemColor: "rgba(255, 255, 255, 0.72)",
    frontStyle: {
      backgroundColor: "#1c1d22",
      backgroundImage: `linear-gradient(165deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.01) 42%, rgba(0,0,0,0.28) 100%), ${CARBON_WEAVE_PATTERN}`,
      backgroundSize: "100% 100%, 8px 8px",
    },
  },
  {
    id: "leather",
    label: "Чёрная кожа",
    backColor: "#111113",
    swatchColor: "#1c1b1d",
    emblemColor: "rgba(244, 240, 234, 0.72)",
    frontStyle: {
      backgroundColor: "#1a191b",
      backgroundImage: `radial-gradient(120% 90% at 24% 12%, rgba(255,255,255,0.09) 0%, rgba(0,0,0,0.24) 75%), ${LEATHER_GRAIN_PATTERN}`,
      backgroundSize: "100% 100%, 120px 120px",
    },
  },
  {
    id: "burgundy",
    label: "Бордо",
    backColor: "#331118",
    swatchColor: "#501c26",
    emblemColor: "rgba(255, 232, 232, 0.78)",
    frontStyle: {
      backgroundColor: "#4a1922",
      backgroundImage: `linear-gradient(165deg, rgba(255,215,215,0.12) 0%, rgba(0,0,0,0.26) 100%), ${LEATHER_GRAIN_PATTERN}`,
      backgroundSize: "100% 100%, 120px 120px",
    },
  },
  {
    id: "titanium",
    label: "Титан",
    backColor: "#3c4047",
    swatchColor: "#5c616a",
    emblemColor: "rgba(250, 251, 253, 0.84)",
    frontStyle: {
      backgroundColor: "#565b64",
      backgroundImage: `linear-gradient(155deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.03) 48%, rgba(0,0,0,0.22) 100%), ${BRUSHED_METAL_PATTERN}`,
      backgroundSize: "100% 100%, 160px 12px",
    },
  },
  {
    id: "sand",
    label: "Песок",
    backColor: "#7c6e5c",
    swatchColor: "#a89882",
    emblemColor: "rgba(38, 30, 21, 0.78)",
    frontStyle: {
      backgroundColor: "#a4947e",
      backgroundImage: `linear-gradient(165deg, rgba(255,248,236,0.22) 0%, rgba(0,0,0,0.14) 100%), ${SUEDE_NAP_PATTERN}`,
      backgroundSize: "100% 100%, 96px 96px",
    },
  },
  {
    id: "cobalt",
    label: "Кобальт",
    backColor: "#142038",
    swatchColor: "#1e3054",
    emblemColor: "rgba(226, 236, 255, 0.78)",
    frontStyle: {
      backgroundColor: "#1b2a4a",
      backgroundImage: `linear-gradient(165deg, rgba(186,210,255,0.13) 0%, rgba(0,0,0,0.26) 100%), ${TWILL_WEAVE_PATTERN}`,
      backgroundSize: "100% 100%, 6px 6px",
    },
  },
  {
    id: "forest",
    label: "Хвоя",
    backColor: "#13261f",
    swatchColor: "#1d382e",
    emblemColor: "rgba(224, 245, 234, 0.78)",
    frontStyle: {
      backgroundColor: "#1b342b",
      backgroundImage: `linear-gradient(165deg, rgba(210,245,226,0.11) 0%, rgba(0,0,0,0.25) 100%), ${LEATHER_GRAIN_PATTERN}`,
      backgroundSize: "100% 100%, 120px 120px",
    },
  },
] as const;

export const PROJECT_FOLDER_PRESET_BY_ID: ReadonlyMap<
  string,
  ProjectFolderPreset
> = new Map(PROJECT_FOLDER_PRESETS.map((preset) => [preset.id, preset]));

export interface FolderEmblemOption {
  icon: string;
  label: string;
}

export const FOLDER_EMBLEM_OPTIONS: readonly FolderEmblemOption[] = [
  { icon: "Code", label: "Код" },
  { icon: "Toolbox", label: "Дело" },
  { icon: "Zap", label: "Искра" },
  { icon: "Folder", label: "Папка" },
  { icon: "Terminal", label: "Терминал" },
  { icon: "FileText", label: "Документы" },
  { icon: "Bot", label: "Агент" },
  { icon: "Globe", label: "Веб" },
] as const;

export function resolveFolderPreset(presetId?: string): ProjectFolderPreset {
  if (presetId) {
    const matched = PROJECT_FOLDER_PRESET_BY_ID.get(presetId);
    if (matched) return matched;
  }
  return PROJECT_FOLDER_PRESETS[0]!;
}

export function normalizeProjectFolderSkin(raw: unknown): ProjectFolderSkin | null {
  if (typeof raw !== "object" || raw === null) return null;
  const candidate = raw as {
    presetId?: unknown;
    customImageUrl?: unknown;
    emblemIcon?: unknown;
  };
  const next: ProjectFolderSkin = {};
  if (
    typeof candidate.presetId === "string" &&
    PROJECT_FOLDER_PRESET_BY_ID.has(candidate.presetId)
  ) {
    next.presetId = candidate.presetId;
  }
  if (
    typeof candidate.customImageUrl === "string" &&
    isSafeBentoMediaUrl(candidate.customImageUrl, { allowExternalHttp: false })
  ) {
    next.customImageUrl = candidate.customImageUrl;
  }
  if (
    typeof candidate.emblemIcon === "string" &&
    candidate.emblemIcon.trim().length > 0
  ) {
    next.emblemIcon = candidate.emblemIcon.trim();
  }
  return Object.keys(next).length > 0 ? next : null;
}

export function normalizeProjectFolderSkinsMap(
  raw: unknown,
): Record<string, ProjectFolderSkin> {
  if (typeof raw !== "object" || raw === null) return {};
  const result: Record<string, ProjectFolderSkin> = {};
  for (const [projectId, value] of Object.entries(raw)) {
    if (typeof projectId !== "string" || projectId.length === 0) continue;
    const skin = normalizeProjectFolderSkin(value);
    if (skin) {
      result[projectId] = skin;
    }
  }
  return result;
}

function parseProjectFolderSkinsMap(
  raw: unknown,
): Record<string, ProjectFolderSkin> | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  return normalizeProjectFolderSkinsMap(raw);
}

export const bentoProjectFolderSkinsAtom = createSyncedPreferenceAtom(
  "bento.projectFolderSkins",
  createLastKnownLocalStorageStore<Record<string, ProjectFolderSkin>>(
    "bb.bento.projectFolderSkins.v1",
    parseProjectFolderSkinsMap,
  ),
  createMigratingLegacyStore<Record<string, ProjectFolderSkin>>(
    "bb.bento.projectFolderSkins.v1",
    parseProjectFolderSkinsMap,
  ),
);

export const FOLDER_IMAGE_MAX_EDGE = 320;
export const FOLDER_IMAGE_JPEG_QUALITY = 0.8;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Не удалось прочитать файл изображения"));
      }
    };
    reader.onerror = () => {
      reject(new Error("Ошибка чтения файла изображения"));
    };
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Не удалось декодировать изображение"));
    image.src = src;
  });
}

export function computeScaledFolderImageDimensions(
  width: number,
  height: number,
  maxEdge = FOLDER_IMAGE_MAX_EDGE,
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const largest = Math.max(safeW, safeH);
  if (largest <= maxEdge) {
    return { width: safeW, height: safeH };
  }
  const scale = maxEdge / largest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

export async function compressFolderImageFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Выберите файл изображения");
  }
  const sourceUrl = await readFileAsDataUrl(file);
  const image = await loadImageElement(sourceUrl);
  const naturalW = image.naturalWidth || image.width || FOLDER_IMAGE_MAX_EDGE;
  const naturalH = image.naturalHeight || image.height || FOLDER_IMAGE_MAX_EDGE;
  const target = computeScaledFolderImageDimensions(naturalW, naturalH);

  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas 2D контекст недоступен");
  }
  context.drawImage(image, 0, 0, target.width, target.height);
  return canvas.toDataURL("image/jpeg", FOLDER_IMAGE_JPEG_QUALITY);
}
