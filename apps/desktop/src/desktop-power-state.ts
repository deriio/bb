import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type {
  BbDesktopPowerState,
  BbDesktopThermalState,
} from "@bb/desktop-contract";
import { powerMonitor, systemPreferences } from "electron";

const execFileAsync = promisify(execFile);

const MACOS_FALLBACK_POLL_MS = 60_000;
const LOW_POWER_MODE_RE = /\blowpowermode\s+1\b/i;
const MACOS_POWER_STATE_NOTIFICATION =
  "NSProcessInfoPowerStateDidChangeNotification";

export function parseMacosLowPowerMode(pmsetOutput: string): boolean {
  return LOW_POWER_MODE_RE.test(pmsetOutput);
}

export function normalizeThermalState(
  raw: string | undefined,
): BbDesktopThermalState {
  if (
    raw === "nominal" ||
    raw === "fair" ||
    raw === "serious" ||
    raw === "critical"
  ) {
    return raw;
  }
  return "unknown";
}

export function resolveEffectiveThermalState(
  rawThermal: BbDesktopThermalState,
  speedLimitPercent: number | null,
): BbDesktopThermalState {
  if (rawThermal === "critical" || rawThermal === "serious") {
    return rawThermal;
  }
  if (
    typeof speedLimitPercent === "number" &&
    Number.isFinite(speedLimitPercent) &&
    speedLimitPercent > 0 &&
    speedLimitPercent < 100
  ) {
    return "serious";
  }
  return rawThermal;
}

/**
 * Returns `true`/`false` when `pmset -g` succeeds, or `null` on timeout/error
 * so callers preserve the last known state instead of falsely resetting to `false`.
 */
async function queryMacosLowPowerMode(): Promise<boolean | null> {
  if (process.platform !== "darwin") {
    return false;
  }
  try {
    const { stdout } = await execFileAsync("pmset", ["-g"], {
      timeout: 1500,
    });
    return parseMacosLowPowerMode(stdout);
  } catch {
    return null;
  }
}

export interface DesktopPowerStateMonitor {
  getState(): BbDesktopPowerState;
  start(): void;
  stop(): void;
}

