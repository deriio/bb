import {
  experimental_BbHttpError,
  experimental_resolveHostPath as resolveHostPath,
  type BbPluginApi,
} from "@get-bb/plugin-sdk";

export type ProjectMemoryFileKind = "anchor" | "plan" | "decisions";

export interface ProjectMemoryData {
  projectId: string;
  hasDirectory: boolean;
  rootPath: string | null;
  goal: string;
  phase: string;
  anchorContent: string;
  planContent: string;
  decisionsContent: string;
  filesPresent: {
    anchor: boolean;
    plan: boolean;
    decisions: boolean;
  };
}

const FILE_RELATIVE_PATHS: Record<ProjectMemoryFileKind, string> = {
  anchor: ".bb/anchor.md",
  plan: ".bb/plan.md",
  decisions: ".bb/decisions.md",
};

export const DEFAULT_ANCHOR_TEMPLATE = `# Якорь проекта

- **Цель:** Кратко сформулируйте цель проекта в 1–2 строки.
- **Текущая фаза:** Этап 1 — Старт и архитектура
`;

export const DEFAULT_PLAN_TEMPLATE = `# План проекта

## Этап 1 — Старт и архитектура (в работе)
- [ ] Зафиксировать цель и ключевые ограничения
- [ ] Разбить оперативные задачи в \`bb tasks\`
`;

export const DEFAULT_DECISIONS_TEMPLATE = `# Журнал архитектурных решений

> Формат записи: Дата · Что сделано · Где в коде · Почему выбрали это решение / какую ошибку обошли.
`;

function normalizeAnchorField(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length === 0 ||
    /^не\s+(?:задана|указана)$/iu.test(trimmed) ||
    trimmed === "-" ||
    trimmed === "—"
  ) {
    return "";
  }
  return trimmed;
}

export function parseAnchorMarkdown(content: string): {
  goal: string;
  phase: string;
} {
  let goal = "";
  let phase = "";
  for (const rawLine of content.split(/\r?\n/u)) {
    const line = rawLine.trim();
    const goalMatch =
      /^(?:[-*]\s*)?(?:\*\*)?(?:Цель|Goal)(?:\*\*)?:\s*(.*)$/iu.exec(line);
    if (goalMatch && !goal) {
      goal = normalizeAnchorField(goalMatch[1] ?? "");
      continue;
    }
    const phaseMatch =
      /^(?:[-*]\s*)?(?:\*\*)?(?:Текущая фаза|Фаза|Phase|Current phase)(?:\*\*)?:\s*(.*)$/iu.exec(
        line,
      );
    if (phaseMatch && !phase) {
      phase = normalizeAnchorField(phaseMatch[1] ?? "");
    }
  }
  return { goal, phase };
}

export function buildAnchorMarkdown(goal: string, phase: string): string {
  return `# Якорь проекта\n\n- **Цель:** ${goal.trim()}\n- **Текущая фаза:** ${phase.trim()}\n`;
}

export function buildCompactAnchorInstructions(
  data: Pick<ProjectMemoryData, "goal" | "phase" | "filesPresent">,
): string | null {
  const hasAny =
    data.goal.trim().length > 0 ||
    data.phase.trim().length > 0 ||
    data.filesPresent.anchor ||
    data.filesPresent.plan ||
    data.filesPresent.decisions;
  if (!hasAny) return null;

  const lines = ["[Память проекта]"];
  if (data.goal.trim().length > 0) {
    lines.push(`Цель: ${data.goal.trim()}`);
  }
  if (data.phase.trim().length > 0) {
    lines.push(`Текущая фаза: ${data.phase.trim()}`);
  }
  lines.push(
    "Файлы: `.bb/plan.md` (план и прогресс), `.bb/decisions.md` (что сделано, где в коде и почему).",
  );
  lines.push(
    "Протокол: перед крупной правкой/ресерчем загляни в `.bb/decisions.md` и `.bb/plan.md`; после завершения этапа или важного выбора допиши 2–3 строки в `.bb/decisions.md` и обнови фазу в `.bb/plan.md`. Оперативные задачи, баги и идеи веди в `bb tasks`; если нужен человек или секрет/ключ — создай блокировщик `bb tasks create --needs-me` (и `--secret KEY --env .env.local`).",
  );
  return lines.join("\n");
}

interface ProjectSourceLocation {
  hostId: string;
  rootPath: string;
}

async function resolveProjectSource(
  bb: BbPluginApi,
  projectId: string,
): Promise<ProjectSourceLocation | null> {
  try {
    const project = (await bb.sdk.projects.get({ projectId })) as {
      sources?: Array<{ hostId: string; path: string; isDefault?: boolean }>;
    };
    const sources = project.sources ?? [];
    const chosen = sources.find((s) => s.isDefault) ?? sources[0];
    if (!chosen) return null;
    return { hostId: chosen.hostId, rootPath: chosen.path };
  } catch {
    return null;
  }
}

async function readOptionalFile(
  bb: BbPluginApi,
  source: ProjectSourceLocation,
  relativePath: string,
): Promise<{ exists: boolean; content: string }> {
  const fullPath =
    resolveHostPath({ rootPath: source.rootPath, path: relativePath }) ??
    relativePath;
  try {
    const res = (await bb.sdk.files.read({
      hostId: source.hostId,
      path: fullPath,
    })) as { content: string; contentEncoding: string };
    return {
      exists: true,
      content: res.contentEncoding === "utf8" ? res.content : "",
    };
  } catch (error) {
    if (error instanceof experimental_BbHttpError && error.status === 404) {
      return { exists: false, content: "" };
    }
    return { exists: false, content: "" };
  }
}

