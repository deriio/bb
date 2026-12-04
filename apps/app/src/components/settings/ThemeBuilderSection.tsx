import { useEffect, useRef, useState } from "react";
import {
  customThemeNameSchema,
  isBuiltInThemeId,
  type AppTheme,
  type FaviconColorPreference,
} from "@bb/domain";
import { Button } from "@bb/shared-ui/button";
import { Icon } from "@bb/shared-ui/icon";
import { Input } from "@bb/shared-ui/input";
import { SettingsSection } from "@bb/shared-ui/settings-section";
import { invalidateSystemConfig } from "@/hooks/cache-owners/system-cache-effects";
import { appQueryClient } from "@/lib/app-query-client";
import { sdk } from "@/lib/sdk";
import {
  applyAppThemeCss,
  clearAppThemePreview,
  previewAppThemeCss,
} from "@/lib/themes";
import {
  DEFAULT_THEME_BUILDER_CONFIG,
  THEME_BUILDER_PRESETS,
  generateThemeCss,
  parseThemeBuilderConfig,
  type MeshColors,
  type ThemeBuilderConfig,
  type WallpaperKind,
} from "@/lib/themes/theme-builder";

interface ThemeBuilderSectionProps {
  appearance: AppTheme;
  faviconColor: FaviconColorPreference;
  disabled?: boolean;
}

const WALLPAPER_OPTIONS: readonly { value: WallpaperKind; label: string }[] = [
  { value: "none", label: "Без фона" },
  { value: "mesh", label: "Mesh Gradient" },
  { value: "aurora", label: "Аурора" },
  { value: "particles", label: "Частицы" },
  { value: "matrix", label: "Матрица" },
  { value: "waves", label: "Волны" },
  { value: "starfield", label: "Звёзды" },
  { value: "grid", label: "Сетка" },
  { value: "image", label: "Фото / GIF" },
  { value: "video", label: "Видео" },
];

