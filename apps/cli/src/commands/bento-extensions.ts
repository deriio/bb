import {
  access,
  copyFile,
  lstat,
  mkdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCliConfig } from "@bb/config/cli";
import { parseDataDirEnvValue, resolveProdDataDir } from "@bb/config/runtime";
import {
  buildPluginApp,
  buildPluginServer,
  resolvePluginBuildToolchain,
  type PluginBuildToolchain,
} from "@bb/plugin-build";
import { createCliBbSdk } from "../client.js";
import { resolveBbCliVersion } from "../version.js";

export const USER_EXTENSIONS_PLUGIN_ID = "user-bento-widgets";
export const USER_EXTENSIONS_PACKAGE_NAME = "bb-plugin-user-bento-widgets";

export interface InitBentoExtensionsOptions {
  dir?: string;
  install?: boolean;
  syncTypes?: boolean;
  serverUrl?: string;
  bbVersion?: string;
  toolchain?: PluginBuildToolchain;
}

export interface InitBentoExtensionsResult {
  dir: string;
  pluginId: string;
  createdFiles: string[];
  skippedFiles: string[];
  typesSynced: boolean;
  zodLinked: boolean;
  installed: boolean;
  builtFiles: string[];
}

const require = createRequire(import.meta.url);

function toolchainBaseDir(): string {
  const configured = process.env.BB_DATA_DIR;
  const dataDir =
    configured === undefined || configured.trim().length === 0
      ? resolveProdDataDir({ homeDir: homedir() })
      : parseDataDirEnvValue({ homeDir: homedir(), rawDataDir: configured });
  return join(dataDir, "plugins");
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function findBundledSdkTypesDir(): Promise<string | null> {
  const candidates: string[] = [];
  try {
    const pkgJson = require.resolve("@get-bb/plugin-sdk/package.json");
    candidates.push(join(dirname(pkgJson), "bundled-types"));
  } catch {
  }
  const moduleDir = dirname(fileURLToPath(import.meta.url));
  candidates.push(
    resolve(moduleDir, "..", "..", "..", "..", "packages", "plugin-sdk", "bundled-types"),
    resolve(moduleDir, "..", "..", "..", "packages", "plugin-sdk", "bundled-types"),
  );
  for (const dir of candidates) {
    if (await pathExists(join(dir, "bb-plugin-sdk.d.ts"))) {
      return dir;
    }
  }
  return null;
}

const FALLBACK_DTS = `declare module "@get-bb/plugin-sdk" {
  export interface BbPluginApi {
    log: { info(msg: string): void; warn(msg: string): void; error(msg: string): void };
    rpc: { register(contract: unknown, handlers: Record<string, unknown>, options?: { experimental_discoverable?: boolean }): void };
    agents: { configure(provider: (ctx: unknown) => unknown): void; contributeInstructions(provider: (ctx: unknown) => string | null): void };
    cli: { register(spec: unknown): void };
    background: { schedule(name: string, options: { cron: string; run: () => Promise<void> | void }): void };
    events: { on(name: string, listener: (event: unknown) => void): void };
    sdk: { plugins: { callRpc(args: { pluginId: string; method: string; input?: unknown }): Promise<unknown> } };
  }
  export function defineRpcContract<T extends Record<string, unknown>>(contract: T): T;
}

declare module "@get-bb/plugin-sdk/app" {
  import type { ReactNode } from "react";
  export type PluginBentoWidgetScope = "office" | "project" | "session";
  export interface PluginBentoWidgetRenderProps {
    scope: PluginBentoWidgetScope;
    projectId?: string;
    threadId?: string;
    width: number;
    height: number;
  }
  export interface PluginBentoWidgetRegistration {
    id: string;
    title: string;
    description?: string;
    icon?: string;
    scopes: ReadonlyArray<PluginBentoWidgetScope>;
    projectIds?: ReadonlyArray<string>;
    sizes?: ReadonlyArray<readonly [number, number]>;
    minCols?: number;
    minRows?: number;
    mobilePriority?: 1 | 2 | 3 | 4 | "hidden";
    mobileSize?: readonly [number, number];
    openTarget?: string;
    render: (props: PluginBentoWidgetRenderProps) => ReactNode;
  }
  export interface PluginAppBuilder {
    slots: {
      bentoWidget(registration: PluginBentoWidgetRegistration): void;
      navPanel(registration: Record<string, unknown>): void;
      experimental_tab(registration: Record<string, unknown>): void;
      experimental_threadHeaderRow(registration: Record<string, unknown>): void;
    };
    composer: { customize(spec: Record<string, unknown>): void };
    commands: { register(command: Record<string, unknown>): void };
  }
  export function definePluginApp(setup: (app: PluginAppBuilder) => void): unknown;
}
`;

const REQUIRED_SDK_DTS_FILES = [
  "bb-plugin-sdk.d.ts",
  "bb-plugin-sdk-app.d.ts",
] as const;

async function syncLocalSdkTypes(targetDir: string): Promise<boolean> {
  const destDir = join(targetDir, "types", "gg-plugin-sdk");
  await mkdir(destDir, { recursive: true });
  const bundledDir = await findBundledSdkTypesDir();
  if (bundledDir === null) {
    await writeFile(join(destDir, "gg-bento-fallback.d.ts"), FALLBACK_DTS);
    return true;
  }
  await Promise.all(
    REQUIRED_SDK_DTS_FILES.map((fileName) =>
      copyFile(join(bundledDir, fileName), join(destDir, fileName)),
    ),
  );
  return true;
}

async function resolveHostZodDir(): Promise<string | null> {
  try {
    return dirname(require.resolve("zod/package.json"));
  } catch {
  }
  try {
    let current = dirname(require.resolve("zod"));
    for (let i = 0; i < 6; i += 1) {
      const pkgPath = join(current, "package.json");
      if (await pathExists(pkgPath)) {
        const parsed = JSON.parse(await readFile(pkgPath, "utf8")) as {
          name?: string;
        };
        if (parsed.name === "zod") return current;
      }
      const parent = dirname(current);
      if (parent === current) break;
      current = parent;
    }
  } catch {
  }
  return null;
}

async function ensureHostZodLink(targetDir: string): Promise<boolean> {
  const linkPath = join(targetDir, "node_modules", "zod");
  if (await pathExists(join(linkPath, "package.json"))) {
    return true;
  }
  const zodDir = await resolveHostZodDir();
  if (zodDir === null) return false;
  try {
    const stat = await lstat(linkPath);
    if (stat.isSymbolicLink()) {
      await rm(linkPath, { force: true });
    } else {
      return false;
    }
  } catch {
  }
  await mkdir(dirname(linkPath), { recursive: true });
  await symlink(zodDir, linkPath, "junction");
  return true;
}

async function scaffoldFiles(
  targetDir: string,
  hasBundledTypes: boolean,
): Promise<{ createdFiles: string[]; skippedFiles: string[] }> {
  const createdFiles: string[] = [];
  const skippedFiles: string[] = [];

  const pathsMap = hasBundledTypes
    ? {
        "@get-bb/plugin-sdk": ["./types/gg-plugin-sdk/bb-plugin-sdk.d.ts"],
        "@get-bb/plugin-sdk/app": ["./types/gg-plugin-sdk/bb-plugin-sdk-app.d.ts"],
      }
    : {
        "@get-bb/plugin-sdk": ["./types/gg-plugin-sdk/gg-bento-fallback.d.ts"],
        "@get-bb/plugin-sdk/app": ["./types/gg-plugin-sdk/gg-bento-fallback.d.ts"],
      };

  const files: ReadonlyArray<readonly [string, string]> = [
    [
      "package.json",
      `${JSON.stringify(
        {
          name: USER_EXTENSIONS_PACKAGE_NAME,
          version: "0.1.0",
          private: true,
          type: "module",
          engines: {
            bb: ">=0.0",
            bbPluginSdk: ">=0.6.0",
          },
          bb: {
            name: "User Bento Extensions",
            description:
              "Local self-extending Bento widgets, tabs, tools, and CLI commands.",
            branding: {
              icon: "Sparkles",
            },
            server: "./server.ts",
            app: "./app.tsx",
          },
          keywords: ["bb-plugin"],
        },
        null,
        2,
      )}\n`,
    ],
    [
      "tsconfig.json",
      `${JSON.stringify(
        {
          compilerOptions: {
            strict: true,
            target: "ES2022",
            module: "ESNext",
            moduleResolution: "Bundler",
            jsx: "react-jsx",
            noEmit: true,
            skipLibCheck: true,
            paths: pathsMap,
          },
          include: ["./**/*.ts", "./**/*.tsx"],
        },
        null,
        2,
      )}\n`,
    ],
    [
      "server.ts",
      `import { defineRpcContract, type BbPluginApi } from "@get-bb/plugin-sdk";
import { z } from "zod";
import { registerCustomBackend } from "./extensions/backend.js";

// Frontend widgets read discoverable RPCs from other plugins directly via
// experimental_useRpcQuery({ pluginId, contract, method, input }).
export const userBentoExtensionsRpcContract = defineRpcContract({
  ping: {
    input: z.null(),
    output: z.object({ ok: z.literal(true) }),
  },
});

export default async function plugin(bb: BbPluginApi) {
  bb.rpc.register(
    userBentoExtensionsRpcContract,
    {
      ping() {
        return { ok: true };
      },
    },
    { experimental_discoverable: true },
  );

  await registerCustomBackend(bb);
}
`,
    ],
    [
      "extensions/backend.ts",
      `import type { BbPluginApi } from "@get-bb/plugin-sdk";

export async function registerCustomBackend(_bb: BbPluginApi): Promise<void> {}
`,
    ],
    [
      "extensions/frontend.ts",
      `import type { PluginAppBuilder } from "@get-bb/plugin-sdk/app";

export function registerCustomFrontend(_app: PluginAppBuilder): void {}
`,
    ],
    [
      "widgets/index.ts",
      `import type { PluginBentoWidgetRegistration } from "@get-bb/plugin-sdk/app";

export const CUSTOM_BENTO_WIDGETS: readonly PluginBentoWidgetRegistration[] = [];
`,
    ],
    [
      "app.tsx",
      `import { definePluginApp } from "@get-bb/plugin-sdk/app";
import { registerCustomFrontend } from "./extensions/frontend.js";
import { CUSTOM_BENTO_WIDGETS } from "./widgets/index.js";

export default definePluginApp((app) => {
  for (const widget of CUSTOM_BENTO_WIDGETS) {
    app.slots.bentoWidget(widget);
  }
  registerCustomFrontend(app);
});
`,
    ],
    [
      "README.md",
      `# User Bento Extensions (\`${USER_EXTENSIONS_PLUGIN_ID}\`)

Локальный контейнер саморасширения BB IDE (без \`npm install\` и без пересборки \`GG.app\`).

- \`widgets/*.tsx\` + \`widgets/index.ts\` — ваши нативные Bento-виджеты (\`PluginBentoWidgetRegistration\`).
- \`extensions/frontend.ts\` — дополнительные вкладки сессий, строки хедера, действия композера и команды палитры.
- \`extensions/backend.ts\` — свои RPC, агентские тулы (\`bb.agents.configure\`), CLI и расписания.

Сборка и горячее применение без перезапуска:

\`\`\`sh
bb plugin build ~/.bb/bento-widgets
bb plugin reload ${USER_EXTENSIONS_PLUGIN_ID}
bb bento widgets --json
bb bento layout add --widget plugin:${USER_EXTENSIONS_PLUGIN_ID}:<id> --device all --json
\`\`\`
`,
    ],
  ];

  for (const [relPath, content] of files) {
    const absPath = join(targetDir, relPath);
    if (await pathExists(absPath)) {
      skippedFiles.push(relPath);
      continue;
    }
    await mkdir(dirname(absPath), { recursive: true });
    await writeFile(absPath, content);
    createdFiles.push(relPath);
  }

  return { createdFiles, skippedFiles };
}

export async function initBentoExtensions(
  options: InitBentoExtensionsOptions = {},
): Promise<InitBentoExtensionsResult> {
  const targetDir = resolve(
    options.dir ?? join(homedir(), ".bb", "bento-widgets"),
  );
  await mkdir(targetDir, { recursive: true });

  const hasBundledTypes = (await findBundledSdkTypesDir()) !== null;
  const typesSynced = await syncLocalSdkTypes(targetDir);
  const zodLinked = await ensureHostZodLink(targetDir);

  let createdFiles: string[] = [];
  let skippedFiles: string[] = [];
  if (!options.syncTypes) {
    const scaffolded = await scaffoldFiles(targetDir, hasBundledTypes);
    createdFiles = scaffolded.createdFiles;
    skippedFiles = scaffolded.skippedFiles;
  }

  const builtFiles: string[] = [];
  let installed = false;

  if (options.install) {
    const bbVersion = options.bbVersion ?? resolveBbCliVersion();
    const toolchain =
      options.toolchain ?? (await resolvePluginBuildToolchain(toolchainBaseDir()));
    const server = await buildPluginServer(targetDir, bbVersion, toolchain, {
      hostProvidedZod: true,
    });
    const app = await buildPluginApp(targetDir, bbVersion, toolchain, {
      minify: true,
      hostProvidedZod: true,
    });
    builtFiles.push(
      server.jsPath,
      server.metaPath,
      app.jsPath,
      app.cssPath,
      app.metaPath,
    );

    const serverUrl = options.serverUrl ?? loadCliConfig().BB_SERVER_URL;
    const sdk = createCliBbSdk(serverUrl);
    const { plugins } = await sdk.plugins.list();
    const existing = plugins.find((p) => p.id === USER_EXTENSIONS_PLUGIN_ID);
    if (existing) {
      if (!existing.enabled) {
        await sdk.plugins.enable({ pluginId: USER_EXTENSIONS_PLUGIN_ID });
      }
      await sdk.plugins.reload({ pluginId: USER_EXTENSIONS_PLUGIN_ID });
    } else {
      const entry = await sdk.plugins.install({ source: targetDir });
      if (!entry.enabled) {
        await sdk.plugins.enable({ pluginId: entry.id });
      }
    }
    installed = true;
  }

  return {
    dir: targetDir,
    pluginId: USER_EXTENSIONS_PLUGIN_ID,
    createdFiles,
    skippedFiles,
    typesSynced,
    zodLinked,
    installed,
    builtFiles,
  };
}
