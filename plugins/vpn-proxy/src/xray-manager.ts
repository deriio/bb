import { spawn, execFile, type ChildProcess } from "node:child_process";
import { chmod, mkdir, rm, stat, writeFile } from "node:fs/promises";
import { createConnection } from "node:net";
import { join } from "node:path";
import { promisify } from "node:util";
import { buildXrayConfig, type ParsedProxyNode } from "./subscription.js";

const execFileAsync = promisify(execFile);

const FALLBACK_XRAY_VERSION = "v25.3.6";

export interface XrayStatus {
  running: boolean;
  installing: boolean;
  xrayInstalled: boolean;
  pid: number | null;
  lastError: string | null;
}

export interface ProxyTestResult {
  ok: boolean;
  ip: string | null;
  location: string | null;
  latencyMs: number;
  error: string | null;
}

export function getXrayAssetName(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): string {
  if (platform === "darwin") {
    return arch === "arm64" ? "Xray-macos-arm64-v8a.zip" : "Xray-macos-64.zip";
  }
  if (platform === "win32") {
    return arch === "arm64"
      ? "Xray-windows-arm64-v8a.zip"
      : "Xray-windows-64.zip";
  }
  if (platform === "linux") {
    return arch === "arm64" ? "Xray-linux-arm64-v8a.zip" : "Xray-linux-64.zip";
  }
  throw new Error(`Unsupported platform for Xray-core: ${platform}/${arch}`);
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

function waitForPortOpen(
  port: number,
  timeoutMs: number,
  isExited: () => boolean,
): Promise<boolean> {
  return new Promise((resolve) => {
    const deadline = Date.now() + timeoutMs;
    const attempt = () => {
      if (isExited()) {
        resolve(false);
        return;
      }
      const socket = createConnection({ host: "127.0.0.1", port });
      socket.once("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() >= deadline) {
          resolve(false);
          return;
        }
        setTimeout(attempt, 150);
      });
    };
    attempt();
  });
}

export class XrayManager {
  private readonly binDir: string;
  private readonly configPath: string;
  private readonly binaryPath: string;
  private child: ChildProcess | null = null;
  private installing = false;
  private lastError: string | null = null;
  private recentLogs: string[] = [];

  constructor(baseDir: string) {
    this.binDir = join(baseDir, "bin");
    this.configPath = join(baseDir, "xray-config.json");
    this.binaryPath = join(
      this.binDir,
      process.platform === "win32" ? "xray.exe" : "xray",
    );
  }

  async isBinaryInstalled(): Promise<boolean> {
    return fileExists(this.binaryPath);
  }

  async getStatus(): Promise<XrayStatus> {
    return {
      running: this.child !== null && this.child.exitCode === null,
      installing: this.installing,
      xrayInstalled: await this.isBinaryInstalled(),
      pid: this.child?.pid ?? null,
      lastError: this.lastError,
    };
  }

  private appendLog(chunk: Buffer | string): void {
    const lines = chunk
      .toString("utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    for (const line of lines) {
      this.recentLogs.push(line);
      if (this.recentLogs.length > 40) {
        this.recentLogs.shift();
      }
    }
  }

