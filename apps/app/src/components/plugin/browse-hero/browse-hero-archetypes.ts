import type { TranslatorFn } from "@bb/i18n/react";
import type { IconName } from "@bb/shared-ui/icon";
import type { ShowcaseArchetype } from "@/components/showcase-hero/showcase-archetype";
import { CREATE_PLUGIN_PROMPT } from "@bb/client-core";

const ARCHETYPE_SOURCE: readonly Omit<ShowcaseArchetype, "id">[] = [
  {
    noun: "a kanban board",
    title: "Kanban board",
    hook: "Ship a board your agents move cards across while they work.",
    capability: "navPanel",
    icon: "Columns2",
    accentToken: "--file-accent",
    brief:
      "adds a kanban board panel where each card is a thread, and agents move cards between columns as work progresses",
  },
  {
    noun: "a live dashboard",
    title: "Live dashboard",
    hook: "Put the numbers your team actually checks on the bb homepage.",
    capability: "homepageSection",
    icon: "ChartColumn",
    accentToken: "--success",
    brief:
      "adds a homepage dashboard with deploy frequency, open PR count, and CI pass rate, refreshed on an interval",
  },
  {
    noun: "a chief of staff",
    title: "Chief of staff",
    hook: "Delegate your backlog and get briefed on only what needs you.",
    capability: "navPanel + service + experimental_threadList",
    icon: "UserRound",
    accentToken: "--pr-merged",
    brief:
      "adds a chief-of-staff panel that takes in my backlog, opens an agent thread for each item, keeps them moving by answering routine questions itself, and briefs me on progress and the few decisions only I can make",
  },
  {
    noun: "a video editor",
    title: "Video editor",
    hook: "Drop in raw clips and let agents assemble a polished first cut.",
    capability: "fileOpener + navPanel + service",
    icon: "Play",
    accentToken: "--warning",
    brief:
      "adds a video editor where I drop raw clips onto a timeline, agents assemble a first cut with trims, captions, and music, and I review the result and request changes in plain words",
  },
  {
    noun: "a prototyping lab",
    title: "Prototyping lab",
    hook: "Describe a product flow and compare working prototypes side by side.",
    capability: "navPanel + experimental_threadList + service",
    icon: "Beaker",
    accentToken: "--attention",
    brief:
      "adds a prototyping lab where I describe a product flow in plain words, agents build several working prototypes in parallel, and I compare them side by side before choosing one to refine",
  },
  {
    noun: "a support inbox",
    title: "Support inbox",
    hook: "Triage user reports into fixes without leaving bb.",
    capability: "navPanel + service + messageAction",
    icon: "Mail",
    accentToken: "--destructive-text",
    brief:
      "adds a support inbox that pulls in bug reports, clusters duplicates, drafts replies for my review, and opens a fix thread for each confirmed bug",
  },
];

export const BROWSE_ARCHETYPES: readonly ShowcaseArchetype[] =
  ARCHETYPE_SOURCE.map((archetype) => ({
    ...archetype,
    id: archetype.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  }));

export function getBrowseArchetypes(
  t: TranslatorFn,
): readonly ShowcaseArchetype[] {
  return [
    {
      ...ARCHETYPE_SOURCE[0],
      id: "kanban-board",
      noun: t("pluginsUi.browseHero.archetype.kanban.noun", ARCHETYPE_SOURCE[0].noun),
      title: t("pluginsUi.browseHero.archetype.kanban.title", ARCHETYPE_SOURCE[0].title),
      hook: t("pluginsUi.browseHero.archetype.kanban.hook", ARCHETYPE_SOURCE[0].hook),
      brief: t("pluginsUi.browseHero.archetype.kanban.brief", ARCHETYPE_SOURCE[0].brief),
    },
    {
      ...ARCHETYPE_SOURCE[1],
      id: "live-dashboard",
      noun: t("pluginsUi.browseHero.archetype.dashboard.noun", ARCHETYPE_SOURCE[1].noun),
      title: t("pluginsUi.browseHero.archetype.dashboard.title", ARCHETYPE_SOURCE[1].title),
      hook: t("pluginsUi.browseHero.archetype.dashboard.hook", ARCHETYPE_SOURCE[1].hook),
      brief: t("pluginsUi.browseHero.archetype.dashboard.brief", ARCHETYPE_SOURCE[1].brief),
    },
    {
      ...ARCHETYPE_SOURCE[2],
      id: "chief-of-staff",
      noun: t("pluginsUi.browseHero.archetype.chiefOfStaff.noun", ARCHETYPE_SOURCE[2].noun),
      title: t("pluginsUi.browseHero.archetype.chiefOfStaff.title", ARCHETYPE_SOURCE[2].title),
      hook: t("pluginsUi.browseHero.archetype.chiefOfStaff.hook", ARCHETYPE_SOURCE[2].hook),
      brief: t("pluginsUi.browseHero.archetype.chiefOfStaff.brief", ARCHETYPE_SOURCE[2].brief),
    },
    {
      ...ARCHETYPE_SOURCE[3],
      id: "video-editor",
      noun: t("pluginsUi.browseHero.archetype.videoEditor.noun", ARCHETYPE_SOURCE[3].noun),
      title: t("pluginsUi.browseHero.archetype.videoEditor.title", ARCHETYPE_SOURCE[3].title),
      hook: t("pluginsUi.browseHero.archetype.videoEditor.hook", ARCHETYPE_SOURCE[3].hook),
      brief: t("pluginsUi.browseHero.archetype.videoEditor.brief", ARCHETYPE_SOURCE[3].brief),
    },
    {
      ...ARCHETYPE_SOURCE[4],
      id: "prototyping-lab",
      noun: t("pluginsUi.browseHero.archetype.prototypingLab.noun", ARCHETYPE_SOURCE[4].noun),
      title: t("pluginsUi.browseHero.archetype.prototypingLab.title", ARCHETYPE_SOURCE[4].title),
      hook: t("pluginsUi.browseHero.archetype.prototypingLab.hook", ARCHETYPE_SOURCE[4].hook),
      brief: t("pluginsUi.browseHero.archetype.prototypingLab.brief", ARCHETYPE_SOURCE[4].brief),
    },
    {
      ...ARCHETYPE_SOURCE[5],
      id: "support-inbox",
      noun: t("pluginsUi.browseHero.archetype.supportInbox.noun", ARCHETYPE_SOURCE[5].noun),
      title: t("pluginsUi.browseHero.archetype.supportInbox.title", ARCHETYPE_SOURCE[5].title),
      hook: t("pluginsUi.browseHero.archetype.supportInbox.hook", ARCHETYPE_SOURCE[5].hook),
      brief: t("pluginsUi.browseHero.archetype.supportInbox.brief", ARCHETYPE_SOURCE[5].brief),
    },
  ];
}

