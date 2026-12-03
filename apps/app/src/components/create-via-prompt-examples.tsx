import { useTranslation, type TranslatorFn } from "@bb/i18n/react";
import {
  ResourceCreateButton,
  type ResourceCreateMenuAction,
  type ResourceCreateTemplateGroup,
} from "@bb/shared-ui/resource-list";
import type { IconName } from "@bb/shared-ui/icon";
import {
  BROWSE_ARCHETYPES,
  UTILITY_EXAMPLES,
  briefPrompt,
} from "@/components/plugin/browse-hero/browse-hero-archetypes";
import { CREATE_PLUGIN_PROMPT, CREATE_SKILL_PROMPT } from "@bb/client-core";

type CreateViaPromptKind = "skill" | "plugin";

interface CreateExample {
  label: string;
  icon: IconName;
  description: string;
  prompt: string;
}

const SKILL_RAW_DESCRIPTIONS = {
  pr: "reviews a GitHub PR, checks changed files, runs focused tests, and returns blocking findings first",
  release:
    "turns merged PRs into concise customer-facing release notes with links and risk notes",
  incident:
    "collects logs, recent deploys, and failing checks before proposing the smallest fix",
} as const;

function getCreateExamples(
  kind: CreateViaPromptKind,
  t: TranslatorFn,
): CreateExample[] {
  if (kind === "skill") {
    return [
      {
        label: t("createEx.prLabel", "PR review"),
        icon: "GitPullRequest",
        description: t("createEx.prDesc", SKILL_RAW_DESCRIPTIONS.pr),
        prompt: `${CREATE_SKILL_PROMPT}${SKILL_RAW_DESCRIPTIONS.pr}.`,
      },
      {
        label: t("createEx.relLabel", "Release notes"),
        icon: "FileText",
        description: t("createEx.relDesc", SKILL_RAW_DESCRIPTIONS.release),
        prompt: `${CREATE_SKILL_PROMPT}${SKILL_RAW_DESCRIPTIONS.release}.`,
      },
      {
        label: t("createEx.incLabel", "Incident debug"),
        icon: "Bug",
        description: t("createEx.incDesc", SKILL_RAW_DESCRIPTIONS.incident),
        prompt: `${CREATE_SKILL_PROMPT}${SKILL_RAW_DESCRIPTIONS.incident}.`,
      },
    ];
  }
  return BROWSE_ARCHETYPES.map((archetype) => ({
    label: archetype.title,
    icon: archetype.icon,
    description: archetype.hook,
    prompt: briefPrompt(archetype) ?? `${CREATE_PLUGIN_PROMPT}${archetype.hook}.`,
  }));
}

interface CreateWithTemplatesButtonProps {
  kind: CreateViaPromptKind;
  label: string;
  menuActions?: readonly ResourceCreateMenuAction[];
  compactWhenNarrow?: boolean;
  onCreate: (prompt?: string) => void;
}

export function CreateWithTemplatesButton({
  kind,
  label,
  menuActions,
  compactWhenNarrow,
  onCreate,
}: CreateWithTemplatesButtonProps) {
  const { t } = useTranslation();
  const examples = getCreateExamples(kind, t);
  const examplesLabel = t("createEx.examples", "Examples");
  const templateGroups: readonly ResourceCreateTemplateGroup[] =
    kind === "plugin"
      ? [
          { label: examplesLabel, templates: examples },
          {
            label: t("createEx.capabilities", "Capabilities"),
            templates: UTILITY_EXAMPLES.map((example) => ({
              label: example.label,
              icon: example.icon,
              description: example.brief,
              prompt: briefPrompt(example),
            })),
          },
        ]
      : [{ label: examplesLabel, templates: examples }];
  return (
    <ResourceCreateButton
      label={label}
      templates={examples}
      templateGroups={templateGroups}
      menuActions={menuActions}
      compactWhenNarrow={compactWhenNarrow}
      onCreate={onCreate}
    />
  );
}