const COLOR_SLOTS: readonly {
  key: keyof Pick<
    ThemeBuilderConfig,
    "background" | "sidebar" | "surface" | "accent" | "foreground"
  >;
  label: string;
}[] = [
  { key: "background", label: "Основной фон" },
  { key: "sidebar", label: "Сайдбар" },
  { key: "surface", label: "Панели и карточки" },
  { key: "accent", label: "Акцент" },
  { key: "foreground", label: "Текст" },
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Failed to read file."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

function resolveInitialThemeName(themeId: string): string {
  if (!isBuiltInThemeId(themeId) && customThemeNameSchema.safeParse(themeId).success) {
    return themeId;
  }
  return "custom";
}

export function ThemeBuilderSection({
  appearance,
  faviconColor,
  disabled = false,
}: ThemeBuilderSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [themeName, setThemeName] = useState(() =>
    resolveInitialThemeName(appearance.themeId),
  );
  const [config, setConfig] = useState<ThemeBuilderConfig>(
    () =>
      parseThemeBuilderConfig(appearance.customCss) ??
      DEFAULT_THEME_BUILDER_CONFIG,
  );
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sync from active appearance when user switches themes outside the builder.
  useEffect(() => {
    const parsed = parseThemeBuilderConfig(appearance.customCss);
    if (parsed) {
      setConfig(parsed);
    }
    if (
      !isBuiltInThemeId(appearance.themeId) &&
      customThemeNameSchema.safeParse(appearance.themeId).success
    ) {
      setThemeName(appearance.themeId);
    }
    setIsDirty(false);
  }, [appearance.themeId, appearance.customCss]);

  // Clear uncommitted preview on unmount.
  useEffect(
    () => () => {
      clearAppThemePreview();
    },
    [],
  );

  const updateConfig = (patch: Partial<ThemeBuilderConfig>) => {
    setErrorMessage(null);
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      previewAppThemeCss(generateThemeCss(next));
      return next;
    });
    setIsDirty(true);
  };

  const handleResetPreview = () => {
    clearAppThemePreview();
    const parsed = parseThemeBuilderConfig(appearance.customCss);
    setConfig(parsed ?? DEFAULT_THEME_BUILDER_CONFIG);
    setIsDirty(false);
    setErrorMessage(null);
  };

  const handleSave = async () => {
    const cleanName = themeName.trim() || "custom";
    const parsedName = customThemeNameSchema.safeParse(cleanName);
    if (!parsedName.success) {
      setErrorMessage(
        parsedName.error.issues[0]?.message ?? "Некорректное имя темы.",
      );
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      const css = generateThemeCss(config);
      await sdk.theme.saveCustom({ themeId: cleanName, css });
      await sdk.theme.set({ themeId: cleanName, faviconColor });
      applyAppThemeCss(css);
      setIsDirty(false);
      invalidateSystemConfig({ queryClient: appQueryClient });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Не удалось сохранить тему.",
      );
    }
    setIsSaving(false);
  };

  const handleBackgroundFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const cleanName = themeName.trim() || "custom";
    if (!customThemeNameSchema.safeParse(cleanName).success) {
      setErrorMessage("Сначала укажите корректное имя темы (латиница, цифры, '-', '_').");
      return;
    }

    const nextKind: WallpaperKind = file.type.startsWith("video/")
      ? "video"
      : "image";
    setIsUploading(true);
    setErrorMessage(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const { url } = await sdk.theme.uploadBackground({
        themeId: cleanName,
        dataUrl,
      });
      updateConfig({
        wallpaperKind: nextKind,
        wallpaperUrl: url,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Не удалось загрузить файл.",
      );
    }
    setIsUploading(false);
  };

  const hasWallpaper = config.wallpaperKind !== "none";
  const isMeshWallpaper = config.wallpaperKind === "mesh";
  const isAnimatedWallpaper =
    config.wallpaperKind === "aurora" ||
    config.wallpaperKind === "particles" ||
    config.wallpaperKind === "matrix" ||
    config.wallpaperKind === "waves" ||
    config.wallpaperKind === "starfield" ||
    config.wallpaperKind === "grid";
  const isMediaWallpaper =
    config.wallpaperKind === "image" || config.wallpaperKind === "video";

  const updateMeshColor = (index: 0 | 1 | 2 | 3, value: string) => {
    const nextColors = [...config.meshColors] as MeshColors;
    nextColors[index] = value;
    updateConfig({ meshColors: nextColors });
  };

  const handleRandomizeMesh = () => {
    const nextSeed = Math.floor(Math.random() * 9998) + 1;
    updateConfig({ meshSeed: nextSeed });
  };

  return (
    <SettingsSection title="Конструктор темы">
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="text-xs font-medium text-muted-foreground">
            Стартовые пресеты
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {THEME_BUILDER_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() => updateConfig(preset.config)}
                className="group flex flex-col items-start gap-1.5 rounded-lg border border-border bg-surface-raised p-2.5 text-left transition-colors hover:border-primary/50 hover:bg-state-hover disabled:opacity-50"
              >
                <div className="flex w-full items-center gap-1">
                  <span
                    className="size-3.5 rounded-full border border-border/60"
                    style={{ backgroundColor: preset.config.background }}
                  />
                  <span
                    className="size-3.5 rounded-full border border-border/60"
                    style={{ backgroundColor: preset.config.sidebar }}
                  />
                  <span
                    className="size-3.5 rounded-full border border-border/60"
                    style={{ backgroundColor: preset.config.surface }}
                  />
                  <span
                    className="ml-auto size-3.5 rounded-full"
                    style={{ backgroundColor: preset.config.accent }}
                  />
                </div>
                <div className="text-xs font-medium text-foreground">
                  {preset.name}
                </div>
                <div className="line-clamp-1 text-[11px] text-muted-foreground">
                  {preset.description}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COLOR_SLOTS.map((slot) => (
            <label
              key={slot.key}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-raised px-3 py-2"
            >
              <span className="text-xs font-medium text-foreground">
                {slot.label}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={config[slot.key]}
                  disabled={disabled}
                  onChange={(event) =>
                    updateConfig({ [slot.key]: event.target.value })
                  }
                  className="size-6 cursor-pointer rounded border border-border bg-transparent p-0"
                  aria-label={slot.label}
                />
                <Input
                  value={config[slot.key]}
                  disabled={disabled}
                  onChange={(event) =>
                    updateConfig({ [slot.key]: event.target.value })
                  }
                  className="h-7 w-20 px-1.5 font-mono text-xs"
                  aria-label={`${slot.label} HEX`}
                />
              </div>
            </label>
          ))}
        </div>

        <div className="space-y-3 rounded-lg border border-border bg-surface-raised p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-foreground">
              Фон и живые обои
            </span>
            <div className="flex flex-wrap gap-1">
              {WALLPAPER_OPTIONS.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={
                    config.wallpaperKind === option.value ? "default" : "outline"
                  }
                  disabled={disabled}
                  onClick={() => updateConfig({ wallpaperKind: option.value })}
                  className="h-7 px-2.5 text-xs"
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>

          {isMeshWallpaper && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border/60 bg-background/40 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Цвета градиента:
                </span>
                {([0, 1, 2, 3] as const).map((idx) => (
                  <input
                    key={idx}
                    type="color"
                    value={config.meshColors[idx]}
                    disabled={disabled}
                    onChange={(event) => updateMeshColor(idx, event.target.value)}
                    className="size-6 cursor-pointer rounded border border-border bg-transparent p-0"
                    aria-label={`Цвет меш-градиента ${idx + 1}`}
                  />
                ))}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={handleRandomizeMesh}
                className="h-7 px-2.5 text-xs"
              >
                <Icon name="Shuffle" className="size-3.5" />
                Рандомизировать
              </Button>
            </div>
          )}

          {isAnimatedWallpaper && (
            <div className="space-y-3 rounded-md border border-border/60 bg-background/40 px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  Цвет анимации
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={config.animColor ?? config.accent}
                    disabled={disabled}
                    onChange={(event) =>
                      updateConfig({ animColor: event.target.value })
                    }
                    className="size-6 cursor-pointer rounded border border-border bg-transparent p-0"
                    aria-label="Цвет анимации"
                  />
                  {config.animColor && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={disabled}
                      onClick={() => updateConfig({ animColor: null })}
                      className="h-7 px-2 text-xs"
                    >
                      Как акцент
                    </Button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="flex justify-between text-muted-foreground">
                    <span>Плотность</span>
                    <span className="font-mono">{config.animDensity}%</span>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={config.animDensity}
                    disabled={disabled}
                    onChange={(event) =>
                      updateConfig({ animDensity: Number(event.target.value) })
                    }
                    className="accent-primary"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="flex justify-between text-muted-foreground">
                    <span>Размер</span>
                    <span className="font-mono">{config.animSize.toFixed(1)}x</span>
                  </span>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.1}
                    value={config.animSize}
                    disabled={disabled}
                    onChange={(event) =>
                      updateConfig({ animSize: Number(event.target.value) })
                    }
                    className="accent-primary"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="flex justify-between text-muted-foreground">
                    <span>Скорость</span>
                    <span className="font-mono">{config.animSpeed.toFixed(1)}x</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={2.5}
                    step={0.1}
                    value={config.animSpeed}
                    disabled={disabled}
                    onChange={(event) =>
                      updateConfig({ animSpeed: Number(event.target.value) })
                    }
                    className="accent-primary"
                  />
                </label>
              </div>
            </div>
          )}

          {isMediaWallpaper && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept={
                  config.wallpaperKind === "video"
                    ? "video/mp4,video/webm"
                    : "image/png,image/jpeg,image/webp,image/gif,image/avif"
                }
                onChange={handleBackgroundFileChange}
                className="hidden"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled || isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Icon name="Upload" className="size-3.5" />
                {isUploading ? "Загрузка..." : "Загрузить файл"}
              </Button>
              <Input
                value={config.wallpaperUrl ?? ""}
                disabled={disabled}
                placeholder="Или вставьте URL картинки / GIF / видео"
                onChange={(event) =>
                  updateConfig({ wallpaperUrl: event.target.value || null })
                }
                className="h-8 min-w-48 flex-1 text-xs"
              />
              {config.wallpaperUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={disabled}
                  onClick={() => updateConfig({ wallpaperUrl: null })}
                >
                  Очистить
                </Button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            {hasWallpaper && (
              <>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="flex justify-between text-muted-foreground">
                    <span>Яркость фона</span>
                    <span className="font-mono">{config.wallpaperOpacity}%</span>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={config.wallpaperOpacity}
                    disabled={disabled}
                    onChange={(event) =>
                      updateConfig({
                        wallpaperOpacity: Number(event.target.value),
                      })
                    }
                    className="accent-primary"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="flex justify-between text-muted-foreground">
                    <span>Прозрачность панелей</span>
                    <span className="font-mono">{config.surfaceOpacity}%</span>
                  </span>
                  <input
                    type="range"
                    min={25}
                    max={100}
                    value={config.surfaceOpacity}
                    disabled={disabled}
                    onChange={(event) =>
                      updateConfig({
                        surfaceOpacity: Number(event.target.value),
                      })
                    }
                    className="accent-primary"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="flex justify-between text-muted-foreground">
                    <span>Размытие (Blur)</span>
                    <span className="font-mono">{config.backdropBlur}px</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={32}
                    value={config.backdropBlur}
                    disabled={disabled}
                    onChange={(event) =>
                      updateConfig({
                        backdropBlur: Number(event.target.value),
                      })
                    }
                    className="accent-primary"
                  />
                </label>
                {isMeshWallpaper && (
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="flex justify-between text-muted-foreground">
                      <span>Зернистость (Grain)</span>
                      <span className="font-mono">{config.meshGrain}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      value={config.meshGrain}
                      disabled={disabled}
                      onChange={(event) =>
                        updateConfig({
                          meshGrain: Number(event.target.value),
                        })
                      }
                      className="accent-primary"
                    />
                  </label>
                )}
              </>
            )}

            <label className="flex flex-col gap-1 text-xs">
              <span className="flex justify-between text-muted-foreground">
                <span>Скругление углов</span>
                <span className="font-mono">{config.radiusRem.toFixed(2)}rem</span>
              </span>
              <input
                type="range"
                min={0}
                max={1.25}
                step={0.05}
                value={config.radiusRem}
                disabled={disabled}
                onChange={(event) =>
                  updateConfig({ radiusRem: Number(event.target.value) })
                }
                className="accent-primary"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={themeName}
            disabled={disabled || isSaving}
            onChange={(event) => setThemeName(event.target.value)}
            placeholder="Имя темы (например: custom)"
            className="h-8 w-44 text-xs"
            aria-label="Имя темы"
          />
          <Button
            type="button"
            size="sm"
            disabled={disabled || isSaving}
            onClick={handleSave}
          >
            {isSaving ? "Сохранение..." : "Применить и сохранить"}
          </Button>
          {isDirty && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled || isSaving}
              onClick={handleResetPreview}
            >
              Отменить предпросмотр
            </Button>
          )}
        </div>

        {errorMessage && (
          <div className="text-xs text-destructive-text">{errorMessage}</div>
        )}
      </div>
    </SettingsSection>
  );
}
