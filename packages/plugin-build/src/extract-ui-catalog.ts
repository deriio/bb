import { readFile } from "node:fs/promises";
import { join } from "node:path";

export type PluginBentoScope = "office" | "project" | "session";
export type PluginMobilePriority = 1 | 2 | 3 | 4 | "hidden";

export interface PluginBentoWidgetCatalogEntry {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  scopes: PluginBentoScope[];
  projectIds?: string[];
  sizes?: [number, number][];
  minCols?: number;
  minRows?: number;
  mobilePriority?: PluginMobilePriority;
  mobileSize?: [number, number];
  openTarget?: string;
}

export interface PluginNavPanelCatalogEntry {
  id: string;
  title: string;
  icon?: string;
  path: string;
  hideFromNavigation?: boolean;
}

export interface PluginUiCatalog {
  bentoWidgets: PluginBentoWidgetCatalogEntry[];
  navPanels: PluginNavPanelCatalogEntry[];
}

export interface ExtractUiCatalogSourceOptions {
  includeStandaloneObjects?: boolean;
}

const VALID_SCOPES = new Set<string>(["office", "project", "session"]);
const AUTHORED_SOURCE_EXT_PATTERN = /\.(?:[cm]?[jt]sx?)$/u;
const NODE_MODULES_PATTERN = /(?:^|[\\/])node_modules(?:[\\/]|$)/u;
const STANDALONE_WIDGET_KEYS = new Set<string>([
  "id",
  "title",
  "scopes",
  "render",
]);
const NON_OBJECT_BRACE_KEYWORDS = new Set<string>([
  "function",
  "class",
  "if",
  "else",
  "for",
  "while",
  "do",
  "switch",
  "try",
  "catch",
  "finally",
]);
const REGEX_PRECEDING_KEYWORDS = new Set<string>([
  "return",
  "case",
  "throw",
  "in",
  "of",
  "typeof",
  "void",
  "delete",
  "new",
  "else",
  "do",
  "yield",
  "await",
  "export",
  "default",
]);
const REGEX_PRECEDING_CHAR_CODES = new Set<number>([
  0,
  40,
  91,
  123,
  44,
  59,
  58,
  61,
  33,
  38,
  124,
  63,
  43,
  45,
  42,
  37,
  94,
  126,
]);

function isWordStartCode(code: number): boolean {
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95 ||
    code === 36
  );
}

function isWordCharCode(code: number): boolean {
  return isWordStartCode(code) || (code >= 48 && code <= 57);
}

function isRegexFlagCode(code: number): boolean {
  return (code >= 97 && code <= 122) || (code >= 65 && code <= 90);
}

function isWhitespaceCode(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13 || code === 12;
}

function isQuoteStarter(source: string, index: number): boolean {
  if (index <= 0) return true;
  const prev = source.charCodeAt(index - 1);
  return !isWordCharCode(prev);
}

function canPrecedeRegex(prevCode: number, prevWord: string): boolean {
  if (REGEX_PRECEDING_CHAR_CODES.has(prevCode)) return true;
  return prevWord.length > 0 && REGEX_PRECEDING_KEYWORDS.has(prevWord);
}

function skipLineComment(source: string, index: number): number {
  let cursor = index + 2;
  while (cursor < source.length) {
    const code = source.charCodeAt(cursor);
    if (code === 10 || code === 13) return cursor + 1;
    cursor += 1;
  }
  return cursor;
}

function skipBlockComment(source: string, index: number): number {
  let cursor = index + 2;
  while (cursor < source.length - 1) {
    if (
      source.charCodeAt(cursor) === 42 &&
      source.charCodeAt(cursor + 1) === 47
    ) {
      return cursor + 2;
    }
    cursor += 1;
  }
  return source.length;
}

function skipQuotedString(source: string, index: number): number {
  const quote = source.charCodeAt(index);
  let cursor = index + 1;
  while (cursor < source.length) {
    const code = source.charCodeAt(cursor);
    if (code === 92) {
      cursor += 2;
      continue;
    }
    if (code === quote) return cursor + 1;
    cursor += 1;
  }
  return source.length;
}

function skipRegexLiteral(source: string, index: number): number {
  let cursor = index + 1;
  let inCharClass = false;
  while (cursor < source.length) {
    const code = source.charCodeAt(cursor);
    if (code === 10 || code === 13) return -1;
    if (code === 92) {
      if (cursor + 1 >= source.length) return -1;
      const escaped = source.charCodeAt(cursor + 1);
      if (escaped === 10 || escaped === 13) return -1;
      cursor += 2;
      continue;
    }
    if (code === 91) {
      inCharClass = true;
      cursor += 1;
      continue;
    }
    if (code === 93 && inCharClass) {
      inCharClass = false;
      cursor += 1;
      continue;
    }
    if (code === 47 && !inCharClass) {
      cursor += 1;
      while (
        cursor < source.length &&
        isRegexFlagCode(source.charCodeAt(cursor))
      ) {
        cursor += 1;
      }
      return cursor;
    }
    cursor += 1;
  }
  return -1;
}

