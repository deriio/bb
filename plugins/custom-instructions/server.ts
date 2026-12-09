import {
  PluginCliError,
  cliCommand,
  defineCli,
  defineRpcContract,
  type BbPluginApi,
} from "@get-bb/plugin-sdk";
import { z } from "zod";
import {
  buildAnchorMarkdown,
  buildCompactAnchorInstructions,
  clearProjectMemory,
  initProjectMemoryTemplates,
  loadProjectMemory,
  saveProjectMemoryFile,
  type ProjectMemoryData,
} from "./project-memory.js";
import {
  UNIVERSAL_ROLE_ID,
  formatRoleInstructions,
  isBuiltinRoleId,
  mergeRoles,
  type ProjectRole,
} from "./roles.js";

export const MAX_CUSTOM_INSTRUCTIONS_LENGTH = 4096;
const STORAGE_KEY = "customInstructions";
const customInstructionsSchema = z
  .string()
  .max(
    MAX_CUSTOM_INSTRUCTIONS_LENGTH,
    `Custom instructions must be at most ${MAX_CUSTOM_INSTRUCTIONS_LENGTH} characters`,
  );

const JSON_OPTION = {
  type: "boolean",
  description: "Emit machine-readable JSON",
} as const;

const CUSTOM_ROLES_KV_KEY = "customRoles:v1";
const THREAD_ROLES_KV_KEY = "threadRoles:v1";

const projectRoleSchema = z
  .object({
    id: z.string().trim().min(1),
    name: z.string().trim().min(1).max(60),
    tagline: z.string().max(160).default(""),
    icon: z.string().default("User"),
    instructions: z.string().max(2000).default(""),
    skills: z.array(z.string()).default([]),
    providerId: z.string().nullable().default(null),
    modelId: z.string().nullable().default(null),
    builtin: z.boolean().default(false),
  })
  .strict();

const projectMemoryOutputSchema = z
  .object({
    projectId: z.string(),
    hasDirectory: z.boolean(),
    rootPath: z.string().nullable(),
    goal: z.string(),
    phase: z.string(),
    anchorContent: z.string(),
    planContent: z.string(),
    decisionsContent: z.string(),
    filesPresent: z.object({
      anchor: z.boolean(),
      plan: z.boolean(),
      decisions: z.boolean(),
    }),
  })
  .strict();

const publicRpcMethods = {
  getProjectMemory: {
    input: z.object({ projectId: z.string().min(1) }).strict(),
    output: projectMemoryOutputSchema,
  },
  listRoles: {
    input: z.null(),
    output: z.object({ roles: z.array(projectRoleSchema) }).strict(),
  },
  getThreadRole: {
    input: z.object({ threadId: z.string().min(1) }).strict(),
    output: z.object({ roleId: z.string() }).strict(),
  },
};

const privateRpcMethods = {
  saveProjectMemoryFile: {
    input: z
      .object({
        projectId: z.string().min(1),
        file: z.enum(["anchor", "plan", "decisions"]),
        content: z.string(),
      })
      .strict(),
    output: projectMemoryOutputSchema,
  },
  saveProjectAnchorFields: {
    input: z
      .object({
        projectId: z.string().min(1),
        goal: z.string(),
        phase: z.string(),
      })
      .strict(),
    output: projectMemoryOutputSchema,
  },
  initProjectMemoryTemplates: {
    input: z
      .object({
        projectId: z.string().min(1),
        goal: z.string().optional(),
        phase: z.string().optional(),
      })
      .strict(),
    output: projectMemoryOutputSchema,
  },
  clearProjectMemory: {
    input: z.object({ projectId: z.string().min(1) }).strict(),
    output: projectMemoryOutputSchema,
  },
  saveRole: {
    input: z.object({ role: projectRoleSchema }).strict(),
    output: z.object({ roles: z.array(projectRoleSchema) }).strict(),
  },
  deleteRole: {
    input: z.object({ roleId: z.string().min(1) }).strict(),
    output: z.object({ roles: z.array(projectRoleSchema) }).strict(),
  },
  setThreadRole: {
    input: z
      .object({
        threadId: z.string().min(1),
        roleId: z.string().min(1),
      })
      .strict(),
    output: z.object({ threadId: z.string(), roleId: z.string() }).strict(),
  },
};

export const customInstructionsPublicRpcContract =
  defineRpcContract(publicRpcMethods);

export const customInstructionsPrivateRpcContract =
  defineRpcContract(privateRpcMethods);

export const customInstructionsRpcContract = defineRpcContract({
  ...publicRpcMethods,
  ...privateRpcMethods,
});

