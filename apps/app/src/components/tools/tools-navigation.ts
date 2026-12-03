import { t } from "@bb/i18n";
import { matchPath } from "react-router-dom";
import {
  getPluginsRoutePath,
  getRegistrySkillsRoutePath,
  getSkillsRoutePath,
  PLUGIN_DETAIL_ROUTE_PATH,
  REGISTRY_SKILLS_ROUTE_PATH,
  REGISTRY_SKILL_DETAIL_ROUTE_PATH,
  SKILL_DETAIL_ROUTE_PATH,
  SETTINGS_PLUGINS_ROUTE_PATH,
  isPluginsRoutePath,
  isSkillsRoutePath,
} from "@/lib/route-paths";

export type ToolsSectionId = "skills" | "plugins";

export const TOOLS_PAGE_BAND_CLASSES = "mx-auto w-full max-w-5xl px-4 md:px-5";

interface ToolsSectionDefinition {
  id: ToolsSectionId;
  to: string;
}

const TOOLS_SECTIONS = {
  skills: {
    id: "skills",
    to: getSkillsRoutePath(),
  },
  plugins: {
    id: "plugins",
    to: getPluginsRoutePath(),
  },
} satisfies Record<ToolsSectionId, ToolsSectionDefinition>;

function toolsSectionLabel(id: ToolsSectionId): string {
  return id === "plugins"
    ? t("tools.nav.plugins", "Plugins")
    : t("tools.nav.skills", "Skills");
}

function toolsOwnedCollectionLabel(id: ToolsSectionId): string {
  return id === "plugins"
    ? t("tools.nav.installed", "Installed")
    : t("tools.nav.mySkills", "My skills");
}

const TOOLS_OWNED_COLLECTION_VIEW = {
  skills: "library",
  plugins: "installed",
} as const satisfies Record<ToolsSectionId, string>;

export function getToolsOwnedCollectionRoutePath(id: ToolsSectionId): string {
  return id === "plugins"
    ? SETTINGS_PLUGINS_ROUTE_PATH
    : `${TOOLS_SECTIONS[id].to}?view=${TOOLS_OWNED_COLLECTION_VIEW[id]}`;
}

interface ToolsBreadcrumbSegment {
  label: string;
  to?: string;
}

function resolvePluginCreateBreadcrumbs(
  pathname: string,
  search: string,
): ToolsBreadcrumbSegment[] | null {
  if (
    pathname !== TOOLS_SECTIONS.plugins.to ||
    new URLSearchParams(search).get("view") !== "create"
  ) {
    return null;
  }
  return [
    { label: t("tools.nav.plugins", "Plugins"), to: getPluginsRoutePath() },
    { label: t("tools.nav.createPlugin", "Create a plugin") },
  ];
}

