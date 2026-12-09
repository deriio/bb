import { describe, expect, it } from "vitest";
import {
  normalizeThermalState,
  parseMacosLowPowerMode,
  resolveEffectiveThermalState,
} from "../src/desktop-power-state.js";

describe("parseMacosLowPowerMode", () => {
  it("detects lowpowermode 1 in pmset -g output", () => {
    const sample = `System-wide power settings:
Currently in use:
 standby              1
 lowpowermode         1
 displaysleep         10`;
    expect(parseMacosLowPowerMode(sample)).toBe(true);
  });

  it("returns false when lowpowermode is 0 or absent", () => {
    expect(parseMacosLowPowerMode(" lowpowermode         0\n")).toBe(false);
    expect(parseMacosLowPowerMode(" displaysleep         10\n")).toBe(false);
  });
});

describe("resolveEffectiveThermalState", () => {
  it("preserves critical and serious thermal states", () => {
    expect(resolveEffectiveThermalState("critical", 100)).toBe("critical");
    expect(resolveEffectiveThermalState("serious", 100)).toBe("serious");
  });

  it("elevates to serious when OS CPU speed limit is throttled (<100%)", () => {
    expect(resolveEffectiveThermalState("nominal", 60)).toBe("serious");
    expect(resolveEffectiveThermalState("unknown", 75)).toBe("serious");
  });

  it("keeps nominal/unknown when speed limit is 100% or unavailable", () => {
    expect(resolveEffectiveThermalState("nominal", 100)).toBe("nominal");
    expect(resolveEffectiveThermalState("unknown", null)).toBe("unknown");
  });

  it("normalizes unknown raw strings safely", () => {
    expect(normalizeThermalState("fair")).toBe("fair");
    expect(normalizeThermalState("weird")).toBe("unknown");
    expect(normalizeThermalState(undefined)).toBe("unknown");
  });
});