function skipTemplateLiteral(source: string, index: number): number {
  let cursor = index + 1;
  while (cursor < source.length) {
    const code = source.charCodeAt(cursor);
    if (code === 92) {
      cursor += 2;
      continue;
    }
    if (code === 96) return cursor + 1;
    if (code === 36 && source.charCodeAt(cursor + 1) === 123) {
      cursor += 2;
      let depth = 1;
      let prevCode = 123;
      let prevWord = "";
      while (cursor < source.length && depth > 0) {
        const inner = source.charCodeAt(cursor);
        if (inner === 47 && source.charCodeAt(cursor + 1) === 47) {
          cursor = skipLineComment(source, cursor);
          continue;
        }
        if (inner === 47 && source.charCodeAt(cursor + 1) === 42) {
          cursor = skipBlockComment(source, cursor);
          continue;
        }
        if ((inner === 34 || inner === 39) && isQuoteStarter(source, cursor)) {
          cursor = skipQuotedString(source, cursor);
          prevCode = inner;
          prevWord = "";
          continue;
        }
        if (inner === 96) {
          cursor = skipTemplateLiteral(source, cursor);
          prevCode = 96;
          prevWord = "";
          continue;
        }
        if (inner === 47 && canPrecedeRegex(prevCode, prevWord)) {
          const regexEnd = skipRegexLiteral(source, cursor);
          if (regexEnd !== -1) {
            cursor = regexEnd;
            prevCode = 47;
            prevWord = "";
            continue;
          }
        }
        if (inner === 123) depth += 1;
        else if (inner === 125) depth -= 1;

        if (!isWhitespaceCode(inner)) {
          if (isWordStartCode(inner)) {
            const wordEnd = readIdentifierEnd(source, cursor);
            prevWord = source.slice(cursor, wordEnd);
            prevCode = inner;
            cursor = wordEnd;
            continue;
          }
          prevCode = inner;
          prevWord = "";
        }
        cursor += 1;
      }
      continue;
    }
    cursor += 1;
  }
  return source.length;
}

function readIdentifierEnd(source: string, start: number): number {
  let cursor = start;
  while (cursor < source.length && isWordCharCode(source.charCodeAt(cursor))) {
    cursor += 1;
  }
  return cursor;
}

function skipTrivia(source: string, index: number): number {
  let cursor = index;
  while (cursor < source.length) {
    const code = source.charCodeAt(cursor);
    if (isWhitespaceCode(code)) {
      cursor += 1;
      continue;
    }
    if (code === 47 && source.charCodeAt(cursor + 1) === 47) {
      cursor = skipLineComment(source, cursor);
      continue;
    }
    if (code === 47 && source.charCodeAt(cursor + 1) === 42) {
      cursor = skipBlockComment(source, cursor);
      continue;
    }
    break;
  }
  return cursor;
}

function findMatchingDelimiter(
  source: string,
  openIndex: number,
  openCode: number,
  closeCode: number,
): number {
  let cursor = openIndex + 1;
  let depth = 1;
  let prevCode = openCode;
  let prevWord = "";
  while (cursor < source.length && depth > 0) {
    const code = source.charCodeAt(cursor);
    if (code === 47 && source.charCodeAt(cursor + 1) === 47) {
      cursor = skipLineComment(source, cursor);
      continue;
    }
    if (code === 47 && source.charCodeAt(cursor + 1) === 42) {
      cursor = skipBlockComment(source, cursor);
      continue;
    }
    if ((code === 34 || code === 39) && isQuoteStarter(source, cursor)) {
      cursor = skipQuotedString(source, cursor);
      prevCode = code;
      prevWord = "";
      continue;
    }
    if (code === 96) {
      cursor = skipTemplateLiteral(source, cursor);
      prevCode = 96;
      prevWord = "";
      continue;
    }
    if (code === 47 && canPrecedeRegex(prevCode, prevWord)) {
      const regexEnd = skipRegexLiteral(source, cursor);
      if (regexEnd !== -1) {
        cursor = regexEnd;
        prevCode = 47;
        prevWord = "";
        continue;
      }
    }
    if (code === openCode) depth += 1;
    else if (code === closeCode) {
      depth -= 1;
      if (depth === 0) return cursor;
    }
    if (!isWhitespaceCode(code)) {
      if (isWordStartCode(code)) {
        const wordEnd = readIdentifierEnd(source, cursor);
        prevWord = source.slice(cursor, wordEnd);
        prevCode = code;
        cursor = wordEnd;
        continue;
      }
      prevCode = code;
      prevWord = "";
    }
    cursor += 1;
  }
  return -1;
}

