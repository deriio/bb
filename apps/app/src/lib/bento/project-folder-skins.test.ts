// @vitest-environment jsdom

import { createStore } from "jotai";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  bentoProjectFolderSkinsAtom,
  compressFolderImageFile,
  computeScaledFolderImageDimensions,
  FOLDER_IMAGE_MAX_EDGE,
  normalizeProjectFolderSkin,
  normalizeProjectFolderSkinsMap,
  PROJECT_FOLDER_PRESETS,
  resolveFolderPreset,
} from "./project-folder-skins";

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("project-folder-skins", () => {
  it("provides the 7 tactile presets without external URLs", () => {
    expect(PROJECT_FOLDER_PRESETS.map((p) => p.id)).toEqual([
      "obsidian",
      "leather",
      "burgundy",
      "titanium",
      "sand",
      "cobalt",
      "forest",
    ]);
    for (const preset of PROJECT_FOLDER_PRESETS) {
      const bg = String(preset.frontStyle.backgroundImage ?? "");
      expect(bg).not.toMatch(/https?:\/\//i);
    }
    expect(resolveFolderPreset("unknown").id).toBe("obsidian");
    expect(resolveFolderPreset("cobalt").id).toBe("cobalt");
  });

  it("normalizes and persists folder skins safely", () => {
    expect(
      normalizeProjectFolderSkin({
        presetId: "invalid",
        customImageUrl: "https://evil.example/a.png",
        emblemIcon: "  Code  ",
      }),
    ).toEqual({ emblemIcon: "Code" });

    expect(
      normalizeProjectFolderSkin({
        presetId: "obsidian",
        customImageUrl: "data:image/svg+xml;base64,PHN2Zz4=",
      }),
    ).toEqual({ presetId: "obsidian" });

    expect(
      normalizeProjectFolderSkin({
        presetId: "obsidian",
        customImageUrl: "javascript:alert(1)",
      }),
    ).toEqual({ presetId: "obsidian" });

    expect(
      normalizeProjectFolderSkin({
        presetId: "obsidian",
        customImageUrl: "/api/v1/settings/themes/../secret.png",
      }),
    ).toEqual({ presetId: "obsidian" });

    expect(
      normalizeProjectFolderSkinsMap({
        proj_1: {
          presetId: "burgundy",
          customImageUrl: "data:image/jpeg;base64,abc",
          emblemIcon: "Terminal",
        },
        proj_empty: {},
      }),
    ).toEqual({
      proj_1: {
        presetId: "burgundy",
        customImageUrl: "data:image/jpeg;base64,abc",
        emblemIcon: "Terminal",
      },
    });

    const store = createStore();
    store.set(bentoProjectFolderSkinsAtom, {
      proj_alpha: { presetId: "titanium", emblemIcon: "Code" },
    });
    expect(
      JSON.parse(
        window.localStorage.getItem("bb.bento.projectFolderSkins.v1") ?? "{}",
      ),
    ).toEqual({
      proj_alpha: { presetId: "titanium", emblemIcon: "Code" },
    });
  });

  it("scales large images to <= 320px and compresses via canvas JPEG 0.8", async () => {
    expect(computeScaledFolderImageDimensions(1280, 640)).toEqual({
      width: FOLDER_IMAGE_MAX_EDGE,
      height: 160,
    });
    expect(computeScaledFolderImageDimensions(200, 150)).toEqual({
      width: 200,
      height: 150,
    });

    const nonImage = new File(["hello"], "note.txt", { type: "text/plain" });
    await expect(compressFolderImageFile(nonImage)).rejects.toThrow(
      /изображения/i,
    );

    const drawImage = vi.fn();
    const toDataURL = vi.fn(() => "data:image/jpeg;base64,compressed");
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toDataURL,
    } as unknown as HTMLCanvasElement;

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      if (tagName === "canvas") return mockCanvas;
      return origCreateElement(tagName);
    });

    class MockFileReader {
      result: string | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readAsDataURL() {
        this.result = "data:image/png;base64,raw";
        this.onload?.();
      }
    }
    vi.stubGlobal("FileReader", MockFileReader);

    class MockImage {
      naturalWidth = 640;
      naturalHeight = 320;
      width = 640;
      height = 320;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        this.onload?.();
      }
    }
    vi.stubGlobal("Image", MockImage);

    const imgFile = new File(["img"], "cover.png", { type: "image/png" });
    const result = await compressFolderImageFile(imgFile);
    expect(result).toBe("data:image/jpeg;base64,compressed");
    expect(mockCanvas.width).toBe(320);
    expect(mockCanvas.height).toBe(160);
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 320, 160);
    expect(toDataURL).toHaveBeenCalledWith("image/jpeg", 0.8);

    vi.unstubAllGlobals();
  });
});