async function writeProjectFile(
  bb: BbPluginApi,
  source: ProjectSourceLocation,
  relativePath: string,
  content: string,
): Promise<void> {
  const fullPath =
    resolveHostPath({ rootPath: source.rootPath, path: relativePath }) ??
    relativePath;
  await bb.sdk.files.write({
    hostId: source.hostId,
    path: fullPath,
    content,
    contentEncoding: "utf8",
    createParents: true,
  });
}

function kvFallbackKey(projectId: string): string {
  return `projectMemory:${projectId}`;
}

export async function loadProjectMemory(
  bb: BbPluginApi,
  projectId: string,
): Promise<ProjectMemoryData> {
  const source = await resolveProjectSource(bb, projectId);
  if (source) {
    const [anchor, plan, decisions] = await Promise.all([
      readOptionalFile(bb, source, FILE_RELATIVE_PATHS.anchor),
      readOptionalFile(bb, source, FILE_RELATIVE_PATHS.plan),
      readOptionalFile(bb, source, FILE_RELATIVE_PATHS.decisions),
    ]);
    const parsed = parseAnchorMarkdown(anchor.content);
    return {
      projectId,
      hasDirectory: true,
      rootPath: source.rootPath,
      goal: parsed.goal,
      phase: parsed.phase,
      anchorContent: anchor.content,
      planContent: plan.content,
      decisionsContent: decisions.content,
      filesPresent: {
        anchor: anchor.exists,
        plan: plan.exists,
        decisions: decisions.exists,
      },
    };
  }

  const stored = await bb.storage.kv.get<{
    anchorContent?: string;
    planContent?: string;
    decisionsContent?: string;
  }>(kvFallbackKey(projectId));
  const anchorContent = stored?.anchorContent ?? "";
  const planContent = stored?.planContent ?? "";
  const decisionsContent = stored?.decisionsContent ?? "";
  const parsed = parseAnchorMarkdown(anchorContent);
  return {
    projectId,
    hasDirectory: false,
    rootPath: null,
    goal: parsed.goal,
    phase: parsed.phase,
    anchorContent,
    planContent,
    decisionsContent,
    filesPresent: {
      anchor: anchorContent.length > 0,
      plan: planContent.length > 0,
      decisions: decisionsContent.length > 0,
    },
  };
}

export async function saveProjectMemoryFile(
  bb: BbPluginApi,
  projectId: string,
  file: ProjectMemoryFileKind,
  content: string,
): Promise<ProjectMemoryData> {
  const source = await resolveProjectSource(bb, projectId);
  if (source) {
    await writeProjectFile(bb, source, FILE_RELATIVE_PATHS[file], content);
  } else {
    const existing =
      (await bb.storage.kv.get<Record<string, string>>(
        kvFallbackKey(projectId),
      )) ?? {};
    const fieldName =
      file === "anchor"
        ? "anchorContent"
        : file === "plan"
          ? "planContent"
          : "decisionsContent";
    await bb.storage.kv.set(kvFallbackKey(projectId), {
      ...existing,
      [fieldName]: content,
    });
  }
  return loadProjectMemory(bb, projectId);
}

async function removeOptionalFile(
  bb: BbPluginApi,
  source: ProjectSourceLocation,
  relativePath: string,
): Promise<void> {
  const fullPath =
    resolveHostPath({ rootPath: source.rootPath, path: relativePath }) ??
    relativePath;
  try {
    await bb.sdk.files.remove({
      hostId: source.hostId,
      path: fullPath,
    });
  } catch {
    // Ignore missing files or already-removed entries.
  }
}

export async function clearProjectMemory(
  bb: BbPluginApi,
  projectId: string,
): Promise<ProjectMemoryData> {
  const source = await resolveProjectSource(bb, projectId);
  if (source) {
    await Promise.all([
      removeOptionalFile(bb, source, FILE_RELATIVE_PATHS.anchor),
      removeOptionalFile(bb, source, FILE_RELATIVE_PATHS.plan),
      removeOptionalFile(bb, source, FILE_RELATIVE_PATHS.decisions),
    ]);
  }
  await bb.storage.kv.delete(kvFallbackKey(projectId));
  return loadProjectMemory(bb, projectId);
}

export async function initProjectMemoryTemplates(
  bb: BbPluginApi,
  projectId: string,
  defaults?: { goal?: string; phase?: string },
): Promise<ProjectMemoryData> {
  const current = await loadProjectMemory(bb, projectId);
  if (!current.filesPresent.anchor) {
    const anchorText =
      defaults?.goal || defaults?.phase
        ? buildAnchorMarkdown(defaults.goal ?? "", defaults.phase ?? "")
        : DEFAULT_ANCHOR_TEMPLATE;
    await saveProjectMemoryFile(bb, projectId, "anchor", anchorText);
  }
  if (!current.filesPresent.plan) {
    await saveProjectMemoryFile(bb, projectId, "plan", DEFAULT_PLAN_TEMPLATE);
  }
  if (!current.filesPresent.decisions) {
    await saveProjectMemoryFile(
      bb,
      projectId,
      "decisions",
      DEFAULT_DECISIONS_TEMPLATE,
    );
  }
  return loadProjectMemory(bb, projectId);
}
