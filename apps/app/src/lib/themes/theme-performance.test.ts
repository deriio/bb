import { describe, expect, it } from "vitest";
import {
  computeEffectiveThemeEffects,
  type ThemePerformanceInputs,
} from "./theme-performance";

const BASE_INPUT: ThemePerformanceInputs = {
  powerMode: "auto",
  wallpaperKind: "grid",
  animSpeed: 1,
  backdropBlur: 14,
  onBattery: false,
  lowPowerMode: false,
  thermalThrottled: false,
  isIntegratedGpu: false,
  isHighDpr: true,
  prefersReducedMotion: false,
  prefersReducedTransparency: false,
  isWindowActive: true,
  isIdle: false,
};

describe("computeEffectiveThemeEffects", () => {
  it("disables animation, blur, and mesh effects in OS Low Power Mode", () => {
    const decision = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      lowPowerMode: true,
    });
    expect(decision.ecoActive).toBe(true);
    expect(decision.allowAnimation).toBe(false);
    expect(decision.disableBackdropBlur).toBe(true);
    expect(decision.suppressGlobalBlur).toBe(true);
    expect(decision.disableMeshBlurAndGrain).toBe(true);
    expect(decision.effectiveBackdropBlur).toBe(0);
    expect(decision.targetFps).toBe(0);
    expect(decision.reason).toBe("low-power-mode");
  });

  it("disables animation and blur on battery in auto mode", () => {
    const decision = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      onBattery: true,
    });
    expect(decision.ecoActive).toBe(true);
    expect(decision.allowAnimation).toBe(false);
    expect(decision.disableBackdropBlur).toBe(true);
    expect(decision.suppressGlobalBlur).toBe(true);
    expect(decision.reason).toBe("on-battery");
  });

  it("allows lightweight live wallpaper on Intel iGPU + Retina on AC power without backdrop-filter blur", () => {
    const decision = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      wallpaperKind: "grid",
      backdropBlur: 0,
      isIntegratedGpu: true,
      isHighDpr: true,
    });
    expect(decision.allowAnimation).toBe(true);
    expect(decision.targetFps).toBe(18);
    expect(decision.canvasDpr).toBe(0.5);
    expect(decision.canvasMaxWidth).toBe(960);
    expect(decision.disableBackdropBlur).toBe(true);
    expect(decision.suppressGlobalBlur).toBe(true);
    expect(decision.reason).toBe("igpu-throttled");
  });

  it("disables backdrop-filter blur on static mesh with Intel iGPU + Retina in auto mode", () => {
    const decision = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      wallpaperKind: "mesh",
      isIntegratedGpu: true,
      isHighDpr: true,
    });
    expect(decision.allowAnimation).toBe(false);
    expect(decision.disableBackdropBlur).toBe(true);
    expect(decision.suppressGlobalBlur).toBe(true);
    expect(decision.disableMeshBlurAndGrain).toBe(true);
    expect(decision.effectiveBackdropBlur).toBe(0);
    expect(decision.reason).toBe("igpu-eco");
  });

  it("never combines live wallpaper with backdrop-filter blur in auto mode on fast GPU", () => {
    const decision = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      wallpaperKind: "grid",
      backdropBlur: 14,
      isIntegratedGpu: false,
    });
    expect(decision.allowAnimation).toBe(true);
    expect(decision.targetFps).toBe(24);
    expect(decision.disableBackdropBlur).toBe(true);
    expect(decision.suppressGlobalBlur).toBe(true);
    expect(decision.effectiveBackdropBlur).toBe(0);
    expect(decision.reason).toBe("animated-blur-guard");
  });

  it("does not suppress global chrome blur on fast GPU when wallpaperKind is none and backdropBlur is 0", () => {
    const decision = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      wallpaperKind: "none",
      backdropBlur: 0,
      isIntegratedGpu: false,
      isHighDpr: true,
    });
    expect(decision.disableBackdropBlur).toBe(true);
    expect(decision.suppressGlobalBlur).toBe(false);
    expect(decision.reason).toBeNull();
  });

  it("pauses live animation when window is inactive or user is idle", () => {
    const inactive = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      isWindowActive: false,
    });
    expect(inactive.allowAnimation).toBe(false);
    expect(inactive.reason).toBe("window-inactive");

    const idle = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      isIdle: true,
    });
    expect(idle.allowAnimation).toBe(false);
    expect(idle.reason).toBe("idle");
  });

  it("allows all effects only when user explicitly selects full powerMode", () => {
    const decision = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      powerMode: "full",
      isIntegratedGpu: true,
      onBattery: true,
      lowPowerMode: true,
    });
    expect(decision.ecoActive).toBe(false);
    expect(decision.allowAnimation).toBe(true);
    expect(decision.disableBackdropBlur).toBe(false);
    expect(decision.suppressGlobalBlur).toBe(false);
    expect(decision.effectiveBackdropBlur).toBe(14);
  });

  it("disables everything in explicit eco mode", () => {
    const decision = computeEffectiveThemeEffects({
      ...BASE_INPUT,
      powerMode: "eco",
      wallpaperKind: "mesh",
    });
    expect(decision.ecoActive).toBe(true);
    expect(decision.allowAnimation).toBe(false);
    expect(decision.disableBackdropBlur).toBe(true);
    expect(decision.suppressGlobalBlur).toBe(true);
    expect(decision.disableMeshBlurAndGrain).toBe(true);
    expect(decision.reason).toBe("eco-mode");
  });
});
