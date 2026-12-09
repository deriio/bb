import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Command } from "commander";
import {
  getUiPreferenceDefault,
  parseUiPreferenceValue,
  UI_PREFERENCE_KEYS,
  type UiPreferenceKey,
} from "@bb/domain";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerBentoCommands } from "../commands/bento.js";

interface MockPreferencesMap {
  [key: string]: { revision: number; value: unknown };
}

function makeInitialPreferences(): MockPreferencesMap {
  const entries: MockPreferencesMap = {};
  for (const key of UI_PREFERENCE_KEYS) {
    entries[key] = { revision: 0, value: getUiPreferenceDefault(key) };
  }
  return entries;
}

function makeSamplePlugins() {
  return [
    {
      id: "deploy",
      source: "path:/plugins/deploy",
      rootDir: "/plugins/deploy",
      version: "0.1.0",
      provenance: "direct",
      isOrphanedBuiltin: false,
      publisherLabel: null,
      sourceDisplay: "Local",
      sourceNotice: null,
      updateState: {},
      enabled: true,
      description: "Deploy tracker",
      name: "Deploy",
      screenshots: [],
      collections: [],
      icon: "Rocket",
      iconUrl: null,
      status: "running",
      statusDetail: null,
      handlerStats: { count: 0, totalMs: 0, maxMs: 0, errorCount: 0 },
      services: [],
      schedules: [],
      cliCommand: null,
      capabilities: [],
      hasSettings: false,
      app: {
        hasApp: true,
        bundle: {
          jsUrl: "/api/v1/plugin-app-assets/abc/app.js",
          cssUrl: null,
          jsBytes: 1200,
          hash: "abc",
          sdkMajor: 0,
          sdkVersion: "0.6.205",
          compatible: true,
          runtimeSlots: ["react"],
          staticChunkUrls: [],
          lazyChunkUrls: [],
          lazyRuntimeSlots: [],
          bentoWidgets: [
            {
              id: "status",
              title: "Deploy Status",
              description: "Checks production release health",
              icon: "Rocket",
              scopes: ["office", "project"],
              projectIds: ["proj_alpha"],
              sizes: [[4, 2]],
              minCols: 2,
              minRows: 1,
              mobilePriority: 1,
              mobileSize: [2, 2],
              openTarget: "deploy",
            },
          ],
          navPanels: [
            {
              id: "deploy-panel",
              title: "Deploy",
              icon: "Rocket",
              path: "deploy",
            },
          ],
        },
      },
      logoUrl: null,
      logoDarkUrl: null,
      providerIds: [],
      icons: {},
    },
    {
      id: "docs",
      source: "path:/plugins/docs",
      rootDir: "/plugins/docs",
      version: "0.1.0",
      provenance: "builtin",
      isOrphanedBuiltin: false,
      publisherLabel: null,
      sourceDisplay: "Builtin",
      sourceNotice: null,
      updateState: {},
      enabled: true,
      description: "Docs",
      name: "Docs",
      screenshots: [],
      collections: [],
      icon: "Book",
      iconUrl: null,
      status: "running",
      statusDetail: null,
      handlerStats: { count: 0, totalMs: 0, maxMs: 0, errorCount: 0 },
      services: [],
      schedules: [],
      cliCommand: null,
      capabilities: [],
      hasSettings: false,
      app: {
        hasApp: true,
        bundle: {
          jsUrl: "/api/v1/plugin-app-assets/def/app.js",
          cssUrl: null,
          jsBytes: 1200,
          hash: "def",
          sdkMajor: 0,
          sdkVersion: "0.6.205",
          compatible: true,
          runtimeSlots: ["react"],
          staticChunkUrls: [],
          lazyChunkUrls: [],
          lazyRuntimeSlots: [],
          navPanels: [
            {
              id: "docs-panel",
              title: "Docs Hub",
              icon: "Book",
              path: "docs",
            },
          ],
        },
      },
      logoUrl: null,
      logoDarkUrl: null,
      providerIds: [],
      icons: {},
    },
  ];
}

async function readBodyJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<
    string,
    unknown
  >;
}

