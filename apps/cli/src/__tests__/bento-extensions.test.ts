import {
  access,
  lstat,
  mkdtemp,
  mkdir,
  readdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildPluginApp,
  buildPluginServer,
  resolvePluginBuildToolchain,
} from "@bb/plugin-build";
import {
  initBentoExtensions,
  USER_EXTENSIONS_PACKAGE_NAME,
  USER_EXTENSIONS_PLUGIN_ID,
} from "../commands/bento-extensions.js";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("bb bento init-extensions & zero-install build", () => {
  it("scaffolds idempotently, links host zod + SDK types, and compiles with extracted bentoWidgets metadata", async () => {
    const extDir = await mkdtemp(join(tmpdir(), "bb-bento-ext-"));
    tempDirs.push(extDir);

    const first = await initBentoExtensions({
      dir: extDir,
      bbVersion: "0.0.0-test",
    });

    expect(first.pluginId).toBe(USER_EXTENSIONS_PLUGIN_ID);
    expect(first.typesSynced).toBe(true);
    expect(first.zodLinked).toBe(true);
    expect(first.createdFiles).toEqual(
      expect.arrayContaining([
        "package.json",
        "tsconfig.json",
        "server.ts",
        "extensions/backend.ts",
        "extensions/frontend.ts",
        "widgets/index.ts",
        "app.tsx",
        "README.md",
      ]),
    );

    const pkg = JSON.parse(
      await readFile(join(extDir, "package.json"), "utf8"),
    ) as { name: string };
    expect(pkg.name).toBe(USER_EXTENSIONS_PACKAGE_NAME);

    const zodLinkStat = await lstat(join(extDir, "node_modules", "zod"));
    expect(zodLinkStat.isSymbolicLink() || zodLinkStat.isDirectory()).toBe(true);

    const generatedServer = await readFile(join(extDir, "server.ts"), "utf8");
    expect(generatedServer).not.toContain("proxyPluginRpc");

    const syncedTypeFiles = (
      await readdir(join(extDir, "types", "gg-plugin-sdk"))
    ).sort();
    expect(syncedTypeFiles).toEqual([
      "bb-plugin-sdk-app.d.ts",
      "bb-plugin-sdk.d.ts",
    ]);

    const sdkDts = await readFile(
      join(extDir, "types", "gg-plugin-sdk", "bb-plugin-sdk-app.d.ts"),
      "utf8",
    );
    expect(sdkDts).toContain("mobilePriority");

    const customBackendMarker = `import type { BbPluginApi } from "@get-bb/plugin-sdk";\nexport async function registerCustomBackend(bb: BbPluginApi): Promise<void> { bb.log.info("custom-preserved"); }\n`;
    await writeFile(join(extDir, "extensions", "backend.ts"), customBackendMarker);

    const second = await initBentoExtensions({
      dir: extDir,
      bbVersion: "0.0.0-test",
    });
    expect(second.createdFiles).toEqual([]);
    expect(
      await readFile(join(extDir, "extensions", "backend.ts"), "utf8"),
    ).toBe(customBackendMarker);

    await writeFile(
      join(extDir, "widgets", "deploy-pulse.tsx"),
      `import type { PluginBentoWidgetRegistration } from "@get-bb/plugin-sdk/app";

function DeployPulseBody() {
  return <div className="flex flex-col text-xs">OK</div>;
}

export const deployPulseWidget: PluginBentoWidgetRegistration = {
  id: "deploy-pulse",
  title: "Пульс деплоя",
  description: "Живой статус последнего релиза",
  icon: "Rocket",
  scopes: ["office", "project"],
  projectIds: ["proj_demo"],
  sizes: [
    [4, 2],
    [2, 2],
  ],
  minCols: 2,
  minRows: 1,
  mobilePriority: 1,
  mobileSize: [2, 2],
  openTarget: "/projects/proj_demo",
  render: DeployPulseBody,
};
`,
    );
    await writeFile(
      join(extDir, "widgets", "index.ts"),
      `import type { PluginBentoWidgetRegistration } from "@get-bb/plugin-sdk/app";
import { deployPulseWidget } from "./deploy-pulse.js";

export const CUSTOM_BENTO_WIDGETS: readonly PluginBentoWidgetRegistration[] = [
  deployPulseWidget,
];
`,
    );

    const toolchain = await resolvePluginBuildToolchain(
      join(tmpdir(), "bb-toolchain-unused"),
    );
    const serverBuilt = await buildPluginServer(
      extDir,
      "0.0.0-test",
      toolchain,
    );
    const appBuilt = await buildPluginApp(extDir, "0.0.0-test", toolchain);

    const serverJs = await readFile(serverBuilt.jsPath, "utf8");
    const appJs = await readFile(appBuilt.jsPath, "utf8");
    const appCss = await readFile(appBuilt.cssPath, "utf8");
    const appMeta = JSON.parse(await readFile(appBuilt.metaPath, "utf8")) as {
      pluginId: string;
      bentoWidgets?: Array<Record<string, unknown>>;
    };

    expect(serverJs.length).toBeGreaterThan(0);
    expect(appJs).toContain("deploy-pulse");
    expect(appCss.length).toBeGreaterThan(0);
    expect(appMeta.pluginId).toBe(USER_EXTENSIONS_PLUGIN_ID);
    expect(appMeta.bentoWidgets).toEqual([
      {
        id: "deploy-pulse",
        title: "Пульс деплоя",
        description: "Живой статус последнего релиза",
        icon: "Rocket",
        scopes: ["office", "project"],
        projectIds: ["proj_demo"],
        sizes: [
          [4, 2],
          [2, 2],
        ],
        minCols: 2,
        minRows: 1,
        mobilePriority: 1,
        mobileSize: [2, 2],
        openTarget: "/projects/proj_demo",
      },
    ]);
  });

  it("replaces broken zod symlinks during --sync-types", async () => {
    const extDir = await mkdtemp(join(tmpdir(), "bb-bento-ext-broken-"));
    tempDirs.push(extDir);

    await mkdir(join(extDir, "node_modules"), { recursive: true });
    await symlink("/nonexistent/zod-target", join(extDir, "node_modules", "zod"));

    const repaired = await initBentoExtensions({
      dir: extDir,
      syncTypes: true,
      bbVersion: "0.0.0-test",
    });
    expect(repaired.zodLinked).toBe(true);
    await expect(
      access(join(extDir, "node_modules", "zod", "package.json")),
    ).resolves.toBeUndefined();
  });
});
