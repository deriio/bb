import type { AppTheme, AppThemeSelection } from "@bb/domain";
import type { ThemeCatalogResponse } from "@bb/server-contract";
import { signalRequestArgs, type CreateSdkAreaArgs } from "./common.js";

export type ThemeGetResult = AppTheme;
export type ThemeCatalogResult = ThemeCatalogResponse;
export type ThemeSetInput = AppThemeSelection;
export type ThemeSetResult = AppTheme;
export type ThemeResolveResult = AppTheme;

export interface ThemeCatalogArgs {
  signal?: AbortSignal;
}

export interface ThemeGetArgs {
  signal?: AbortSignal;
}

export interface ThemeResolveArgs {
  themeId: string;
  signal?: AbortSignal;
}

export interface ThemeSaveCustomArgs {
  themeId: string;
  css: string;
}

export interface ThemeDeleteCustomArgs {
  themeId: string;
}

export interface ThemeUploadBackgroundArgs {
  themeId: string;
  dataUrl: string;
}

export interface ThemeArea {
  get(args?: ThemeGetArgs): Promise<ThemeGetResult>;
  catalog(args?: ThemeCatalogArgs): Promise<ThemeCatalogResult>;
  resolve(args: ThemeResolveArgs): Promise<ThemeResolveResult>;
  set(selection: ThemeSetInput): Promise<ThemeSetResult>;
  set(themeId: string): Promise<ThemeSetResult>;
  saveCustom(args: ThemeSaveCustomArgs): Promise<ThemeSetResult>;
  deleteCustom(args: ThemeDeleteCustomArgs): Promise<void>;
  uploadBackground(args: ThemeUploadBackgroundArgs): Promise<{ url: string }>;
  deleteBackground(args: ThemeDeleteCustomArgs): Promise<void>;
}

export function createThemeArea(args: CreateSdkAreaArgs): ThemeArea {
  const { transport } = args;
  return {
    async get(input = {}) {
      const config = await transport.readJson(
        transport.api.v1.system.config.$get(
          {},
          ...signalRequestArgs(input.signal),
        ),
      );
      return config.appearance;
    },
    async catalog(input = {}) {
      return transport.readJson(
        transport.api.v1.settings.themes.$get(
          {},
          ...signalRequestArgs(input.signal),
        ),
      );
    },
    async resolve(input) {
      return transport.readJson(
        transport.api.v1.settings.themes[":id"].$get(
          { param: { id: input.themeId } },
          ...signalRequestArgs(input.signal),
        ),
      );
    },
    async set(input) {
      if (typeof input === "string") {
        const appearance = (
          await transport.readJson(transport.api.v1.system.config.$get())
        ).appearance;
        return transport.readJson(
          transport.api.v1.settings.appearance.$put({
            json: {
              themeId: input,
              faviconColor: appearance.faviconColor,
            },
          }),
        );
      }
      return transport.readJson(
        transport.api.v1.settings.appearance.$put({ json: input }),
      );
    },
    async saveCustom(input) {
      return transport.readJson(
        transport.api.v1.settings.themes[":id"].$put({
          param: { id: input.themeId },
          json: { css: input.css },
        }),
      );
    },
    async deleteCustom(input) {
      await transport.readJson(
        transport.api.v1.settings.themes[":id"].$delete({
          param: { id: input.themeId },
        }),
      );
    },
    async uploadBackground(input) {
      return transport.readJson(
        transport.api.v1.settings.themes[":id"].background.$put({
          param: { id: input.themeId },
          json: { dataUrl: input.dataUrl },
        }),
      );
    },
    async deleteBackground(input) {
      await transport.readJson(
        transport.api.v1.settings.themes[":id"].background.$delete({
          param: { id: input.themeId },
        }),
      );
    },
  };
}