export default async function plugin(bb: BbPluginApi) {
  const settings = bb.settings.define({
    instructions: {
      type: "string",
      label: "Custom instructions",
      description:
        "Give agents extra instructions and context for tasks on this bb host.",
      experimental_multiline: true,
      experimental_schema: customInstructionsSchema,
      default: "",
    },
  });

  let current = await settings.get();
  const legacy = await bb.storage.kv.get<string>(STORAGE_KEY);
  if (legacy !== undefined) {
    if (current.instructions.length === 0 && legacy.length > 0) {
      current = await settings.experimental_set({ instructions: legacy });
    }
    await bb.storage.kv.delete(STORAGE_KEY);
  }
  let customInstructions = current.instructions;

  let customRoles =
    (await bb.storage.kv.get<ProjectRole[]>(CUSTOM_ROLES_KV_KEY)) ?? [];
  const threadRoles =
    (await bb.storage.kv.get<Record<string, string>>(THREAD_ROLES_KV_KEY)) ??
    {};
  const projectMemoryCache = new Map<string, ProjectMemoryData>();

  settings.onChange((next) => {
    customInstructions = next.instructions;
  });

  bb.agents.contributeInstructions(({ threadId, projectId }) => {
    const parts: string[] = [];
    if (customInstructions.trim().length > 0) {
      parts.push(customInstructions.trim());
    }
    const cachedMemory = projectMemoryCache.get(projectId);
    if (cachedMemory) {
      const anchorBlock = buildCompactAnchorInstructions(cachedMemory);
      if (anchorBlock) parts.push(anchorBlock);
    }
    const roleId = threadRoles[threadId];
    if (roleId && roleId !== UNIVERSAL_ROLE_ID) {
      const role = mergeRoles(customRoles).find((r) => r.id === roleId);
      if (role) {
        const roleBlock = formatRoleInstructions(role);
        if (roleBlock) parts.push(roleBlock);
      }
    }
    return parts.length > 0 ? parts.join("\n\n") : null;
  });

  bb.rpc.register(
    customInstructionsPublicRpcContract,
    {
      async getProjectMemory(input) {
        const data = await loadProjectMemory(bb, input.projectId);
        projectMemoryCache.set(input.projectId, data);
        return data;
      },
      listRoles() {
        return { roles: mergeRoles(customRoles) };
      },
      getThreadRole(input) {
        return { roleId: threadRoles[input.threadId] ?? UNIVERSAL_ROLE_ID };
      },
    },
    {
      experimental_discoverable: true,
      experimental_description:
        "Read-only project memory (.bb/anchor, plan, decisions) and project role definitions.",
    },
  );

  bb.rpc.register(customInstructionsPrivateRpcContract, {
    async saveProjectMemoryFile(input) {
      const data = await saveProjectMemoryFile(
        bb,
        input.projectId,
        input.file,
        input.content,
      );
      projectMemoryCache.set(input.projectId, data);
      return data;
    },
    async saveProjectAnchorFields(input) {
      const content = buildAnchorMarkdown(input.goal, input.phase);
      const data = await saveProjectMemoryFile(
        bb,
        input.projectId,
        "anchor",
        content,
      );
      projectMemoryCache.set(input.projectId, data);
      return data;
    },
    async initProjectMemoryTemplates(input) {
      const data = await initProjectMemoryTemplates(bb, input.projectId, {
        goal: input.goal,
        phase: input.phase,
      });
      projectMemoryCache.set(input.projectId, data);
      return data;
    },
    async clearProjectMemory(input) {
      const data = await clearProjectMemory(bb, input.projectId);
      projectMemoryCache.delete(input.projectId);
      return data;
    },
    async saveRole(input) {
      if (isBuiltinRoleId(input.role.id)) {
        throw new Error(`Cannot overwrite built-in role '${input.role.id}'`);
      }
      const role: ProjectRole = {
        ...input.role,
        builtin: false,
      };
      customRoles = [
        ...customRoles.filter((item) => item.id !== role.id),
        role,
      ];
      await bb.storage.kv.set(CUSTOM_ROLES_KV_KEY, customRoles);
      return { roles: mergeRoles(customRoles) };
    },
    async deleteRole(input) {
      if (isBuiltinRoleId(input.roleId)) {
        throw new Error(`Cannot delete built-in role '${input.roleId}'`);
      }
      customRoles = customRoles.filter((item) => item.id !== input.roleId);
      await bb.storage.kv.set(CUSTOM_ROLES_KV_KEY, customRoles);
      return { roles: mergeRoles(customRoles) };
    },
    async setThreadRole(input) {
      threadRoles[input.threadId] = input.roleId;
      await bb.storage.kv.set(THREAD_ROLES_KV_KEY, threadRoles);
      return { threadId: input.threadId, roleId: input.roleId };
    },
  });

  bb.cli.register(
    defineCli({
      name: "instructions",
      summary: "Read and update the custom instructions injected into agents",
      description:
        "The text is appended to the instructions bb already gives every agent on this host.",
      commands: {
        get: cliCommand({
          summary: "Print the current custom instructions",
          options: { json: JSON_OPTION },
          run: (input) => ({
            exitCode: 0,
            stdout: input.options.json
              ? JSON.stringify({ instructions: customInstructions })
              : customInstructions,
          }),
        }),
        set: cliCommand({
          summary: "Replace the custom instructions",
          positionals: [
            {
              name: "text",
              description: `Replacement instructions, joined with single spaces; at most ${MAX_CUSTOM_INSTRUCTIONS_LENGTH} characters`,
              required: true,
              variadic: true,
            },
          ],
          options: { json: JSON_OPTION },
          async run(input) {
            const parsed = customInstructionsSchema.safeParse(
              input.positionals.text.join(" "),
            );
            if (!parsed.success) {
              throw new PluginCliError(
                parsed.error.issues[0]?.message ?? "invalid instructions",
                { code: "invalid_instructions" },
              );
            }
            const next = await settings.experimental_set({
              instructions: parsed.data,
            });
            customInstructions = next.instructions;
            return {
              exitCode: 0,
              stdout: input.options.json
                ? JSON.stringify({ instructions: customInstructions })
                : "Custom instructions updated",
            };
          },
        }),
        clear: cliCommand({
          summary: "Clear the custom instructions",
          options: { json: JSON_OPTION },
          async run(input) {
            const next = await settings.experimental_set({ instructions: "" });
            customInstructions = next.instructions;
            return {
              exitCode: 0,
              stdout: input.options.json
                ? JSON.stringify({ instructions: "" })
                : "Custom instructions cleared",
            };
          },
        }),
        "roles list": cliCommand({
          summary: "List built-in and custom project roles",
          options: { json: JSON_OPTION },
          run(input) {
            const roles = mergeRoles(customRoles);
            return {
              exitCode: 0,
              stdout: input.options.json
                ? JSON.stringify({ roles })
                : roles
                    .map(
                      (r) =>
                        `${r.id}  ${r.name}${r.builtin ? " (builtin)" : ""}${r.tagline ? ` — ${r.tagline}` : ""}`,
                    )
                    .join("\n"),
            };
          },
        }),
        "roles save": cliCommand({
          summary: "Create or update a custom project role",
          options: {
            id: {
              type: "string",
              placeholder: "role-id",
              description: "Unique role id (slug)",
              required: true,
            },
            name: {
              type: "string",
              placeholder: "title",
              description: "Display name for the role",
              required: true,
            },
            tagline: {
              type: "string",
              placeholder: "text",
              description: "Short role tagline",
            },
            icon: {
              type: "string",
              placeholder: "icon",
              description: "BB icon name (default User)",
            },
            instructions: {
              type: "string",
              placeholder: "prompt",
              description: "Instructions injected for threads using this role",
            },
            skills: {
              type: "string",
              placeholder: "csv",
              description: "Comma-separated skill names",
            },
            provider: {
              type: "string",
              placeholder: "id",
              description: "Optional default provider id",
            },
            model: {
              type: "string",
              placeholder: "id",
              description: "Optional default model id",
            },
            json: JSON_OPTION,
          },
          async run(input) {
            const rawSkills = input.options.skills
              ? input.options.skills
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [];
            const parsed = projectRoleSchema.safeParse({
              id: input.options.id,
              name: input.options.name,
              tagline: input.options.tagline ?? "",
              icon: input.options.icon ?? "User",
              instructions: input.options.instructions ?? "",
              skills: rawSkills,
              providerId: input.options.provider ?? null,
              modelId: input.options.model ?? null,
              builtin: false,
            });
            if (!parsed.success) {
              throw new PluginCliError(
                parsed.error.issues[0]?.message ?? "invalid role",
                { code: "invalid_role" },
              );
            }
            if (isBuiltinRoleId(parsed.data.id)) {
              throw new PluginCliError(
                `Cannot overwrite built-in role '${parsed.data.id}'`,
                { code: "builtin_role_readonly" },
              );
            }
            const role: ProjectRole = { ...parsed.data, builtin: false };
            customRoles = [
              ...customRoles.filter((item) => item.id !== role.id),
              role,
            ];
            await bb.storage.kv.set(CUSTOM_ROLES_KV_KEY, customRoles);
            const roles = mergeRoles(customRoles);
            return {
              exitCode: 0,
              stdout: input.options.json
                ? JSON.stringify({ role, roles })
                : `Role '${role.id}' saved`,
            };
          },
        }),
        "roles delete": cliCommand({
          summary: "Delete a custom project role by id",
          positionals: [
            {
              name: "roleId",
              description: "Custom role id to remove",
              required: true,
            },
          ],
          options: { json: JSON_OPTION },
          async run(input) {
            if (isBuiltinRoleId(input.positionals.roleId)) {
              throw new PluginCliError(
                `Cannot delete built-in role '${input.positionals.roleId}'`,
                { code: "builtin_role_readonly" },
              );
            }
            if (
              !customRoles.some((item) => item.id === input.positionals.roleId)
            ) {
              throw new PluginCliError(
                `Custom role '${input.positionals.roleId}' not found`,
                { code: "role_not_found" },
              );
            }
            customRoles = customRoles.filter(
              (item) => item.id !== input.positionals.roleId,
            );
            await bb.storage.kv.set(CUSTOM_ROLES_KV_KEY, customRoles);
            const roles = mergeRoles(customRoles);
            return {
              exitCode: 0,
              stdout: input.options.json
                ? JSON.stringify({ deletedRoleId: input.positionals.roleId, roles })
                : `Role '${input.positionals.roleId}' deleted`,
            };
          },
        }),
        "memory get": cliCommand({
          summary: "Read project anchor, plan, and decisions memory",
          options: {
            project: {
              type: "string",
              placeholder: "id",
              description: "Target project id",
              required: true,
            },
            json: JSON_OPTION,
          },
          async run(input) {
            const data = await loadProjectMemory(bb, input.options.project);
            projectMemoryCache.set(input.options.project, data);
            return {
              exitCode: 0,
              stdout: input.options.json
                ? JSON.stringify(data)
                : [
                    `Project: ${data.projectId}`,
                    `Goal: ${data.goal || "(unset)"}`,
                    `Phase: ${data.phase || "(unset)"}`,
                    `Files: anchor=${data.filesPresent.anchor}, plan=${data.filesPresent.plan}, decisions=${data.filesPresent.decisions}`,
                  ].join("\n"),
            };
          },
        }),
        "memory init": cliCommand({
          summary: "Initialize .bb/{anchor,plan,decisions}.md templates",
          options: {
            project: {
              type: "string",
              placeholder: "id",
              description: "Target project id",
              required: true,
            },
            goal: {
              type: "string",
              placeholder: "text",
              description: "Optional initial project goal",
            },
            phase: {
              type: "string",
              placeholder: "text",
              description: "Optional initial project phase",
            },
            json: JSON_OPTION,
          },
          async run(input) {
            const data = await initProjectMemoryTemplates(bb, input.options.project, {
              ...(input.options.goal !== undefined ? { goal: input.options.goal } : {}),
              ...(input.options.phase !== undefined ? { phase: input.options.phase } : {}),
            });
            projectMemoryCache.set(input.options.project, data);
            return {
              exitCode: 0,
              stdout: input.options.json
                ? JSON.stringify(data)
                : `Initialized .bb memory templates for ${data.projectId}`,
            };
          },
        }),
        "memory anchor": cliCommand({
          summary: "Set goal and current phase in .bb/anchor.md",
          options: {
            project: {
              type: "string",
              placeholder: "id",
              description: "Target project id",
              required: true,
            },
            goal: {
              type: "string",
              placeholder: "text",
              description: "Project goal (1-2 lines)",
              required: true,
            },
            phase: {
              type: "string",
              placeholder: "text",
              description: "Current project phase",
              required: true,
            },
            json: JSON_OPTION,
          },
          async run(input) {
            const content = buildAnchorMarkdown(input.options.goal, input.options.phase);
            const data = await saveProjectMemoryFile(
              bb,
              input.options.project,
              "anchor",
              content,
            );
            projectMemoryCache.set(input.options.project, data);
            return {
              exitCode: 0,
              stdout: input.options.json
                ? JSON.stringify(data)
                : `Updated .bb/anchor.md for ${data.projectId}`,
            };
          },
        }),
        "memory set": cliCommand({
          summary: "Replace .bb/anchor.md, .bb/plan.md, or .bb/decisions.md",
          options: {
            project: {
              type: "string",
              placeholder: "id",
              description: "Target project id",
              required: true,
            },
            file: {
              type: "enum",
              values: ["anchor", "plan", "decisions"] as const,
              description: "Memory file kind: anchor, plan, or decisions",
              required: true,
            },
            content: {
              type: "string",
              placeholder: "markdown",
              description: "Markdown file content",
              required: true,
            },
            json: JSON_OPTION,
          },
          async run(input) {
            const data = await saveProjectMemoryFile(
              bb,
              input.options.project,
              input.options.file,
              input.options.content,
            );
            projectMemoryCache.set(input.options.project, data);
            return {
              exitCode: 0,
              stdout: input.options.json
                ? JSON.stringify(data)
                : `Updated .bb/${input.options.file}.md for ${data.projectId}`,
            };
          },
        }),
      },
    }),
  );
}
