import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  CUSTOM_THEME_CSS_MAX_LENGTH,
  customThemeNameSchema,
  defaultAppTheme,
  isBuiltInThemeId,
  resolveCodeTheme,
  type AppTheme,
  type FaviconColorPreference,
} from "@bb/domain";
import { readCustomThemeCodeTheme } from "./code-themes.js";

const THEME_DIR_NAME = "theme";
const THEME_CSS_FILE_NAME = "theme.css";

export function resolveThemeRootPath(dataDir: string): string {
  return join(dataDir, THEME_DIR_NAME);
}

export function resolveCustomThemeCssPath(
  themeRoot: string,
  name: string,
): string {
  return join(themeRoot, name, THEME_CSS_FILE_NAME);
}

export function listCustomThemeNames(themeRoot: string): string[] {
  let entries;
  try {
    entries = readdirSync(themeRoot, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => customThemeNameSchema.safeParse(name).success)
    .filter((name) => existsSync(resolveCustomThemeCssPath(themeRoot, name)))
    .sort((a, b) => a.localeCompare(b));
}

export function readCustomThemeCss(
  themeRoot: string,
  name: string,
): string | null {
  if (!customThemeNameSchema.safeParse(name).success) return null;
  let css: string;
  try {
    css = readFileSync(resolveCustomThemeCssPath(themeRoot, name), "utf8");
  } catch {
    return null;
  }
  if (css.length > CUSTOM_THEME_CSS_MAX_LENGTH) return null;
  return css;
}

export function resolveAppTheme(
  themeRoot: string,
  themeId: string,
  faviconColor: FaviconColorPreference,
): AppTheme {
  const declared = isBuiltInThemeId(themeId)
    ? null
    : readCustomThemeCodeTheme(themeRoot, themeId);
  const resolvedCodeTheme = resolveCodeTheme(declared, themeId);
  if (isBuiltInThemeId(themeId)) {
    return {
      themeId,
      customCss: null,
      faviconColor,
      resolvedCodeTheme,
    };
  }
  const customCss = readCustomThemeCss(themeRoot, themeId);
  if (customCss === null) {
    return {
      ...defaultAppTheme,
      faviconColor,
      resolvedCodeTheme: resolveCodeTheme(null, "default"),
    };
  }
  return { themeId, customCss, faviconColor, resolvedCodeTheme };
}

const BACKGROUND_IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

const BACKGROUND_IMAGE_EXT_TO_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  mp4: "video/mp4",
  webm: "video/webm",
};

export function writeCustomThemeCss(
  themeRoot: string,
  name: string,
  css: string,
): boolean {
  if (!customThemeNameSchema.safeParse(name).success) return false;
  if (css.length > CUSTOM_THEME_CSS_MAX_LENGTH) return false;
  const dir = join(themeRoot, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolveCustomThemeCssPath(themeRoot, name), css, "utf8");
  return true;
}

export function deleteCustomThemeDir(themeRoot: string, name: string): boolean {
  if (!customThemeNameSchema.safeParse(name).success) return false;
  const dir = join(themeRoot, name);
  if (!existsSync(dir)) return false;
  rmSync(dir, { recursive: true, force: true });
  return true;
}

export function deleteCustomThemeBackgroundFiles(
  themeRoot: string,
  name: string,
): void {
  if (!customThemeNameSchema.safeParse(name).success) return;
  const dir = join(themeRoot, name);
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    if (/^background\.(png|jpe?g|webp|gif|avif|mp4|webm)$/iu.test(entry)) {
      try {
        unlinkSync(join(dir, entry));
      } catch {
        // Ignore missing/locked files during cleanup.
      }
    }
  }
}

export function writeCustomThemeBackground(
  themeRoot: string,
  name: string,
  dataUrl: string,
): { ok: true } | { ok: false; error: string } {
  if (!customThemeNameSchema.safeParse(name).success) {
    return { ok: false, error: `Invalid theme id '${name}'.` };
  }
  const match =
    /^data:((?:image|video)\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/iu.exec(
      dataUrl.trim(),
    );
  if (!match) {
    return {
      ok: false,
      error: "Background must be a base64 image or video data URL.",
    };
  }
  const mimeType = match[1].toLowerCase();
  const ext = BACKGROUND_IMAGE_MIME_TO_EXT[mimeType];
  if (!ext) {
    return {
      ok: false,
      error:
        "Unsupported media format. Use PNG, JPEG, WebP, GIF, AVIF, MP4, or WebM.",
    };
  }
  const buffer = Buffer.from(match[2].replace(/\s+/gu, ""), "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > 20 * 1024 * 1024) {
    return { ok: false, error: "Background file must be under 20 MB." };
  }
  const dir = join(themeRoot, name);
  mkdirSync(dir, { recursive: true });
  deleteCustomThemeBackgroundFiles(themeRoot, name);
  writeFileSync(join(dir, `background.${ext}`), buffer);
  return { ok: true };
}

export function readCustomThemeBackground(
  themeRoot: string,
  name: string,
): { buffer: Buffer; contentType: string } | null {
  if (!customThemeNameSchema.safeParse(name).success) return null;
  const dir = join(themeRoot, name);
  if (!existsSync(dir)) return null;
  for (const entry of readdirSync(dir)) {
    const match = /^background\.(png|jpe?g|webp|gif|avif|mp4|webm)$/iu.exec(entry);
    if (!match) continue;
    const ext = match[1].toLowerCase();
    const contentType = BACKGROUND_IMAGE_EXT_TO_MIME[ext];
    if (!contentType) continue;
    try {
      return { buffer: readFileSync(join(dir, entry)), contentType };
    } catch {
      return null;
    }
  }
  return null;
}
