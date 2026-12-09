import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  extractPluginUiCatalog,
  extractUiCatalogFromSource,
} from "./extract-ui-catalog.js";

const tempDirs: string[] = [];

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true });
  }
});

describe("extractUiCatalogFromSource", () => {
  it("extracts literal bentoWidget and navPanel registrations with JSX and comments", () => {
    const source = `
      import { definePluginApp } from "@get-bb/plugin-sdk/app";
      export default definePluginApp((app) => {
        app.slots.navPanel({
          id: "tasks",
          title: "Tasks",
          icon: "ListTodo",
          path: "tasks",
          experimental_hideFromNavigation: true,
          component: TasksAppShell,
        });
        app.slots.bentoWidget({
          id: "deploy-health",
          title: "Deploy Status",
          description: "Checks CI & rollout status",
          icon: "Rocket",
          scopes: ["office", "project"] as const,
          projectIds: ["proj_alpha", "proj_beta"],
          sizes: [
            [4, 2],
            [2, 2],
          ] as const,
          minCols: 2,
          minRows: 1,
          mobilePriority: 1,
          mobileSize: [2, 2],
          openTarget: "deploy",
          render: ({ width }) => <div>Don't panic {width}</div>,
        });
      });
    `;

    const catalog = extractUiCatalogFromSource(source);
    expect(catalog.navPanels).toEqual([
      {
        id: "tasks",
        title: "Tasks",
        icon: "ListTodo",
        path: "tasks",
        hideFromNavigation: true,
      },
    ]);
    expect(catalog.bentoWidgets).toEqual([
      {
        id: "deploy-health",
        title: "Deploy Status",
        description: "Checks CI & rollout status",
        icon: "Rocket",
        scopes: ["office", "project"],
        projectIds: ["proj_alpha", "proj_beta"],
        sizes: [
          [4, 2],
          [2, 2],
        ],
        minCols: 2,
        minRows: 1,
        mobilePriority: 1,
        mobileSize: [2, 2],
        openTarget: "deploy",
      },
    ]);
  });

  it("extracts modular bentoWidget object definitions and minified JS booleans", () => {
    const source = `
      export const customWidget = {
        id: "notes-digest",
        title: "Дайджест",
        scopes: ["office", "session"],
        mobilePriority: "hidden",
        render: () => null,
      };
      e.slots.navPanel({id:"mini",title:"Mini",path:"mini",experimental_hideFromNavigation:!0,component:x});
    `;

    const catalog = extractUiCatalogFromSource(source);
    expect(catalog.bentoWidgets).toEqual([
      {
        id: "notes-digest",
        title: "Дайджест",
        scopes: ["office", "session"],
        mobilePriority: "hidden",
      },
    ]);
    expect(catalog.navPanels).toEqual([
      {
        id: "mini",
        title: "Mini",
        path: "mini",
        hideFromNavigation: true,
      },
    ]);
  });

  it("skips dynamic non-literal fields non-fatally", () => {
    const source = `
      const dynamicTitle = computeTitle();
      app.slots.bentoWidget({
        id: "dyn",
        title: dynamicTitle,
        scopes: ["office"],
        render: () => null,
      });
    `;

    const catalog = extractUiCatalogFromSource(source);
    expect(catalog.bentoWidgets).toEqual([]);
  });

  it("ignores widget-like patterns inside strings and comments and handles regex literals cleanly", () => {
    const source = `
      const exampleDoc = \`app.slots.bentoWidget({ id: "fake-str", title: "Fake", scopes: ["office"], render: () => null });\`;
      /*
        export const fakeCommentWidget = {
          id: "fake-comment",
          title: "Fake Comment",
          scopes: ["office"],
          render: () => null,
        };
      */
      export const realWidget = {
        id: "real-regex-widget",
        title: "Regex Safe",
        scopes: ["office"],
        render: () => (/}'\"/.test("a") ? <span>ok</span> : null),
      };
    `;

    const catalog = extractUiCatalogFromSource(source);
    expect(catalog.bentoWidgets).toEqual([
      {
        id: "real-regex-widget",
        title: "Regex Safe",
        scopes: ["office"],
      },
    ]);
  });

  it("handles pathological whitespace after open braces in linear time without backtracking", () => {
    const source = `const cfg = {${" \n\t ".repeat(3000)}otherKey: 123};`;
    const startedAt = performance.now();
    const catalog = extractUiCatalogFromSource(source);
    const elapsedMs = performance.now() - startedAt;

    expect(catalog.bentoWidgets).toEqual([]);
    expect(catalog.navPanels).toEqual([]);
    expect(elapsedMs).toBeLessThan(150);
  });
});

