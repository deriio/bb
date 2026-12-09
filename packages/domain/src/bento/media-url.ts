export const BENTO_MEDIA_DATA_URL_MAX_LENGTH = 131_072;
export const BENTO_MEDIA_EXTERNAL_URL_MAX_LENGTH = 4_096;
export const BENTO_MEDIA_MAP_MAX_ENTRIES = 200;

export const BENTO_NOTES_TEXT_MAX_LENGTH = 32_768;
export const BENTO_NOTES_ITEM_TEXT_MAX_LENGTH = 1_024;
export const BENTO_NOTES_MAX_ITEMS = 200;

const RASTER_DATA_URL_PATTERN =
  /^data:image\/(?:png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_THEME_ASSET_PATH_PATTERN =
  /^\/api\/v1\/settings\/themes\/[A-Za-z0-9._:%/-]+$/;
const UNSAFE_CSS_OR_CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F"'()\\]/u;

export function isSafeBentoMediaUrl(
  url: string,
  options?: { allowExternalHttp?: boolean },
): boolean {
  if (typeof url !== "string" || url.length === 0) return false;
  if (url.trim() !== url) return false;
  if (UNSAFE_CSS_OR_CONTROL_CHAR_PATTERN.test(url)) return false;

  if (url.startsWith("/api/v1/settings/themes/")) {
    if (url.length > BENTO_MEDIA_EXTERNAL_URL_MAX_LENGTH) return false;
    if (url.includes("..")) return false;
    try {
      const parsed = new URL(url, "https://bb.invalid");
      if (parsed.origin !== "https://bb.invalid") return false;
      if (!SAFE_THEME_ASSET_PATH_PATTERN.test(parsed.pathname)) return false;
      const decodedPath = decodeURIComponent(parsed.pathname);
      if (decodedPath.includes("..") || decodedPath.includes("\\")) return false;
      return true;
    } catch {
      return false;
    }
  }

  if (url.startsWith("data:")) {
    return (
      url.length <= BENTO_MEDIA_DATA_URL_MAX_LENGTH &&
      RASTER_DATA_URL_PATTERN.test(url)
    );
  }

  if (options?.allowExternalHttp === true) {
    if (url.length > BENTO_MEDIA_EXTERNAL_URL_MAX_LENGTH) return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      return false;
    }
  }

  return false;
}
