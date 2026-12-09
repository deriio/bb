import { useEffect, useMemo, useSyncExternalStore } from "react";
import { getBbDesktopInfo } from "@/lib/bb-desktop";
import {
  isAnimatedWallpaperKind,
  type ThemeBuilderConfig,
  type ThemePowerMode,
  type WallpaperKind,
} from "./theme-builder";

export interface ThemePerformanceInputs {
  powerMode: ThemePowerMode;
  wallpaperKind: WallpaperKind;
  animSpeed: number;
  backdropBlur: number;
  onBattery: boolean;
  lowPowerMode: boolean;
  thermalThrottled: boolean;
  isIntegratedGpu: boolean;
  isHighDpr: boolean;
  prefersReducedMotion: boolean;
  prefersReducedTransparency: boolean;
  isWindowActive: boolean;
  isIdle: boolean;
}

export type ThemePerformanceReason =
  | "eco-mode"
  | "low-power-mode"
  | "on-battery"
  | "thermal-throttled"
  | "reduced-motion"
  | "reduced-transparency"
  | "igpu-eco"
  | "window-inactive"
  | "idle"
  | "animated-blur-guard"
  | "igpu-throttled"
  | null;

export interface ThemePerformanceDecision {
  ecoActive: boolean;
  allowAnimation: boolean;
  disableBackdropBlur: boolean;
  /** True when global UI chrome (header pills, promptbox, tailwind backdrop-blur) should also drop blur. */
  suppressGlobalBlur: boolean;
  disableMeshBlurAndGrain: boolean;
  effectiveBackdropBlur: number;
  targetFps: number;
  canvasDpr: number;
  /** Maximum internal horizontal pixel width for 2D canvas wallpapers (GPU upscales for free). */
  canvasMaxWidth: number;
  reason: ThemePerformanceReason;
}

const IDLE_PAUSE_MS = 15_000;
const INTEGRATED_GPU_RE =
  /\b(intel.*(uhd|hd|iris|graphics)|swiftshader|llvmpipe|software|microsoft basic render)\b/i;

let cachedIntegratedGpu: boolean | null = null;

export function detectIntegratedOrSoftwareGpu(): boolean {
  if (cachedIntegratedGpu !== null) return cachedIntegratedGpu;
  if (typeof document === "undefined") {
    cachedIntegratedGpu = false;
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    // Request low-power GPU so dual-GPU laptops (e.g. Intel UHD + AMD dGPU) never wake the dGPU.
    const gl =
      canvas.getContext("webgl", {
        powerPreference: "low-power",
        failIfMajorPerformanceCaveat: false,
      }) ||
      canvas.getContext("experimental-webgl", {
        powerPreference: "low-power",
        failIfMajorPerformanceCaveat: false,
      });
    if (!gl || typeof (gl as WebGLRenderingContext).getExtension !== "function") {
      cachedIntegratedGpu = false;
      return false;
    }
    const webgl = gl as WebGLRenderingContext;
    const ext = webgl.getExtension("WEBGL_debug_renderer_info");
    if (!ext) {
      webgl.getExtension("WEBGL_lose_context")?.loseContext();
      cachedIntegratedGpu = false;
      return false;
    }
    const renderer = String(
      webgl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? "",
    );
    webgl.getExtension("WEBGL_lose_context")?.loseContext();
    cachedIntegratedGpu = INTEGRATED_GPU_RE.test(renderer);
    return cachedIntegratedGpu;
  } catch {
    cachedIntegratedGpu = false;
    return false;
  }
}