export function briefPrompt({ brief }: { brief: string }): string {
  return `${CREATE_PLUGIN_PROMPT}${brief}.`;
}

interface UtilityExample {
  id: string;
  label: string;
  icon: IconName;
  brief: string;
}

export const UTILITY_EXAMPLES: readonly UtilityExample[] = [
  {
    id: "panel",
    label: "Panel",
    icon: "PanelLeft",
    brief:
      "adds a nav panel that lists my saved prompts and inserts one into the composer on click",
  },
  {
    id: "homepage-section",
    label: "Homepage section",
    icon: "SectionAdd",
    brief:
      "adds a homepage section showing yesterday's merged PRs and my review queue",
  },
  {
    id: "file-opener",
    label: "File opener",
    icon: "FileText",
    brief:
      "adds a file opener that renders CSV files as sortable, filterable tables",
  },
  {
    id: "cli-command",
    label: "CLI command",
    icon: "Terminal",
    brief:
      "adds a bb CLI command that deploys the current branch to staging and reports status",
  },
  {
    id: "background-service",
    label: "Background service",
    icon: "Zap",
    brief:
      "adds a background service that posts thread failures to a Slack webhook",
  },
  {
    id: "prompt-mentions",
    label: "Prompt mentions",
    icon: "MessageCirclePlus",
    brief: "connects Linear issues to the prompt box as searchable @-mentions",
  },
];

export function getUtilityExamples(
  t: TranslatorFn,
): readonly UtilityExample[] {
  return [
    {
      ...UTILITY_EXAMPLES[0],
      label: t("pluginsUi.browseHero.utility.panel.label", UTILITY_EXAMPLES[0].label),
      brief: t("pluginsUi.browseHero.utility.panel.brief", UTILITY_EXAMPLES[0].brief),
    },
    {
      ...UTILITY_EXAMPLES[1],
      label: t("pluginsUi.browseHero.utility.homepageSection.label", UTILITY_EXAMPLES[1].label),
      brief: t("pluginsUi.browseHero.utility.homepageSection.brief", UTILITY_EXAMPLES[1].brief),
    },
    {
      ...UTILITY_EXAMPLES[2],
      label: t("pluginsUi.browseHero.utility.fileOpener.label", UTILITY_EXAMPLES[2].label),
      brief: t("pluginsUi.browseHero.utility.fileOpener.brief", UTILITY_EXAMPLES[2].brief),
    },
    {
      ...UTILITY_EXAMPLES[3],
      label: t("pluginsUi.browseHero.utility.cliCommand.label", UTILITY_EXAMPLES[3].label),
      brief: t("pluginsUi.browseHero.utility.cliCommand.brief", UTILITY_EXAMPLES[3].brief),
    },
    {
      ...UTILITY_EXAMPLES[4],
      label: t("pluginsUi.browseHero.utility.backgroundService.label", UTILITY_EXAMPLES[4].label),
      brief: t("pluginsUi.browseHero.utility.backgroundService.brief", UTILITY_EXAMPLES[4].brief),
    },
    {
      ...UTILITY_EXAMPLES[5],
      label: t("pluginsUi.browseHero.utility.promptMentions.label", UTILITY_EXAMPLES[5].label),
      brief: t("pluginsUi.browseHero.utility.promptMentions.brief", UTILITY_EXAMPLES[5].brief),
    },
  ];
}

const COMPOSER_REQUEST_NONCE_KEY = "__bbBrowseComposerRequestNonce";
export function nextComposerRequestNonce(): number {
  const holder = globalThis as typeof globalThis & {
    [COMPOSER_REQUEST_NONCE_KEY]?: number;
  };
  const next = (holder[COMPOSER_REQUEST_NONCE_KEY] ?? 0) + 1;
  holder[COMPOSER_REQUEST_NONCE_KEY] = next;
  return next;
}