describe("bb bento CLI commands", () => {
  let server: Server;
  let baseUrl: string;
  let preferences: MockPreferencesMap;
  let simulateFirstConflict = false;
  let logs: string[];

  beforeEach(async () => {
    preferences = makeInitialPreferences();
    simulateFirstConflict = false;
    logs = [];
    vi.spyOn(console, "log").mockImplementation((...args: unknown[]) => {
      logs.push(args.map((arg) => String(arg)).join(" "));
    });
    vi.spyOn(console, "error").mockImplementation(() => {});

    server = createServer(async (req, res) => {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      if (req.method === "GET" && url.pathname === "/api/v1/plugins") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ plugins: makeSamplePlugins() }));
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/v1/preferences/ui") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ preferences }));
        return;
      }
      if (
        req.method === "PUT" &&
        url.pathname.startsWith("/api/v1/preferences/ui/")
      ) {
        const key = decodeURIComponent(
          url.pathname.slice("/api/v1/preferences/ui/".length),
        ) as UiPreferenceKey;
        const body = await readBodyJson(req);
        if (simulateFirstConflict) {
          simulateFirstConflict = false;
          preferences[key]!.revision += 1;
          res.writeHead(409, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Revision conflict" }));
          return;
        }
        const entry = preferences[key];
        if (!entry || body.expectedRevision !== entry.revision) {
          res.writeHead(409, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Revision conflict" }));
          return;
        }
        const parsed = parseUiPreferenceValue(key, body.value);
        if (!parsed.success) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: parsed.message }));
          return;
        }
        entry.revision += 1;
        entry.value = parsed.value;
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            key,
            revision: entry.revision,
            value: entry.value,
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolvePromise) => {
      server.listen(0, "127.0.0.1", () => resolvePromise());
    });
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await new Promise<void>((resolvePromise, rejectPromise) => {
      server.close((err) => (err ? rejectPromise(err) : resolvePromise()));
    });
  });

  async function runBento(args: string[]): Promise<unknown> {
    logs = [];
    const program = new Command();
    program.exitOverride();
    registerBentoCommands(
      program,
      () => baseUrl,
      () => ({ projectId: "proj_alpha", serverUrl: baseUrl }),
    );
    await program.parseAsync(["node", "bb", "bento", ...args]);
    const joined = logs.join("\n").trim();
    return args.includes("--json") ? JSON.parse(joined) : joined;
  }

  it("ensures every leaf command supports --json", () => {
    const program = new Command();
    registerBentoCommands(
      program,
      () => baseUrl,
      () => ({ serverUrl: baseUrl }),
    );
    const leaves: Command[] = [];
    const walk = (cmd: Command) => {
      for (const sub of cmd.commands) {
        if (sub.commands.length === 0) leaves.push(sub);
        else walk(sub);
      }
    };
    walk(program);
    expect(leaves.length).toBeGreaterThanOrEqual(12);
    for (const leaf of leaves) {
      expect(
        leaf.options.some((opt) => opt.long === "--json"),
        `${leaf.name()} should expose --json`,
      ).toBe(true);
    }
  });

  it("lists builtin and plugin widgets filtered by projectIds", async () => {
    const alpha = (await runBento([
      "widgets",
      "--project",
      "proj_alpha",
      "--json",
    ])) as { widgets: Array<{ id: string; mobilePriority?: number | string }> };
    expect(alpha.widgets.some((w) => w.id === "plugin:deploy:status")).toBe(true);
    expect(alpha.widgets.some((w) => w.id === "plugin-auto:docs:docs-panel")).toBe(
      true,
    );
    expect(
      alpha.widgets.find((w) => w.id === "plugin:deploy:status")?.mobilePriority,
    ).toBe(1);

    const beta = (await runBento([
      "widgets",
      "--project",
      "proj_beta",
      "--json",
    ])) as { widgets: Array<{ id: string }> };
    expect(beta.widgets.some((w) => w.id === "plugin:deploy:status")).toBe(false);
    expect(beta.widgets.some((w) => w.id === "plugin-auto:docs:docs-panel")).toBe(
      true,
    );
  });

  it("adds, shows, replaces, auto-packs, and removes tiles across all 3 devices with 409 retry", async () => {
    simulateFirstConflict = true;
    const added = (await runBento([
      "layout",
      "add",
      "--widget",
      "plugin:deploy:status",
      "--project",
      "proj_alpha",
      "--json",
    ])) as {
      scopeKey: string;
      layouts: {
        desktop: Array<{ widgetId: string }>;
        tablet: Array<{ widgetId: string }>;
        mobile: Array<{ widgetId: string; y: number }>;
      };
    };

    expect(added.scopeKey).toBe("project:proj_alpha");
    expect(added.layouts.desktop.some((t) => t.widgetId === "plugin:deploy:status")).toBe(
      true,
    );
    expect(added.layouts.tablet.some((t) => t.widgetId === "plugin:deploy:status")).toBe(
      true,
    );
    const mobileTile = added.layouts.mobile.find(
      (t) => t.widgetId === "plugin:deploy:status",
    );
    expect(mobileTile).toBeDefined();

    const setTablet = (await runBento([
      "layout",
      "set",
      "--scope",
      "office",
      "--device",
      "tablet",
      "--tiles",
      JSON.stringify([
        { widgetId: "office-orchestrator", x: 1, y: 1, w: 6, h: 2 },
        { widgetId: "office-pulse", x: 1, y: 3, w: 3, h: 2 },
      ]),
      "--json",
    ])) as { device: string; placements: Array<{ widgetId: string; w: number }> };
    expect(setTablet.device).toBe("tablet");
    expect(setTablet.placements.map((p) => p.widgetId)).toEqual([
      "office-orchestrator",
      "office-pulse",
    ]);

    const repacked = (await runBento([
      "layout",
      "auto-layout",
      "--project",
      "proj_alpha",
      "--device",
      "mobile",
      "--json",
    ])) as { layouts: { mobile: Array<{ widgetId: string; y: number }> } };
    expect(
      repacked.layouts.mobile.some((t) => t.widgetId === "plugin:deploy:status"),
    ).toBe(true);

    const removed = (await runBento([
      "layout",
      "remove",
      "--widget",
      "plugin:deploy:status",
      "--project",
      "proj_alpha",
      "--device",
      "all",
      "--json",
    ])) as {
      layouts: {
        desktop: Array<{ widgetId: string }>;
        tablet: Array<{ widgetId: string }>;
        mobile: Array<{ widgetId: string }>;
      };
    };
    expect(removed.layouts.desktop.some((t) => t.widgetId === "plugin:deploy:status")).toBe(
      false,
    );
    expect(removed.layouts.tablet.some((t) => t.widgetId === "plugin:deploy:status")).toBe(
      false,
    );
    expect(removed.layouts.mobile.some((t) => t.widgetId === "plugin:deploy:status")).toBe(
      false,
    );
  });

  it("applies named 3-device presets and updates projectPresets", async () => {
    const result = (await runBento([
      "layout",
      "preset",
      "ops",
      "--json",
    ])) as {
      scopeKey: string;
      projectId: string;
      preset: string;
      layouts: {
        desktop: Array<{ widgetId: string; w: number }>;
        tablet: Array<{ widgetId: string }>;
        mobile: Array<{ widgetId: string }>;
      };
    };

    expect(result.projectId).toBe("proj_alpha");
    expect(result.scopeKey).toBe("project:proj_alpha");
    expect(result.preset).toBe("ops");
    expect(result.layouts.desktop[0]).toMatchObject({
      widgetId: "project-orchestrator",
      w: 5,
    });
    expect(result.layouts.mobile.length).toBeGreaterThan(0);
    expect(preferences["bento.projectPresets"]?.value).toEqual({
      proj_alpha: "ops",
    });
  });

  it("reads and updates bento.notes checklist and freeform text", async () => {
    const added = (await runBento([
      "notes",
      "add",
      "Verify bundle budget",
      "--scope",
      "office",
      "--json",
    ])) as {
      scopeKey: string;
      notes: { mode: string; items: Array<{ id: string; text: string; done: boolean }> };
    };
    expect(added.notes.items).toHaveLength(1);
    expect(added.notes.items[0]?.text).toBe("Verify bundle budget");
    expect(added.notes.items[0]?.done).toBe(false);

    const toggled = (await runBento([
      "notes",
      "toggle",
      "1",
      "--scope",
      "office",
      "--json",
    ])) as { notes: { items: Array<{ done: boolean }> } };
    expect(toggled.notes.items[0]?.done).toBe(true);

    const textSet = (await runBento([
      "notes",
      "set-text",
      "Weekly architecture priorities",
      "--scope",
      "office",
      "--json",
    ])) as { notes: { mode: string; noteText: string } };
    expect(textSet.notes.mode).toBe("note");
    expect(textSet.notes.noteText).toBe("Weekly architecture priorities");

    const shown = (await runBento(["notes", "show", "--json"])) as {
      notes: { noteText: string };
    };
    expect(shown.notes.noteText).toBe("Weekly architecture priorities");

    const cleared = (await runBento(["notes", "clear", "--json"])) as {
      notes: { items: unknown[]; noteText: string };
    };
    expect(cleared.notes.items).toEqual([]);
    expect(cleared.notes.noteText).toBe("");
  });
});