export function computeEffectiveThemeEffects(
  input: ThemePerformanceInputs,
): ThemePerformanceDecision {
  const isLiveWallpaper =
    isAnimatedWallpaperKind(input.wallpaperKind) ||
    input.wallpaperKind === "video";

  const ecoByMode = input.powerMode === "eco";
  const ecoByLowPowerMode = input.powerMode === "auto" && input.lowPowerMode;
  const ecoByBattery = input.powerMode === "auto" && input.onBattery;
  const ecoByThermal = input.powerMode === "auto" && input.thermalThrottled;
  const ecoByMotion = input.prefersReducedMotion;
  const ecoByTransparency = input.prefersReducedTransparency;
  const igpuAuto = input.powerMode === "auto" && input.isIntegratedGpu;
  const igpuRetinaAuto = igpuAuto && input.isHighDpr;

  const ecoActive =
    ecoByMode ||
    ecoByLowPowerMode ||
    ecoByBattery ||
    ecoByThermal ||
    ecoByMotion;

  // Live wallpapers ARE allowed on Intel iGPU + Retina when plugged in (AC power, not eco/thermal/idle):
  // CSS-composited wallpapers (aurora, starfield, grid) run on the GPU compositor with ~1-2% load,
  // and canvas wallpapers (particles, matrix, waves) run at low-res (max 960px) & 18fps without backdrop-filter.
  const allowAnimation =
    isLiveWallpaper &&
    input.animSpeed > 0 &&
    !ecoActive &&
    input.isWindowActive &&
    !input.isIdle;

  // Never combine live animated/video wallpaper with backdrop-filter blur in auto mode:
  // repaints underneath blur layers force full compositor readbacks every frame.
  const blockBlurForLiveWallpaper =
    input.powerMode !== "full" && isLiveWallpaper;

  // Suppress global backdrop-filter chrome whenever eco, accessibility, live wallpaper,
  // or Intel iGPU + Retina auto-protection is active.
  const suppressGlobalBlur =
    ecoActive ||
    ecoByTransparency ||
    blockBlurForLiveWallpaper ||
    igpuRetinaAuto;

  const disableBackdropBlur = input.backdropBlur <= 0 || suppressGlobalBlur;

  // Mesh gradients are naturally soft without CSS filter:blur; only eco disables subtle static grain.
  const disableMeshBlurAndGrain = ecoActive || igpuAuto;

  const maxBlur = igpuAuto ? 6 : 32;
  const effectiveBackdropBlur = disableBackdropBlur
    ? 0
    : Math.min(input.backdropBlur, maxBlur);

  // Ambient background animations never need 60fps or Retina pixel fill-rate.
  const targetFps = !allowAnimation
    ? 0
    : input.isIntegratedGpu
      ? 18
      : 24;
  const canvasDpr = input.isIntegratedGpu || input.isHighDpr ? 0.5 : 0.75;
  const canvasMaxWidth = input.isIntegratedGpu ? 960 : 1280;

  let reason: ThemePerformanceReason = null;
  if (ecoByMode) reason = "eco-mode";
  else if (ecoByLowPowerMode) reason = "low-power-mode";
  else if (ecoByBattery) reason = "on-battery";
  else if (ecoByThermal) reason = "thermal-throttled";
  else if (ecoByMotion) reason = "reduced-motion";
  else if (ecoByTransparency) reason = "reduced-transparency";
  else if (isLiveWallpaper && !input.isWindowActive) reason = "window-inactive";
  else if (isLiveWallpaper && input.isIdle) reason = "idle";
  else if (blockBlurForLiveWallpaper && input.backdropBlur > 0) {
    reason = "animated-blur-guard";
  } else if (isLiveWallpaper && igpuAuto) {
    reason = "igpu-throttled";
  } else if (igpuRetinaAuto) {
    reason = "igpu-eco";
  }

  return {
    ecoActive,
    allowAnimation,
    disableBackdropBlur,
    suppressGlobalBlur,
    disableMeshBlurAndGrain,
    effectiveBackdropBlur,
    targetFps,
    canvasDpr,
    canvasMaxWidth,
    reason,
  };
}

interface BatteryManagerLike extends EventTarget {
  charging: boolean;
  level: number;
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
}

interface EnvironmentSnapshot {
  onBattery: boolean;
  lowPowerMode: boolean;
  thermalThrottled: boolean;
  isIntegratedGpu: boolean;
  isHighDpr: boolean;
  prefersReducedMotion: boolean;
  prefersReducedTransparency: boolean;
  isWindowActive: boolean;
  isIdle: boolean;
}

function readMediaMatch(query: string): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia(query).matches;
}

function readWindowActive(): boolean {
  if (typeof document === "undefined") return true;
  if (document.visibilityState === "hidden") return false;
  if (typeof document.hasFocus === "function") {
    return document.hasFocus();
  }
  return true;
}

function readIsHighDpr(): boolean {
  return typeof window !== "undefined" && (window.devicePixelRatio || 1) >= 2;
}

// ---------------------------------------------------------------------------
// Shared singleton environment store so ThemeBackdrop & ThemeBuilderSection
// share a single set of IPC, media-query, visibility, DPR, and idle listeners.
// ---------------------------------------------------------------------------

