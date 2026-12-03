import { t, type TranslationKey } from "@bb/i18n";
import type { TranslatorFn } from "@bb/i18n/react";
import type { CompareMeta } from "../compare/compare-types";
import type { GuideMeta } from "../guides/guide-types";
import type { LandingMeta } from "./landing-template";

export interface ContentLink {
  label: string;
  href: string;
}

export interface ContentGroup {
  id: string;
  label: string;
  links: ContentLink[];
}

const GUIDE_MODULES = import.meta.glob<GuideMeta>("../guides/pages/*.meta.ts", {
  eager: true,
  import: "meta",
});
const COMPARE_MODULES = import.meta.glob<CompareMeta>(
  "../compare/pages/*.meta.ts",
  { eager: true, import: "meta" },
);
const LANDING_MODULES = import.meta.glob<LandingMeta>("./pages/*.meta.ts", {
  eager: true,
  import: "meta",
});

const GUIDE_TITLE_KEYS: Record<string, TranslationKey> = {
  "agent-browser-for-work": "web.guides.meta.agentBrowserForWork.title",
  "agent-browser": "web.guides.meta.agentBrowser.title",
  "claude-code-and-codex-together":
    "web.guides.meta.claudeCodeAndCodexTogether.title",
  "orchestrate-coding-agents": "web.guides.meta.orchestrateCodingAgents.title",
  "remote-dev-servers": "web.guides.meta.remoteDevServers.title",
  "run-an-agent-on-a-schedule": "web.guides.meta.runAnAgentOnASchedule.title",
  "switch-from-claude-code": "web.guides.meta.switchFromClaudeCode.title",
  "switch-from-codex": "web.guides.meta.switchFromCodex.title",
  "switch-from-conductor": "web.guides.meta.switchFromConductor.title",
  "switch-from-cursor": "web.guides.meta.switchFromCursor.title",
  "switch-from-superset": "web.guides.meta.switchFromSuperset.title",
  "switch-from-t3-code": "web.guides.meta.switchFromT3Code.title",
  "switch-from-vibe-kanban": "web.guides.meta.switchFromVibeKanban.title",
  "work-from-anywhere": "web.guides.meta.workFromAnywhere.title",
};

const GUIDE_NAV_LABEL_KEYS: Record<string, TranslationKey> = {
  "agent-browser-for-work": "web.guides.meta.agentBrowserForWork.navLabel",
  "agent-browser": "web.guides.meta.agentBrowser.navLabel",
  "orchestrate-coding-agents":
    "web.guides.meta.orchestrateCodingAgents.navLabel",
  "remote-dev-servers": "web.guides.meta.remoteDevServers.navLabel",
  "run-an-agent-on-a-schedule":
    "web.guides.meta.runAnAgentOnASchedule.navLabel",
  "work-from-anywhere": "web.guides.meta.workFromAnywhere.navLabel",
};

const GUIDE_GROUP_KEYS: Record<string, TranslationKey> = {
  Automate: "web.guides.group.automate",
  "Remote & mobile": "web.guides.group.remoteAndMobile",
};

export function translateGuideTitle(
  slug: string,
  fallback: string,
  translate: TranslatorFn = t,
): string {
  const key = GUIDE_TITLE_KEYS[slug];
  return key ? translate(key, fallback) : fallback;
}

function translateGuideNavLabel(
  slug: string,
  fallback: string,
  translate: TranslatorFn,
): string {
  const key = GUIDE_NAV_LABEL_KEYS[slug];
  return key ? translate(key, fallback) : fallback;
}

function translateGuideGroup(
  group: string,
  translate: TranslatorFn,
): string {
  const key = GUIDE_GROUP_KEYS[group];
  return key ? translate(key, group) : group;
}

function metas<T>(modules: Record<string, T>): T[] {
  return Object.values(modules);
}

function once<T>(build: () => T): () => T {
  let value: { built: T } | null = null;
  return () => {
    value ??= { built: build() };
    return value.built;
  };
}

function guidePath(meta: GuideMeta): string {
  return `/guides/${meta.slug}`;
}

const navGuides = once(() =>
  metas(GUIDE_MODULES)
    .flatMap((meta) => (meta.nav ? [{ meta, nav: meta.nav }] : []))
    .sort((a, b) => a.nav.order - b.nav.order),
);

export function guideLinks(translate: TranslatorFn = t): ContentLink[] {
  return navGuides().map(({ meta }) => ({
    label: translateGuideTitle(meta.slug, meta.title, translate),
    href: guidePath(meta),
  }));
}

export function guideFooterLinks(translate: TranslatorFn = t): ContentLink[] {
  return navGuides().map(({ meta, nav }) => ({
    label: translateGuideNavLabel(meta.slug, nav.label, translate),
    href: guidePath(meta),
  }));
}

export function guideMenu(
  translate: TranslatorFn = t,
): (ContentGroup | ContentLink)[] {
  return navGuides().reduce<(ContentGroup | ContentLink)[]>(
    (menu, { meta, nav }) => {
      const link = {
        label: translateGuideNavLabel(meta.slug, nav.label, translate),
        href: guidePath(meta),
      };
      if (nav.group === null) {
        return [...menu, link];
      }
      const existing = menu.find(
        (item): item is ContentGroup =>
          "links" in item && item.id === nav.group,
      );
      if (existing) {
        existing.links.push(link);
        return menu;
      }
      return [
        ...menu,
        {
          id: nav.group,
          label: translateGuideGroup(nav.group, translate),
          links: [link],
        },
      ];
    },
    [],
  );
}

const sortedComparisons = once(() =>
  metas(COMPARE_MODULES)
    .map((meta) => ({
      name: meta.competitor.name,
      href: `/compare/${meta.slug}`,
    }))
    .sort((a, b) => a.name.localeCompare(b.name)),
);

export function compareLinks(translate: TranslatorFn = t): ContentLink[] {
  return sortedComparisons().map((item) => ({
    label: translate("web.compare.vsLabel", "bb vs {name}", {
      name: item.name,
    }),
    href: item.href,
  }));
}

const landingLinks = once((): ContentLink[] =>
  metas(LANDING_MODULES)
    .map((meta) => ({ label: meta.label, href: `/${meta.slug}` }))
    .sort((a, b) => a.label.localeCompare(b.label)),
);

const canonicalPaths = once(
  (): Record<string, string> =>
    Object.fromEntries(
      metas(GUIDE_MODULES).flatMap((meta) =>
        meta.canonical ? [[guidePath(meta), meta.canonical]] : [],
      ),
    ),
);

export function canonicalPath(path: string): string {
  return canonicalPaths()[path] ?? path;
}

export const contentPaths = once((): string[] => [
  ...metas(GUIDE_MODULES)
    .filter((meta) => meta.canonical === null)
    .map(guidePath),
  ...sortedComparisons().map((link) => link.href),
  ...landingLinks().map((link) => link.href),
]);