function unescapeStringContent(rawInner: string): string {
  let out = "";
  for (let i = 0; i < rawInner.length; i += 1) {
    const ch = rawInner[i]!;
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    i += 1;
    if (i >= rawInner.length) break;
    const esc = rawInner[i]!;
    if (esc === "n") out += "\n";
    else if (esc === "r") out += "\r";
    else if (esc === "t") out += "\t";
    else if (esc === "\\") out += "\\";
    else if (esc === '"') out += '"';
    else if (esc === "'") out += "'";
    else if (esc === "`") out += "`";
    else if (esc === "x" && i + 2 < rawInner.length) {
      const hex = rawInner.slice(i + 1, i + 3);
      const parsed = Number.parseInt(hex, 16);
      if (!Number.isNaN(parsed)) {
        out += String.fromCharCode(parsed);
        i += 2;
      } else {
        out += esc;
      }
    } else if (esc === "u" && i + 4 < rawInner.length && rawInner[i + 1] !== "{") {
      const hex = rawInner.slice(i + 1, i + 5);
      const parsed = Number.parseInt(hex, 16);
      if (!Number.isNaN(parsed)) {
        out += String.fromCharCode(parsed);
        i += 4;
      } else {
        out += esc;
      }
    } else {
      out += esc;
    }
  }
  return out;
}

function hasTypeAssertionTailOnly(tail: string): boolean {
  const trimmed = tail.trim();
  return trimmed.length === 0 || /^(?:as|satisfies)\b/u.test(trimmed);
}

