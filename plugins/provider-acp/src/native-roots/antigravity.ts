import path from "node:path";
import type {
  AcpNativeRootsEnvironment,
  AcpNativeRootsResolver,
} from "./resolver.js";
import { resolveStoredPath, skillsRoot } from "./shared.js";

export function resolveAntigravityCliDir(
  homeDir: string,
  env: AcpNativeRootsEnvironment,
): string {
  const customHome = env.GEMINI_CLI_HOME?.trim();
  const geminiDir = customHome
    ? path.join(resolveStoredPath(homeDir, customHome), ".gemini")
    : path.join(homeDir, ".gemini");
  return path.join(geminiDir, "antigravity-cli");
}

export const resolveAntigravityNativeRoots: AcpNativeRootsResolver = async (
  args,
) => {
  const cliDir = resolveAntigravityCliDir(args.homeDir, args.env);
  const geminiDir = path.dirname(cliDir);
  return {
    skills: [
      skillsRoot({
        origin: "user",
        path: path.join(cliDir, "skills"),
        recursive: true,
      }),
      skillsRoot({
        origin: "user",
        path: path.join(geminiDir, "skills"),
        recursive: true,
      }),
    ],
  };
};