describe("extractPluginUiCatalog", () => {
  it("combines multiple source files and package.json manifest metadata", async () => {
    const rootDir = await mkdtemp(join(tmpdir(), "bb-extract-catalog-"));
    tempDirs.push(rootDir);
    const widgetFile = join(rootDir, "widget.tsx");
    const appFile = join(rootDir, "app.tsx");

    await writeFile(
      widgetFile,
      `
      export const myWidget = {
        id: "build-radar",
        title: "Build Radar",
        scopes: ["project"],
        mobilePriority: 2,
        render: () => <span>ok</span>,
      };
      `,
    );
    await writeFile(
      appFile,
      `
      app.slots.navPanel({
        id: "radar",
        title: "Radar Panel",
        icon: "Activity",
        path: "radar",
        component: () => null,
      });
      `,
    );
    await writeFile(
      join(rootDir, "package.json"),
      JSON.stringify({
        name: "bb-plugin-radar",
        version: "0.1.0",
        bentoWidgets: [
          {
            id: "build-radar",
            title: "Build Radar",
            description: "Live build pipeline monitor",
            scopes: ["project"],
            projectIds: ["proj_1"],
            mobilePriority: 1,
            mobileSize: [2, 2],
          },
        ],
      }),
    );

    const catalog = await extractPluginUiCatalog({
      rootDir,
      sourceFiles: [widgetFile, appFile],
    });

    expect(catalog.bentoWidgets).toEqual([
      {
        id: "build-radar",
        title: "Build Radar",
        description: "Live build pipeline monitor",
        scopes: ["project"],
        projectIds: ["proj_1"],
        mobilePriority: 1,
        mobileSize: [2, 2],
      },
    ]);
    expect(catalog.navPanels).toEqual([
      {
        id: "radar",
        title: "Radar Panel",
        icon: "Activity",
        path: "radar",
      },
    ]);
  });

  it("only falls back to builtJs when sourceFiles yield nothing and skips standalone scan on builtJs", async () => {
    const rootDir = await mkdtemp(join(tmpdir(), "bb-extract-fallback-"));
    tempDirs.push(rootDir);
    const srcFile = join(rootDir, "app.tsx");
    await writeFile(
      srcFile,
      `app.slots.bentoWidget({ id: "from-src", title: "Source Widget", scopes: ["office"], render: () => null });`,
    );

    const skippedFallback = await extractPluginUiCatalog({
      rootDir,
      sourceFiles: [srcFile],
      builtJs: `e.slots.bentoWidget({id:"from-built",title:"Built Only",scopes:["office"],render:()=>null});`,
    });
    expect(skippedFallback.bentoWidgets.map((w) => w.id)).toEqual(["from-src"]);

    const usedFallback = await extractPluginUiCatalog({
      rootDir,
      sourceFiles: [],
      builtJs: `
        const dep={id:"vendor-obj",title:"Vendor",scopes:["office"],render:()=>null};
        e.slots.bentoWidget({id:"from-built",title:"Built Widget",scopes:["project"],render:()=>null});
      `,
    });
    expect(usedFallback.bentoWidgets.map((w) => w.id)).toEqual(["from-built"]);
  });
});