const envListeners = new Set<() => void>();
let envStarted = false;
let envCleanup: (() => void) | null = null;
let idleDemandCount = 0;
let idleCleanup: (() => void) | null = null;

let envSnapshot: EnvironmentSnapshot = {
  onBattery: false,
  lowPowerMode: false,
  thermalThrottled: false,
  isIntegratedGpu: false,
  isHighDpr: false,
  prefersReducedMotion: false,
  prefersReducedTransparency: false,
  isWindowActive: true,
  isIdle: false,
};

function updateEnv(patch: Partial<EnvironmentSnapshot>): void {
  let changed = false;
  for (const key of Object.keys(patch) as (keyof EnvironmentSnapshot)[]) {
    if (envSnapshot[key] !== patch[key]) {
      changed = true;
      break;
    }
  }
  if (!changed) return;
  envSnapshot = { ...envSnapshot, ...patch };
  for (const listener of envListeners) {
    listener();
  }
}

function startEnvStore(): void {
  if (envStarted || typeof window === "undefined") return;
  envStarted = true;

  envSnapshot = {
    ...envSnapshot,
    isIntegratedGpu: detectIntegratedOrSoftwareGpu(),
    isHighDpr: readIsHighDpr(),
    prefersReducedMotion: readMediaMatch("(prefers-reduced-motion: reduce)"),
    prefersReducedTransparency: readMediaMatch(
      "(prefers-reduced-transparency: reduce)",
    ),
    isWindowActive: readWindowActive(),
  };

  const cleanups: (() => void)[] = [];

  // 1. Desktop power telemetry (Electron powerMonitor + macOS Low Power Mode)
  //    or fallback to Chromium Battery Status API in regular browsers.
  const desktop = getBbDesktopInfo();
  if (desktop?.getPowerState || desktop?.onPowerStateChange) {
    let cancelled = false;
    const applyDesktopPower = (state: {
      onBattery: boolean;
      lowPowerMode: boolean;
      thermalState: string;
    }) => {
      if (cancelled) return;
      updateEnv({
        onBattery: state.onBattery,
        lowPowerMode: state.lowPowerMode,
        thermalThrottled:
          state.thermalState === "serious" || state.thermalState === "critical",
      });
    };
    void desktop.getPowerState?.().then(applyDesktopPower).catch(() => {});
    const unsubscribe = desktop.onPowerStateChange?.(applyDesktopPower);
    cleanups.push(() => {
      cancelled = true;
      unsubscribe?.();
    });
  } else if (typeof navigator !== "undefined") {
    const nav = navigator as NavigatorWithBattery;
    if (typeof nav.getBattery === "function") {
      let cancelled = false;
      let batteryRef: BatteryManagerLike | null = null;
      const syncBattery = () => {
        if (cancelled || !batteryRef) return;
        updateEnv({ onBattery: !batteryRef.charging });
      };
      nav
        .getBattery()
        .then((battery) => {
          if (cancelled) return;
          batteryRef = battery;
          syncBattery();
          battery.addEventListener("chargingchange", syncBattery);
        })
        .catch(() => {});
      cleanups.push(() => {
        cancelled = true;
        batteryRef?.removeEventListener("chargingchange", syncBattery);
      });
    }
  }

  // 2. Accessibility media queries.
  if (window.matchMedia) {
    const motionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const transparencyMq = window.matchMedia(
      "(prefers-reduced-transparency: reduce)",
    );
    const onMotion = () =>
      updateEnv({ prefersReducedMotion: motionMq.matches });
    const onTransparency = () =>
      updateEnv({ prefersReducedTransparency: transparencyMq.matches });
    motionMq.addEventListener("change", onMotion);
    transparencyMq.addEventListener("change", onTransparency);
    cleanups.push(() => {
      motionMq.removeEventListener("change", onMotion);
      transparencyMq.removeEventListener("change", onTransparency);
    });
  }

  // 3. Window visibility, focus, and display DPR changes (moving between Retina & 1x monitors).
  const syncWindow = () => {
    const active = readWindowActive();
    updateEnv({
      isWindowActive: active,
      ...(active ? { isIdle: false } : {}),
    });
  };
  const syncDpr = () => {
    updateEnv({ isHighDpr: readIsHighDpr() });
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", syncWindow);
  }
  window.addEventListener("focus", syncWindow);
  window.addEventListener("blur", syncWindow);
  window.addEventListener("resize", syncDpr, { passive: true });
  cleanups.push(() => {
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", syncWindow);
    }
    window.removeEventListener("focus", syncWindow);
    window.removeEventListener("blur", syncWindow);
    window.removeEventListener("resize", syncDpr);
  });

  envCleanup = () => {
    for (const fn of cleanups) fn();
    cleanups.length = 0;
  };
}