function parseStringLiteral(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (trimmed.length < 2) return undefined;
  const quote = trimmed.charCodeAt(0);
  if (quote === 34 || quote === 39) {
    const end = skipQuotedString(trimmed, 0);
    if (end <= 1 || trimmed.charCodeAt(end - 1) !== quote) return undefined;
    if (!hasTypeAssertionTailOnly(trimmed.slice(end))) return undefined;
    return unescapeStringContent(trimmed.slice(1, end - 1));
  }
  if (quote === 96) {
    const end = skipTemplateLiteral(trimmed, 0);
    if (end <= 1 || trimmed.charCodeAt(end - 1) !== 96) return undefined;
    if (!hasTypeAssertionTailOnly(trimmed.slice(end))) return undefined;
    const inner = trimmed.slice(1, end - 1);
    if (/(?<!\\)\$\{/u.test(inner)) return undefined;
    return unescapeStringContent(inner);
  }
  return undefined;
}

function stripTrailingTypeAssertion(raw: string): string {
  const trimmed = raw.trim();
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let cursor = 0;
  let prevCode = 0;
  let prevWord = "";
  while (cursor < trimmed.length) {
    const code = trimmed.charCodeAt(cursor);
    if (code === 47 && trimmed.charCodeAt(cursor + 1) === 47) {
      cursor = skipLineComment(trimmed, cursor);
      continue;
    }
    if (code === 47 && trimmed.charCodeAt(cursor + 1) === 42) {
      cursor = skipBlockComment(trimmed, cursor);
      continue;
    }
    if ((code === 34 || code === 39) && isQuoteStarter(trimmed, cursor)) {
      cursor = skipQuotedString(trimmed, cursor);
      prevCode = code;
      prevWord = "";
      continue;
    }
    if (code === 96) {
      cursor = skipTemplateLiteral(trimmed, cursor);
      prevCode = 96;
      prevWord = "";
      continue;
    }
    if (code === 47 && canPrecedeRegex(prevCode, prevWord)) {
      const regexEnd = skipRegexLiteral(trimmed, cursor);
      if (regexEnd !== -1) {
        cursor = regexEnd;
        prevCode = 47;
        prevWord = "";
        continue;
      }
    }
    if (code === 40) parenDepth += 1;
    else if (code === 41 && parenDepth > 0) parenDepth -= 1;
    else if (code === 91) bracketDepth += 1;
    else if (code === 93 && bracketDepth > 0) bracketDepth -= 1;
    else if (code === 123) braceDepth += 1;
    else if (code === 125 && braceDepth > 0) braceDepth -= 1;
    else if (parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
      if (
        (trimmed.startsWith("as ", cursor) ||
          trimmed.startsWith("as\t", cursor) ||
          trimmed.startsWith("satisfies ", cursor) ||
          trimmed.startsWith("satisfies\t", cursor)) &&
        (cursor === 0 || !isWordCharCode(trimmed.charCodeAt(cursor - 1)))
      ) {
        return trimmed.slice(0, cursor).trim();
      }
    }
    if (!isWhitespaceCode(code)) {
      if (isWordStartCode(code)) {
        const wordEnd = readIdentifierEnd(trimmed, cursor);
        prevWord = trimmed.slice(cursor, wordEnd);
        prevCode = code;
        cursor = wordEnd;
        continue;
      }
      prevCode = code;
      prevWord = "";
    }
    cursor += 1;
  }
  return trimmed;
}

function parseBooleanLiteral(raw: string): boolean | undefined {
  const clean = stripTrailingTypeAssertion(raw);
  if (clean === "true" || clean === "!0") return true;
  if (clean === "false" || clean === "!1") return false;
  return undefined;
}

function parsePositiveIntLiteral(raw: string): number | undefined {
  const clean = stripTrailingTypeAssertion(raw);
  if (!/^\d+(?:_\d+)*$/u.test(clean)) return undefined;
  const num = Number.parseInt(clean.replaceAll("_", ""), 10);
  if (!Number.isSafeInteger(num) || num < 1) return undefined;
  return num;
}

function parseMobilePriority(raw: string): PluginMobilePriority | undefined {
  const str = parseStringLiteral(raw);
  if (str === "hidden") return "hidden";
  const num = parsePositiveIntLiteral(raw);
  if (num === 1 || num === 2 || num === 3 || num === 4) return num;
  return undefined;
}

function splitTopLevelItems(inner: string): string[] {
  const items: string[] = [];
  let start = 0;
  let cursor = 0;
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let prevCode = 0;
  let prevWord = "";
  while (cursor < inner.length) {
    const code = inner.charCodeAt(cursor);
    if (code === 47 && inner.charCodeAt(cursor + 1) === 47) {
      cursor = skipLineComment(inner, cursor);
      continue;
    }
    if (code === 47 && inner.charCodeAt(cursor + 1) === 42) {
      cursor = skipBlockComment(inner, cursor);
      continue;
    }
    if ((code === 34 || code === 39) && isQuoteStarter(inner, cursor)) {
      cursor = skipQuotedString(inner, cursor);
      prevCode = code;
      prevWord = "";
      continue;
    }
    if (code === 96) {
      cursor = skipTemplateLiteral(inner, cursor);
      prevCode = 96;
      prevWord = "";
      continue;
    }
    if (code === 47 && canPrecedeRegex(prevCode, prevWord)) {
      const regexEnd = skipRegexLiteral(inner, cursor);
      if (regexEnd !== -1) {
        cursor = regexEnd;
        prevCode = 47;
        prevWord = "";
        continue;
      }
    }
    if (code === 40) parenDepth += 1;
    else if (code === 41 && parenDepth > 0) parenDepth -= 1;
    else if (code === 91) bracketDepth += 1;
    else if (code === 93 && bracketDepth > 0) bracketDepth -= 1;
    else if (code === 123) braceDepth += 1;
    else if (code === 125 && braceDepth > 0) braceDepth -= 1;
    else if (
      code === 44 &&
      parenDepth === 0 &&
      bracketDepth === 0 &&
      braceDepth === 0
    ) {
      const part = inner.slice(start, cursor).trim();
      if (part.length > 0) items.push(part);
      start = cursor + 1;
    }
    if (!isWhitespaceCode(code)) {
      if (isWordStartCode(code)) {
        const wordEnd = readIdentifierEnd(inner, cursor);
        prevWord = inner.slice(cursor, wordEnd);
        prevCode = code;
        cursor = wordEnd;
        continue;
      }
      prevCode = code;
      prevWord = "";
    }
    cursor += 1;
  }
  const tail = inner.slice(start).trim();
  if (tail.length > 0) items.push(tail);
  return items;
}

function extractArrayInner(raw: string): string | undefined {
  const clean = stripTrailingTypeAssertion(raw);
  if (!clean.startsWith("[")) return undefined;
  const end = findMatchingDelimiter(clean, 0, 91, 93);
  if (end === -1 || end !== clean.length - 1) return undefined;
  return clean.slice(1, end);
}

function parseStringArray(raw: string): string[] | undefined {
  const inner = extractArrayInner(raw);
  if (inner === undefined) return undefined;
  const items = splitTopLevelItems(inner);
  const parsed: string[] = [];
  for (const item of items) {
    const str = parseStringLiteral(item);
    if (str === undefined) return undefined;
    parsed.push(str);
  }
  return parsed;
}

function parseNumberPair(raw: string): [number, number] | undefined {
  const inner = extractArrayInner(raw);
  if (inner === undefined) return undefined;
  const items = splitTopLevelItems(inner);
  if (items.length !== 2) return undefined;
  const w = parsePositiveIntLiteral(items[0]!);
  const h = parsePositiveIntLiteral(items[1]!);
  if (w === undefined || h === undefined) return undefined;
  return [w, h];
}

function parseSizeTuples(raw: string): [number, number][] | undefined {
  const inner = extractArrayInner(raw);
  if (inner === undefined) return undefined;
  const items = splitTopLevelItems(inner);
  const pairs: [number, number][] = [];
  for (const item of items) {
    const pair = parseNumberPair(item);
    if (pair === undefined) return undefined;
    pairs.push(pair);
  }
  return pairs;
}

function extractObjectFields(
  source: string,
  openBraceIndex: number,
): { endIndex: number; fields: Map<string, string> } | null {
  const closeBraceIndex = findMatchingDelimiter(
    source,
    openBraceIndex,
    123,
    125,
  );
  if (closeBraceIndex === -1) return null;
  const fields = new Map<string, string>();
  const body = source.slice(openBraceIndex + 1, closeBraceIndex);
  const entries = splitTopLevelItems(body);
  for (const entry of entries) {
    let cursor = skipTrivia(entry, 0);
    if (cursor >= entry.length) continue;
    let key: string | undefined;
    const code = entry.charCodeAt(cursor);
    if (code === 34 || code === 39) {
      const end = skipQuotedString(entry, cursor);
      if (end > cursor + 1) {
        key = unescapeStringContent(entry.slice(cursor + 1, end - 1));
        cursor = end;
      }
    } else if (isWordCharCode(code)) {
      const end = readIdentifierEnd(entry, cursor);
      key = entry.slice(cursor, end);
      cursor = end;
    }
    if (key === undefined) continue;
    cursor = skipTrivia(entry, cursor);
    if (cursor >= entry.length) {
      fields.set(key, key);
      continue;
    }
    if (entry.charCodeAt(cursor) === 58) {
      const valueRaw = entry.slice(cursor + 1).trim();
      fields.set(key, valueRaw);
      continue;
    }
    if (entry.charCodeAt(cursor) === 40) {
      fields.set(key, entry.slice(cursor).trim());
    }
  }
  return { endIndex: closeBraceIndex, fields };
}

function normalizeBentoWidgetFields(
  fields: ReadonlyMap<string, string>,
): PluginBentoWidgetCatalogEntry | null {
  const idRaw = fields.get("id");
  const titleRaw = fields.get("title");
  const scopesRaw = fields.get("scopes");
  if (idRaw === undefined || titleRaw === undefined || scopesRaw === undefined) {
    return null;
  }
  const id = parseStringLiteral(idRaw);
  const title = parseStringLiteral(titleRaw);
  const rawScopes = parseStringArray(scopesRaw);
  if (!id || !title || !rawScopes || rawScopes.length === 0) return null;
  const scopes: PluginBentoScope[] = [];
  for (const scope of rawScopes) {
    if (!VALID_SCOPES.has(scope)) return null;
    if (!scopes.includes(scope as PluginBentoScope)) {
      scopes.push(scope as PluginBentoScope);
    }
  }

  const entry: PluginBentoWidgetCatalogEntry = {
    id,
    title,
    scopes,
  };

  const descriptionRaw = fields.get("description");
  if (descriptionRaw !== undefined) {
    const description = parseStringLiteral(descriptionRaw);
    if (description && description.trim().length > 0) {
      entry.description = description;
    }
  }
  const iconRaw = fields.get("icon");
  if (iconRaw !== undefined) {
    const icon = parseStringLiteral(iconRaw);
    if (icon && icon.trim().length > 0) entry.icon = icon;
  }
  const projectIdsRaw = fields.get("projectIds");
  if (projectIdsRaw !== undefined) {
    const projectIds = parseStringArray(projectIdsRaw);
    if (projectIds && projectIds.length > 0) {
      entry.projectIds = [...new Set(projectIds.filter((p) => p.trim().length > 0))];
    }
  }
  const sizesRaw = fields.get("sizes");
  if (sizesRaw !== undefined) {
    const sizes = parseSizeTuples(sizesRaw);
    if (sizes && sizes.length > 0) entry.sizes = sizes;
  }
  const minColsRaw = fields.get("minCols");
  if (minColsRaw !== undefined) {
    const minCols = parsePositiveIntLiteral(minColsRaw);
    if (minCols !== undefined) entry.minCols = minCols;
  }
  const minRowsRaw = fields.get("minRows");
  if (minRowsRaw !== undefined) {
    const minRows = parsePositiveIntLiteral(minRowsRaw);
    if (minRows !== undefined) entry.minRows = minRows;
  }
  const mobilePriorityRaw = fields.get("mobilePriority");
  if (mobilePriorityRaw !== undefined) {
    const mobilePriority = parseMobilePriority(mobilePriorityRaw);
    if (mobilePriority !== undefined) entry.mobilePriority = mobilePriority;
  }
  const mobileSizeRaw = fields.get("mobileSize");
  if (mobileSizeRaw !== undefined) {
    const mobileSize = parseNumberPair(mobileSizeRaw);
    if (mobileSize !== undefined && mobileSize[0] >= 1 && mobileSize[0] <= 2) {
      entry.mobileSize = mobileSize;
    }
  }
  const openTargetRaw = fields.get("openTarget");
  if (openTargetRaw !== undefined) {
    const openTarget = parseStringLiteral(openTargetRaw);
    if (openTarget && openTarget.trim().length > 0) {
      entry.openTarget = openTarget;
    }
  }

  return entry;
}

function normalizeNavPanelFields(
  fields: ReadonlyMap<string, string>,
): PluginNavPanelCatalogEntry | null {
  const idRaw = fields.get("id");
  const titleRaw = fields.get("title");
  const pathRaw = fields.get("path");
  if (idRaw === undefined || titleRaw === undefined || pathRaw === undefined) {
    return null;
  }
  const id = parseStringLiteral(idRaw);
  const title = parseStringLiteral(titleRaw);
  const panelPath = parseStringLiteral(pathRaw);
  if (!id || !title || !panelPath) return null;

  const entry: PluginNavPanelCatalogEntry = {
    id,
    title,
    path: panelPath,
  };
  const iconRaw = fields.get("icon");
  if (iconRaw !== undefined) {
    const icon = parseStringLiteral(iconRaw);
    if (icon && icon.trim().length > 0) entry.icon = icon;
  }
  const hideRaw = fields.get("experimental_hideFromNavigation");
  if (hideRaw !== undefined) {
    const hide = parseBooleanLiteral(hideRaw);
    if (hide === true) entry.hideFromNavigation = true;
  }
  return entry;
}

function mergeBentoWidget(
  byId: Map<string, PluginBentoWidgetCatalogEntry>,
  entry: PluginBentoWidgetCatalogEntry,
): void {
  const existing = byId.get(entry.id);
  byId.set(entry.id, existing === undefined ? entry : { ...existing, ...entry });
}

function mergeNavPanel(
  byId: Map<string, PluginNavPanelCatalogEntry>,
  entry: PluginNavPanelCatalogEntry,
): void {
  if (!byId.has(entry.id)) {
    byId.set(entry.id, entry);
  }
}

function matchSlotCallObjectBrace(
  source: string,
  dotIndex: number,
): { kind: "bentoWidget" | "navPanel"; openBraceIndex: number } | null {
  let cursor = skipTrivia(source, dotIndex + 1);
  if (cursor >= source.length || !isWordStartCode(source.charCodeAt(cursor))) {
    return null;
  }
  let end = readIdentifierEnd(source, cursor);
  let name = source.slice(cursor, end);
  if (name === "slots") {
    cursor = skipTrivia(source, end);
    if (source.charCodeAt(cursor) !== 46) return null;
    cursor = skipTrivia(source, cursor + 1);
    if (cursor >= source.length || !isWordStartCode(source.charCodeAt(cursor))) {
      return null;
    }
    end = readIdentifierEnd(source, cursor);
    name = source.slice(cursor, end);
  }
  if (name !== "bentoWidget" && name !== "navPanel") return null;
  cursor = skipTrivia(source, end);
  if (source.charCodeAt(cursor) !== 40) return null;
  const openBraceIndex = skipTrivia(source, cursor + 1);
  if (source.charCodeAt(openBraceIndex) !== 123) return null;
  return { kind: name, openBraceIndex };
}

function looksLikeStandaloneWidgetObject(
  source: string,
  openBraceIndex: number,
): boolean {
  let cursor = skipTrivia(source, openBraceIndex + 1);
  if (cursor >= source.length) return false;
  let key: string | undefined;
  const code = source.charCodeAt(cursor);
  if ((code === 34 || code === 39) && isQuoteStarter(source, cursor)) {
    const end = skipQuotedString(source, cursor);
    if (end > cursor + 1) {
      key = unescapeStringContent(source.slice(cursor + 1, end - 1));
      cursor = end;
    }
  } else if (isWordStartCode(code)) {
    const end = readIdentifierEnd(source, cursor);
    key = source.slice(cursor, end);
    cursor = end;
  }
  if (key === undefined || !STANDALONE_WIDGET_KEYS.has(key)) return false;
  cursor = skipTrivia(source, cursor);
  const sep = source.charCodeAt(cursor);
  return sep === 58 || sep === 40;
}

function scanSourceForCatalog(
  source: string,
  options: ExtractUiCatalogSourceOptions,
): PluginUiCatalog {
  const widgetsById = new Map<string, PluginBentoWidgetCatalogEntry>();
  const panelsById = new Map<string, PluginNavPanelCatalogEntry>();
  const includeStandaloneObjects = options.includeStandaloneObjects !== false;

  let cursor = 0;
  let prevCode = 0;
  let prevPrevCode = 0;
  let prevWord = "";

  while (cursor < source.length) {
    const code = source.charCodeAt(cursor);

    if (isWhitespaceCode(code)) {
      cursor += 1;
      continue;
    }
    if (code === 47 && source.charCodeAt(cursor + 1) === 47) {
      cursor = skipLineComment(source, cursor);
      continue;
    }
    if (code === 47 && source.charCodeAt(cursor + 1) === 42) {
      cursor = skipBlockComment(source, cursor);
      continue;
    }
    if ((code === 34 || code === 39) && isQuoteStarter(source, cursor)) {
      cursor = skipQuotedString(source, cursor);
      prevPrevCode = prevCode;
      prevCode = code;
      prevWord = "";
      continue;
    }
    if (code === 96) {
      cursor = skipTemplateLiteral(source, cursor);
      prevPrevCode = prevCode;
      prevCode = 96;
      prevWord = "";
      continue;
    }
    if (code === 47 && canPrecedeRegex(prevCode, prevWord)) {
      const regexEnd = skipRegexLiteral(source, cursor);
      if (regexEnd !== -1) {
        cursor = regexEnd;
        prevPrevCode = prevCode;
        prevCode = 47;
        prevWord = "";
        continue;
      }
    }

    if (code === 46) {
      const match = matchSlotCallObjectBrace(source, cursor);
      if (match !== null) {
        const extracted = extractObjectFields(source, match.openBraceIndex);
        if (extracted !== null) {
          if (match.kind === "bentoWidget") {
            const entry = normalizeBentoWidgetFields(extracted.fields);
            if (entry !== null) mergeBentoWidget(widgetsById, entry);
          } else {
            const entry = normalizeNavPanelFields(extracted.fields);
            if (entry !== null) mergeNavPanel(panelsById, entry);
          }
          cursor = extracted.endIndex + 1;
          prevPrevCode = 125;
          prevCode = 125;
          prevWord = "";
          continue;
        }
      }
    }

    if (
      includeStandaloneObjects &&
      code === 123 &&
      prevCode !== 41 &&
      !(prevPrevCode === 61 && prevCode === 62) &&
      !NON_OBJECT_BRACE_KEYWORDS.has(prevWord) &&
      looksLikeStandaloneWidgetObject(source, cursor)
    ) {
      const extracted = extractObjectFields(source, cursor);
      if (extracted !== null && extracted.fields.has("render")) {
        const entry = normalizeBentoWidgetFields(extracted.fields);
        if (entry !== null) {
          mergeBentoWidget(widgetsById, entry);
          cursor = extracted.endIndex + 1;
          prevPrevCode = 125;
          prevCode = 125;
          prevWord = "";
          continue;
        }
      }
    }

    if (isWordStartCode(code)) {
      const end = readIdentifierEnd(source, cursor);
      prevPrevCode = prevCode;
      prevWord = source.slice(cursor, end);
      prevCode = code;
      cursor = end;
      continue;
    }

    prevPrevCode = prevCode;
    prevCode = code;
    prevWord = "";
    cursor += 1;
  }

  return {
    bentoWidgets: [...widgetsById.values()],
    navPanels: [...panelsById.values()],
  };
}

export function extractUiCatalogFromSource(
  source: string,
  options: ExtractUiCatalogSourceOptions = {},
): PluginUiCatalog {
  return scanSourceForCatalog(source, options);
}

function normalizeManifestBentoWidget(
  raw: unknown,
): PluginBentoWidgetCatalogEntry | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== "string" ||
    obj.id.length === 0 ||
    typeof obj.title !== "string" ||
    obj.title.length === 0 ||
    !Array.isArray(obj.scopes) ||
    obj.scopes.length === 0
  ) {
    return null;
  }
  const scopes: PluginBentoScope[] = [];
  for (const s of obj.scopes) {
    if (typeof s !== "string" || !VALID_SCOPES.has(s)) return null;
    if (!scopes.includes(s as PluginBentoScope)) {
      scopes.push(s as PluginBentoScope);
    }
  }
  const entry: PluginBentoWidgetCatalogEntry = {
    id: obj.id,
    title: obj.title,
    scopes,
  };
  if (typeof obj.description === "string" && obj.description.trim().length > 0) {
    entry.description = obj.description;
  }
  if (typeof obj.icon === "string" && obj.icon.trim().length > 0) {
    entry.icon = obj.icon;
  }
  if (
    Array.isArray(obj.projectIds) &&
    obj.projectIds.every((item) => typeof item === "string" && item.trim().length > 0) &&
    obj.projectIds.length > 0
  ) {
    entry.projectIds = [...new Set(obj.projectIds)];
  }
  if (
    Array.isArray(obj.sizes) &&
    obj.sizes.every(
      (pair) =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        typeof pair[0] === "number" &&
        typeof pair[1] === "number" &&
        Number.isSafeInteger(pair[0]) &&
        Number.isSafeInteger(pair[1]) &&
        pair[0] >= 1 &&
        pair[1] >= 1,
    ) &&
    obj.sizes.length > 0
  ) {
    entry.sizes = obj.sizes.map((pair) => [pair[0], pair[1]] as [number, number]);
  }
  if (
    typeof obj.minCols === "number" &&
    Number.isSafeInteger(obj.minCols) &&
    obj.minCols >= 1
  ) {
    entry.minCols = obj.minCols;
  }
  if (
    typeof obj.minRows === "number" &&
    Number.isSafeInteger(obj.minRows) &&
    obj.minRows >= 1
  ) {
    entry.minRows = obj.minRows;
  }
  if (
    obj.mobilePriority === 1 ||
    obj.mobilePriority === 2 ||
    obj.mobilePriority === 3 ||
    obj.mobilePriority === 4 ||
    obj.mobilePriority === "hidden"
  ) {
    entry.mobilePriority = obj.mobilePriority;
  }
  if (
    Array.isArray(obj.mobileSize) &&
    obj.mobileSize.length === 2 &&
    typeof obj.mobileSize[0] === "number" &&
    typeof obj.mobileSize[1] === "number" &&
    Number.isSafeInteger(obj.mobileSize[0]) &&
    Number.isSafeInteger(obj.mobileSize[1]) &&
    obj.mobileSize[0] >= 1 &&
    obj.mobileSize[0] <= 2 &&
    obj.mobileSize[1] >= 1
  ) {
    entry.mobileSize = [obj.mobileSize[0], obj.mobileSize[1]];
  }
  if (typeof obj.openTarget === "string" && obj.openTarget.trim().length > 0) {
    entry.openTarget = obj.openTarget;
  }
  return entry;
}

