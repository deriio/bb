import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { bbDesktopLocaleSchema, type BbDesktopLocale } from "@bb/desktop-contract";

export const DESKTOP_LOCALE_FILE_NAME = "desktop-locale.json";

const persistedDesktopLocaleSchema = bbDesktopLocaleSchema;

export interface DesktopLocaleFs {
  mkdir(
    path: string,
    options: { recursive: true },
  ): Promise<string | undefined>;
  readFile(path: string, encoding: "utf8"): Promise<string>;
  writeFile(path: string, data: string, encoding: "utf8"): Promise<void>;
}

const defaultFs: DesktopLocaleFs = {
  mkdir,
  readFile,
  writeFile,
};

export async function readPersistedDesktopLocale(args: {
  fs?: DesktopLocaleFs;
  userDataPath: string;
}): Promise<BbDesktopLocale | null> {
  const fsImpl = args.fs ?? defaultFs;
  try {
    const raw = await fsImpl.readFile(
      join(args.userDataPath, DESKTOP_LOCALE_FILE_NAME),
      "utf8",
    );
    const parsedJson: unknown = JSON.parse(raw);
    if (
      typeof parsedJson === "object" &&
      parsedJson !== null &&
      "locale" in parsedJson
    ) {
      const parsed = persistedDesktopLocaleSchema.safeParse(parsedJson.locale);
      return parsed.success ? parsed.data : null;
    }
    return null;
  } catch {
    return null;
  }
}

export async function writePersistedDesktopLocale(args: {
  fs?: DesktopLocaleFs;
  locale: BbDesktopLocale;
  userDataPath: string;
}): Promise<void> {
  const fsImpl = args.fs ?? defaultFs;
  const storagePath = join(args.userDataPath, DESKTOP_LOCALE_FILE_NAME);
  await fsImpl.mkdir(dirname(storagePath), { recursive: true });
  await fsImpl.writeFile(
    storagePath,
    `${JSON.stringify({ locale: args.locale }, null, 2)}\n`,
    "utf8",
  );
}