function stopEnvStoreIfUnused(): void {
  if (envListeners.size > 0 || !envStarted) return;
  envStarted = false;
  envCleanup?.();
  envCleanup = null;
}

function startIdleTracker(): void {
  if (idleCleanup || typeof window === "undefined") return;
  let timerId = window.setTimeout(() => updateEnv({ isIdle: true }), IDLE_PAUSE_MS);
  let lastActivityAt = Date.now();

  const resetIdle = () => {
    const now = Date.now();
    if (now - lastActivityAt < 1000) return;
    lastActivityAt = now;
    if (envSnapshot.isIdle) {
      updateEnv({ isIdle: false });
    }
    window.clearTimeout(timerId);
    timerId = window.setTimeout(() => updateEnv({ isIdle: true }), IDLE_PAUSE_MS);
  };

  window.addEventListener("pointerdown", resetIdle, { passive: true });
  window.addEventListener("keydown", resetIdle, { passive: true });
  window.addEventListener("wheel", resetIdle, { passive: true });
  window.addEventListener("mousemove", resetIdle, { passive: true });

  idleCleanup = () => {
    window.clearTimeout(timerId);
    window.removeEventListener("pointerdown", resetIdle);
    window.removeEventListener("keydown", resetIdle);
    window.removeEventListener("wheel", resetIdle);
    window.removeEventListener("mousemove", resetIdle);
  };
}

function stopIdleTracker(): void {
  if (!idleCleanup) return;
  idleCleanup();
  idleCleanup = null;
  updateEnv({ isIdle: false });
}

function subscribeEnv(listener: () => void): () => void {
  envListeners.add(listener);
  startEnvStore();
  return () => {
    envListeners.delete(listener);
    stopEnvStoreIfUnused();
  };
}

function getEnvSnapshot(): EnvironmentSnapshot {
  return envSnapshot;
}

const SERVER_SNAPSHOT: EnvironmentSnapshot = {
  onBattery: false,
  lowPowerMode: false,
  thermalThrottled: false,
  isIntegratedGpu: false,
  isHighDpr: false,
  prefersReducedMotion: false,
  prefersReducedTransparency: false,
  isWindowActive: true,
  isIdle: false,
};

export function useThemePerformanceState(
  config: ThemeBuilderConfig | null,
): ThemePerformanceDecision {
  const env = useSyncExternalStore(
    subscribeEnv,
    getEnvSnapshot,
    () => SERVER_SNAPSHOT,
  );

  // Only track user idle when a live wallpaper is enabled and could actually animate.
  const shouldTrackIdle = Boolean(
    config &&
      (isAnimatedWallpaperKind(config.wallpaperKind) ||
        config.wallpaperKind === "video") &&
      config.animSpeed > 0 &&
      config.powerMode !== "eco" &&
      !env.prefersReducedMotion &&
      !(
        config.powerMode === "auto" &&
        (env.onBattery || env.lowPowerMode || env.thermalThrottled)
      ) &&
      env.isWindowActive,
  );

  useEffect(() => {
    if (!shouldTrackIdle) return;
    idleDemandCount += 1;
    if (idleDemandCount === 1) {
      startIdleTracker();
    }
    return () => {
      idleDemandCount = Math.max(0, idleDemandCount - 1);
      if (idleDemandCount === 0) {
        stopIdleTracker();
      }
    };
  }, [shouldTrackIdle]);

  return useMemo(() => {
    return computeEffectiveThemeEffects({
      powerMode: config?.powerMode ?? "auto",
      wallpaperKind: config?.wallpaperKind ?? "none",
      animSpeed: config?.animSpeed ?? 0,
      backdropBlur: config?.backdropBlur ?? 8,
      onBattery: env.onBattery,
      lowPowerMode: env.lowPowerMode,
      thermalThrottled: env.thermalThrottled,
      isIntegratedGpu: env.isIntegratedGpu,
      isHighDpr: env.isHighDpr,
      prefersReducedMotion: env.prefersReducedMotion,
      prefersReducedTransparency: env.prefersReducedTransparency,
      isWindowActive: env.isWindowActive,
      isIdle: env.isIdle,
    });
  }, [config, env]);
}