export async function extractPluginUiCatalog(args: {
  rootDir: string;
  sourceFiles: readonly string[];
  builtJs?: string;
}): Promise<PluginUiCatalog> {
  const widgetsById = new Map<string, PluginBentoWidgetCatalogEntry>();
  const panelsById = new Map<string, PluginNavPanelCatalogEntry>();

  const filteredFiles = args.sourceFiles.filter(
    (file) =>
      AUTHORED_SOURCE_EXT_PATTERN.test(file) && !NODE_MODULES_PATTERN.test(file),
  );

  for (const file of filteredFiles) {
    try {
      const source = await readFile(file, "utf8");
      const catalog = extractUiCatalogFromSource(source, {
        includeStandaloneObjects: true,
      });
      for (const widget of catalog.bentoWidgets) {
        mergeBentoWidget(widgetsById, widget);
      }
      for (const panel of catalog.navPanels) {
        mergeNavPanel(panelsById, panel);
      }
    } catch {
      continue;
    }
  }

  if (
    typeof args.builtJs === "string" &&
    args.builtJs.length > 0 &&
    (filteredFiles.length === 0 ||
      (widgetsById.size === 0 && panelsById.size === 0))
  ) {
    const builtCatalog = extractUiCatalogFromSource(args.builtJs, {
      includeStandaloneObjects: false,
    });
    for (const widget of builtCatalog.bentoWidgets) {
      mergeBentoWidget(widgetsById, widget);
    }
    for (const panel of builtCatalog.navPanels) {
      mergeNavPanel(panelsById, panel);
    }
  }

  try {
    const rawManifest = await readFile(join(args.rootDir, "package.json"), "utf8");
    const parsed = JSON.parse(rawManifest) as {
      bb?: { bentoWidgets?: unknown[] };
      bentoWidgets?: unknown[];
    };
    const manifestWidgets = Array.isArray(parsed.bb?.bentoWidgets)
      ? parsed.bb.bentoWidgets
      : Array.isArray(parsed.bentoWidgets)
        ? parsed.bentoWidgets
        : [];
    for (const rawWidget of manifestWidgets) {
      const normalized = normalizeManifestBentoWidget(rawWidget);
      if (normalized !== null) mergeBentoWidget(widgetsById, normalized);
    }
  } catch {
  }

  return {
    bentoWidgets: [...widgetsById.values()],
    navPanels: [...panelsById.values()],
  };
}
