import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_BUILDER_CONFIG,
  THEME_BUILDER_PRESETS,
  buildMeshGradientBackground,
  generateThemeCss,
  parseThemeBuilderConfig,
  pickContrastText,
} from "./theme-builder";

describe("theme-builder", () => {
  it("round-trips ThemeBuilderConfig through generated CSS metadata and blocks blur on live wallpapers in auto mode", () => {
    const config = {
      ...DEFAULT_THEME_BUILDER_CONFIG,
      background: "#101218",
      sidebar: "#171a22",
      surface: "#232836",
      accent: "#38bdf8",
      foreground: "#f1f5f9",
      wallpaperKind: "particles" as const,
      wallpaperOpacity: 70,
      surfaceOpacity: 76,
      backdropBlur: 18,
      radiusRem: 0.85,
      powerMode: "auto" as const,
    };

    const css = generateThemeCss(config);
    expect(css).toContain("--canvas: #101218;");
    expect(css).toContain("--primary: #38bdf8;");
    expect(css).not.toContain("backdrop-filter: blur(18px);");
    expect(css).toContain("backdrop-filter: none;");
    expect(css).toContain("--radius: 0.85rem;");

    const parsed = parseThemeBuilderConfig(css);
    expect(parsed).toEqual(config);
  });

  it("allows blur on live wallpapers only when powerMode is full", () => {
    const css = generateThemeCss({
      ...DEFAULT_THEME_BUILDER_CONFIG,
      wallpaperKind: "grid",
      backdropBlur: 14,
      powerMode: "full",
    });
    expect(css).toContain("backdrop-filter: blur(14px);");
    // Repeated thread cards and code blocks still never get backdrop-filter.
    expect(css).toContain(
      "[data-user-message-bubble],\n[data-timeline-card],\n[data-code-block] {\n  backdrop-filter: none !important;",
    );
  });

  it("never emits backdrop-filter blur in eco mode", () => {
    const css = generateThemeCss({
      ...DEFAULT_THEME_BUILDER_CONFIG,
      wallpaperKind: "mesh",
      backdropBlur: 12,
      powerMode: "eco",
    });
    expect(css).not.toContain("backdrop-filter: blur(");
  });

  it("returns null when CSS does not contain builder metadata", () => {
    expect(parseThemeBuilderConfig(":root { --canvas: #000; }")).toBeNull();
    expect(parseThemeBuilderConfig(null)).toBeNull();
  });

  it("picks high-contrast foreground text for dark and light accents", () => {
    expect(pickContrastText("#111111")).toBe("#f8fafc");
    expect(pickContrastText("#ffffff")).toBe("#111318");
  });

  it("generates valid CSS for every starter preset", () => {
    expect(THEME_BUILDER_PRESETS).toHaveLength(6);
    for (const preset of THEME_BUILDER_PRESETS) {
      const css = generateThemeCss(preset.config);
      expect(parseThemeBuilderConfig(css)).toEqual(preset.config);
    }
  });

  it("builds deterministic mesh gradients that vary with seed", () => {
    const colors: [string, string, string, string] = [
      "#101820",
      "#354b60",
      "#7394ac",
      "#b8d0de",
    ];
    const a1 = buildMeshGradientBackground(colors, 12);
    const a2 = buildMeshGradientBackground(colors, 12);
    const b = buildMeshGradientBackground(colors, 99);

    expect(a1).toBe(a2);
    expect(a1).not.toBe(b);
    expect(a1).toContain("radial-gradient(");
    expect(a1).toContain("#7394ac");
  });
});