export function createDesktopPowerStateMonitor(
  onChange: (state: BbDesktopPowerState) => void,
): DesktopPowerStateMonitor {
  let state: BbDesktopPowerState = {
    onBattery: false,
    lowPowerMode: false,
    thermalState: "unknown",
  };
  let rawThermalState: BbDesktopThermalState = "unknown";
  let speedLimitPercent: number | null = null;
  let started = false;
  let suspendedOrLocked = false;
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let macosNotificationId: number | null = null;
  let inFlightLowPowerCheck: Promise<void> | null = null;

  const emitIfChanged = (next: BbDesktopPowerState): void => {
    if (
      next.onBattery === state.onBattery &&
      next.lowPowerMode === state.lowPowerMode &&
      next.thermalState === state.thermalState
    ) {
      return;
    }
    state = next;
    onChange(state);
  };

  const syncFromPowerMonitor = (): void => {
    let onBattery = state.onBattery;
    try {
      if (typeof powerMonitor.isOnBatteryPower === "function") {
        onBattery = powerMonitor.isOnBatteryPower();
      }
    } catch {
      // Ignore if powerMonitor is not yet ready.
    }
    try {
      if (typeof powerMonitor.getCurrentThermalState === "function") {
        rawThermalState = normalizeThermalState(
          powerMonitor.getCurrentThermalState(),
        );
      }
    } catch {
      // Ignore on unsupported platforms (e.g. Windows / Linux).
    }
    emitIfChanged({
      ...state,
      onBattery,
      thermalState: resolveEffectiveThermalState(
        rawThermalState,
        speedLimitPercent,
      ),
    });
  };

  const refreshMacosLowPowerMode = (): void => {
    if (
      process.platform !== "darwin" ||
      suspendedOrLocked ||
      inFlightLowPowerCheck
    ) {
      return;
    }
    inFlightLowPowerCheck = queryMacosLowPowerMode()
      .then((lowPowerMode) => {
        if (lowPowerMode === null) {
          // Preserve previous value on timeout/error.
          return;
        }
        emitIfChanged({
          ...state,
          lowPowerMode,
        });
      })
      .finally(() => {
        inFlightLowPowerCheck = null;
      });
  };

  const startFallbackPollIfNeeded = (): void => {
    if (
      process.platform !== "darwin" ||
      macosNotificationId !== null ||
      pollTimer !== null ||
      suspendedOrLocked
    ) {
      return;
    }
    pollTimer = setInterval(refreshMacosLowPowerMode, MACOS_FALLBACK_POLL_MS);
    pollTimer.unref?.();
  };

  const stopFallbackPoll = (): void => {
    if (pollTimer !== null) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const handleOnBattery = (): void => {
    emitIfChanged({ ...state, onBattery: true });
    refreshMacosLowPowerMode();
  };

  const handleOnAc = (): void => {
    emitIfChanged({ ...state, onBattery: false });
    refreshMacosLowPowerMode();
  };

  const handleThermalChange = (details?: { state?: string }): void => {
    rawThermalState = normalizeThermalState(
      details?.state ??
        (typeof powerMonitor.getCurrentThermalState === "function"
          ? powerMonitor.getCurrentThermalState()
          : undefined),
    );
    emitIfChanged({
      ...state,
      thermalState: resolveEffectiveThermalState(
        rawThermalState,
        speedLimitPercent,
      ),
    });
  };

  const handleSpeedLimitChange = (details?: { limit?: number }): void => {
    if (typeof details?.limit === "number" && Number.isFinite(details.limit)) {
      speedLimitPercent = details.limit;
      emitIfChanged({
        ...state,
        thermalState: resolveEffectiveThermalState(
          rawThermalState,
          speedLimitPercent,
        ),
      });
    }
  };

  const handleSuspendOrLock = (): void => {
    suspendedOrLocked = true;
    stopFallbackPoll();
  };

  const handleResumeOrUnlock = (): void => {
    suspendedOrLocked = false;
    syncFromPowerMonitor();
    refreshMacosLowPowerMode();
    startFallbackPollIfNeeded();
  };

  return {
    getState(): BbDesktopPowerState {
      return state;
    },
    start(): void {
      if (started) return;
      started = true;
      suspendedOrLocked = false;
      syncFromPowerMonitor();

      powerMonitor.on("on-battery", handleOnBattery);
      powerMonitor.on("on-ac", handleOnAc);
      powerMonitor.on("thermal-state-change", handleThermalChange);
      powerMonitor.on("speed-limit-change", handleSpeedLimitChange);
      powerMonitor.on("suspend", handleSuspendOrLock);
      powerMonitor.on("lock-screen", handleSuspendOrLock);
      powerMonitor.on("resume", handleResumeOrUnlock);
      powerMonitor.on("unlock-screen", handleResumeOrUnlock);

      if (process.platform === "darwin") {
        // NSProcessInfoPowerStateDidChangeNotification is posted on NSNotificationCenter.defaultCenter,
        // which in Electron maps to subscribeLocalNotification (not distributed subscribeNotification).
        try {
          if (
            typeof systemPreferences.subscribeLocalNotification === "function"
          ) {
            macosNotificationId = systemPreferences.subscribeLocalNotification(
              MACOS_POWER_STATE_NOTIFICATION,
              () => {
                refreshMacosLowPowerMode();
              },
            );
          }
        } catch {
          macosNotificationId = null;
        }
        refreshMacosLowPowerMode();
        startFallbackPollIfNeeded();
      }
    },
    stop(): void {
      if (!started) return;
      started = false;
      powerMonitor.off("on-battery", handleOnBattery);
      powerMonitor.off("on-ac", handleOnAc);
      powerMonitor.off("thermal-state-change", handleThermalChange);
      powerMonitor.off("speed-limit-change", handleSpeedLimitChange);
      powerMonitor.off("suspend", handleSuspendOrLock);
      powerMonitor.off("lock-screen", handleSuspendOrLock);
      powerMonitor.off("resume", handleResumeOrUnlock);
      powerMonitor.off("unlock-screen", handleResumeOrUnlock);
      stopFallbackPoll();
      if (
        macosNotificationId !== null &&
        typeof systemPreferences.unsubscribeLocalNotification === "function"
      ) {
        try {
          systemPreferences.unsubscribeLocalNotification(macosNotificationId);
        } catch {
          // Ignore unsubscribe errors on shutdown.
        }
        macosNotificationId = null;
      }
    },
  };
}