function belongsToRoute(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function resolveToolsSection(pathname: string): ToolsSectionId {
  if (belongsToRoute(pathname, TOOLS_SECTIONS.plugins.to)) return "plugins";
  return "skills";
}

function routeResourceLabel(value: string | undefined, fallback: string) {
  if (!value) return fallback;
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {}
  const segments = decoded.split("/").filter(Boolean);
  return segments.at(-1) ?? fallback;
}

function sectionCrumb(id: ToolsSectionId): ToolsBreadcrumbSegment {
  const section = TOOLS_SECTIONS[id];
  return { label: toolsSectionLabel(id), to: section.to };
}

function collectionCrumb(
  id: ToolsSectionId,
  label: string = toolsOwnedCollectionLabel(id),
  to = getToolsOwnedCollectionRoutePath(id),
): ToolsBreadcrumbSegment {
  return { label, to };
}

const DETAIL_ROUTES = [
  {
    pattern: REGISTRY_SKILL_DETAIL_ROUTE_PATH,
    section: "skills",
    collectionKind: "browse",
    param: "registrySkillId",
  },
  {
    pattern: SKILL_DETAIL_ROUTE_PATH,
    section: "skills",
    collectionKind: "owned",
    param: "skillId",
  },
  {
    pattern: PLUGIN_DETAIL_ROUTE_PATH,
    section: "plugins",
    collectionKind: "owned",
    param: "pluginId",
  },
] as const;

export function resolveToolsBreadcrumbs(
  pathname: string,
  search = "",
  resourceLabel?: string | null,
): ToolsBreadcrumbSegment[] | null {
  const view = new URLSearchParams(search).get("view");
  const pluginCreateBreadcrumbs = resolvePluginCreateBreadcrumbs(
    pathname,
    search,
  );
  if (pluginCreateBreadcrumbs !== null) {
    return pluginCreateBreadcrumbs;
  }
  if (pathname === REGISTRY_SKILLS_ROUTE_PATH) {
    return [
      sectionCrumb("skills"),
      { label: t("tools.nav.browse", "Browse") },
    ];
  }

  for (const section of [TOOLS_SECTIONS.plugins, TOOLS_SECTIONS.skills]) {
    if (pathname === section.to) {
      return [
        sectionCrumb(section.id),
        {
          label:
            view === TOOLS_OWNED_COLLECTION_VIEW[section.id]
              ? toolsOwnedCollectionLabel(section.id)
              : t("tools.nav.browse", "Browse"),
        },
      ];
    }
  }

  for (const detail of DETAIL_ROUTES) {
    const match = matchPath(detail.pattern, pathname);
    if (!match) continue;
    const collection =
      detail.collectionKind === "browse"
        ? collectionCrumb(
            "skills",
            t("tools.nav.browse", "Browse"),
            getRegistrySkillsRoutePath(),
          )
        : detail.section === "plugins" &&
            view !== TOOLS_OWNED_COLLECTION_VIEW.plugins
          ? collectionCrumb(
              "plugins",
              t("tools.nav.browse", "Browse"),
              getPluginsRoutePath(),
            )
          : collectionCrumb(detail.section);
    const fallback =
      detail.section === "plugins"
        ? t("tools.nav.pluginFallback", "Plugin")
        : t("tools.nav.skillFallback", "Skill");
    return [
      sectionCrumb(detail.section),
      collection,
      {
        label:
          resourceLabel ??
          routeResourceLabel(match.params[detail.param], fallback),
      },
    ];
  }

  return null;
}

interface ResourcePageDefinition {
  id:
    | "plugins-browse"
    | "plugins-installed"
    | "skills-browse"
    | "skills-library";
  label: string;
  to: string;
}

export function getPluginPages(): readonly ResourcePageDefinition[] {
  return [
    {
      id: "plugins-browse",
      label: t("tools.nav.browsePlugins", "Browse plugins"),
      to: TOOLS_SECTIONS.plugins.to,
    },
    {
      id: "plugins-installed",
      label: t("tools.nav.installedPlugins", "Installed plugins"),
      to: `${TOOLS_SECTIONS.plugins.to}?view=installed`,
    },
  ];
}

export function getSkillPages(): readonly ResourcePageDefinition[] {
  return [
    {
      id: "skills-browse",
      label: t("tools.nav.browseSkills", "Browse skills"),
      to: TOOLS_SECTIONS.skills.to,
    },
    {
      id: "skills-library",
      label: toolsOwnedCollectionLabel("skills"),
      to: getToolsOwnedCollectionRoutePath("skills"),
    },
  ];
}

export function resolveToolsActivePage(
  pathname: string,
  search = "",
): ResourcePageDefinition["id"] {
  const view = new URLSearchParams(search).get("view");
  for (const detail of DETAIL_ROUTES) {
    if (matchPath(detail.pattern, pathname) === null) continue;
    if (detail.section === "plugins") {
      return view === TOOLS_OWNED_COLLECTION_VIEW.plugins
        ? "plugins-installed"
        : "plugins-browse";
    }
    return detail.collectionKind === "owned"
      ? "skills-library"
      : "skills-browse";
  }
  const section = resolveToolsSection(pathname);
  if (section === "plugins") {
    return view === TOOLS_OWNED_COLLECTION_VIEW.plugins
      ? "plugins-installed"
      : "plugins-browse";
  }
  return view === TOOLS_OWNED_COLLECTION_VIEW.skills
    ? "skills-library"
    : "skills-browse";
}

type ResourceWorkspaceHeaderMeta =
  | { kind: "section-title"; title: string }
  | { kind: "breadcrumbs"; breadcrumbs: ToolsBreadcrumbSegment[] };

export function resolvePluginsWorkspaceHeaderMeta(
  pathname: string,
  search = "",
): ResourceWorkspaceHeaderMeta | null {
  if (!isPluginsRoutePath(pathname)) return null;
  const pluginCreateBreadcrumbs = resolvePluginCreateBreadcrumbs(
    pathname,
    search,
  );
  if (pluginCreateBreadcrumbs !== null) {
    return { kind: "breadcrumbs", breadcrumbs: pluginCreateBreadcrumbs };
  }
  return { kind: "section-title", title: t("tools.nav.plugins", "Plugins") };
}

export function resolveSkillsWorkspaceHeaderMeta(
  pathname: string,
): ResourceWorkspaceHeaderMeta | null {
  if (!isSkillsRoutePath(pathname)) return null;
  return { kind: "section-title", title: t("tools.nav.skills", "Skills") };
}