  async ensureBinary(): Promise<string> {
    if (await this.isBinaryInstalled()) {
      return this.binaryPath;
    }

    this.installing = true;
    this.lastError = null;
    try {
      await mkdir(this.binDir, { recursive: true });
      const assetName = getXrayAssetName();
      let downloadUrl = `https://github.com/XTLS/Xray-core/releases/download/${FALLBACK_XRAY_VERSION}/${assetName}`;

      try {
        const releaseRes = await fetch(
          "https://api.github.com/repos/XTLS/Xray-core/releases/latest",
          {
            headers: {
              Accept: "application/vnd.github+json",
              "User-Agent": "bb-plugin-vpn-proxy",
            },
            signal: AbortSignal.timeout(10_000),
          },
        );
        if (releaseRes.ok) {
          const release = (await releaseRes.json()) as {
            assets?: Array<{ name?: string; browser_download_url?: string }>;
          };
          const matched = release.assets?.find(
            (asset) => asset.name === assetName && asset.browser_download_url,
          );
          if (matched?.browser_download_url) {
            downloadUrl = matched.browser_download_url;
          }
        }
      } catch {
        // Fallback to pinned version URL
      }

      const zipPath = join(this.binDir, assetName);
      const response = await fetch(downloadUrl, {
        headers: { "User-Agent": "bb-plugin-vpn-proxy" },
        signal: AbortSignal.timeout(120_000),
      });
      if (!response.ok) {
        throw new Error(
          `Failed to download Xray-core (${response.status} from ${downloadUrl})`,
        );
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      await writeFile(zipPath, buffer);

      try {
        if (process.platform === "win32") {
          await execFileAsync(
            "powershell",
            [
              "-NoProfile",
              "-Command",
              `Expand-Archive -Force -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${this.binDir.replace(/'/g, "''")}'`,
            ],
            { timeout: 60_000 },
          );
        } else {
          await execFileAsync("unzip", ["-o", zipPath, "-d", this.binDir], {
            timeout: 60_000,
          });
        }
      } finally {
        await rm(zipPath, { force: true }).catch(() => {});
      }

      if (!(await this.isBinaryInstalled())) {
        throw new Error("Xray binary not found after extracting archive.");
      }

      if (process.platform !== "win32") {
        await chmod(this.binaryPath, 0o755);
      }

      return this.binaryPath;
    } catch (error) {
      this.lastError =
        error instanceof Error ? error.message : String(error);
      throw error;
    } finally {
      this.installing = false;
    }
  }

  async start(
    node: ParsedProxyNode,
    ports: { httpPort: number; socksPort: number },
  ): Promise<void> {
    await this.stop();
    this.lastError = null;
    this.recentLogs = [];

    const binary = await this.ensureBinary();
    const config = buildXrayConfig(node, ports);
    await writeFile(this.configPath, JSON.stringify(config, null, 2), "utf8");

    const proc = spawn(binary, ["run", "-c", this.configPath], {
      cwd: this.binDir,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    this.child = proc;

    let exited = false;
    proc.stdout?.on("data", (chunk: Buffer) => this.appendLog(chunk));
    proc.stderr?.on("data", (chunk: Buffer) => this.appendLog(chunk));
    proc.once("exit", (code, signal) => {
      exited = true;
      if (this.child === proc) {
        this.child = null;
        if (code !== 0 && code !== null) {
          const tail = this.recentLogs.slice(-3).join(" | ");
          this.lastError = tail
            ? `Xray exited (${code}): ${tail}`
            : `Xray exited with code ${code}`;
        } else if (signal && signal !== "SIGTERM" && signal !== "SIGKILL") {
          this.lastError = `Xray stopped by signal ${signal}`;
        }
      }
    });
    proc.once("error", (err) => {
      exited = true;
      if (this.child === proc) {
        this.child = null;
      }
      this.lastError = err.message;
    });

    const opened = await waitForPortOpen(
      ports.httpPort,
      8_000,
      () => exited || this.child !== proc,
    );
    if (!opened) {
      await this.stop();
      const tail = this.recentLogs.slice(-3).join(" | ");
      const msg =
        this.lastError ||
        (tail
          ? `Xray failed to open port ${ports.httpPort}: ${tail}`
          : `Xray did not open local port ${ports.httpPort} in time.`);
      this.lastError = msg;
      throw new Error(msg);
    }
  }

  async stop(): Promise<void> {
    const proc = this.child;
    this.child = null;
    if (!proc || proc.exitCode !== null) return;

    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        try {
          proc.kill("SIGKILL");
        } catch {
          // ignore
        }
        resolve();
      }, 3_000);
      proc.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
      try {
        proc.kill("SIGTERM");
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });
  }

  async testProxy(httpPort: number): Promise<ProxyTestResult> {
    const startMs = Date.now();
    const proxyUrl = `http://127.0.0.1:${httpPort}`;
    const curlBin = process.platform === "win32" ? "curl.exe" : "curl";

    try {
      const { stdout } = await execFileAsync(
        curlBin,
        [
          "-sS",
          "--max-time",
          "10",
          "-x",
          proxyUrl,
          "https://claude.ai/cdn-cgi/trace",
        ],
        { timeout: 12_000 },
      );
      const latencyMs = Date.now() - startMs;
      let ip: string | null = null;
      let location: string | null = null;
      for (const line of stdout.split(/\r?\n/)) {
        if (line.startsWith("ip=")) ip = line.slice(3).trim() || null;
        if (line.startsWith("loc=")) location = line.slice(4).trim() || null;
      }
      if (ip) {
        return { ok: true, ip, location, latencyMs, error: null };
      }
    } catch {
      // fallback to api.ipify.org
    }

    try {
      const { stdout } = await execFileAsync(
        curlBin,
        ["-sS", "--max-time", "10", "-x", proxyUrl, "https://api.ipify.org"],
        { timeout: 12_000 },
      );
      const ip = stdout.trim() || null;
      return {
        ok: ip !== null,
        ip,
        location: null,
        latencyMs: Date.now() - startMs,
        error: ip ? null : "Empty IP response from proxy test",
      };
    } catch (error) {
      return {
        ok: false,
        ip: null,
        location: null,
        latencyMs: Date.now() - startMs,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
