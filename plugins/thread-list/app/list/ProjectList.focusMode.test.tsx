// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PluginThreadListProps } from "@get-bb/plugin-sdk/app";
import { loadPluginApp, renderSlot } from "@get-bb/plugin-sdk/testing/app";
import { makePluginProject, makeSidebarThread } from "../model/fixtures.js";
import {
  resetPreferencesSyncForTest,
  setPreferencesMirrorStorageForTest,
} from "../preferences/preferences-sync.js";
import { setSidebarFocusMode } from "../preferences/focusMode.js";
import { defaultPreferences } from "../../shared/preferences.js";

const app = await loadPluginApp(() => import("../../app"));
const registration = app.threadLists[0];
if (!registration) throw new Error("thread-list slot not registered");

const NOW = Date.now();
const scrollElement = document.createElement("div");

function listProps(activeThreadId: string | null = null): PluginThreadListProps {
  return {
    activeThreadId,
    activeProjectId: null,
    isCompactViewport: false,
    experimental_scrollElement: scrollElement,
    onNavigate: vi.fn(),
  };
}

function sectionHeaders(): string[] {
  return Array.from(
    document.querySelectorAll('[data-sidebar-sticky-tier="label"] [title]'),
    (element) => element.getAttribute("title") ?? "",
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  resetPreferencesSyncForTest();
  setPreferencesMirrorStorageForTest(undefined);
});

describe("ProjectList focus mode (3x3)", () => {
  it("caps projects to 3 and threads per project to 3, with inline expansion", async () => {
    setPreferencesMirrorStorageForTest(null);
    const projects = [
      makePluginProject({ id: "p1", name: "Alpha" }),
      makePluginProject({ id: "p2", name: "Beta" }),
      makePluginProject({ id: "p3", name: "Gamma" }),
      makePluginProject({ id: "p4", name: "Delta" }),
    ];
    const threads = [
      makeSidebarThread({
        id: "t_p1_1",
        projectId: "p1",
        title: "Alpha 1",
        updatedAt: NOW - 1_000,
        latestAttentionAt: NOW - 1_000,
        createdAt: NOW - 1_000,
      }),
      makeSidebarThread({
        id: "t_p1_2",
        projectId: "p1",
        title: "Alpha 2",
        updatedAt: NOW - 2_000,
        latestAttentionAt: NOW - 2_000,
        createdAt: NOW - 2_000,
      }),
      makeSidebarThread({
        id: "t_p1_3",
        projectId: "p1",
        title: "Alpha 3",
        updatedAt: NOW - 3_000,
        latestAttentionAt: NOW - 3_000,
        createdAt: NOW - 3_000,
      }),
      makeSidebarThread({
        id: "t_p1_4",
        projectId: "p1",
        title: "Alpha 4",
        updatedAt: NOW - 4_000,
        latestAttentionAt: NOW - 4_000,
        createdAt: NOW - 4_000,
      }),
      makeSidebarThread({
        id: "t_p2_1",
        projectId: "p2",
        title: "Beta 1",
        updatedAt: NOW - 5_000,
        latestAttentionAt: NOW - 5_000,
        createdAt: NOW - 5_000,
      }),
      makeSidebarThread({
        id: "t_p3_1",
        projectId: "p3",
        title: "Gamma 1",
        updatedAt: NOW - 6_000,
        latestAttentionAt: NOW - 6_000,
        createdAt: NOW - 6_000,
      }),
      makeSidebarThread({
        id: "t_p4_1",
        projectId: "p4",
        title: "Delta 1",
        updatedAt: NOW - 7_000,
        latestAttentionAt: NOW - 7_000,
        createdAt: NOW - 7_000,
      }),
    ];

    renderSlot(registration, listProps(), {
      sidebarThreads: { projects, sections: [], threads },
      rpc: {
        listPreferences: () => ({
          preferences: { ...defaultPreferences(), organizationMode: "project" },
        }),
      },
    });

    await screen.findByTitle("Alpha");
    expect(sectionHeaders()).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(screen.queryByTitle("Delta")).toBeNull();

    const alphaGroup = screen
      .getByTitle("Alpha")
      .closest("[data-sidebar-sticky-group]") as HTMLElement;
    expect(within(alphaGroup).getByText("Alpha 1")).not.toBeNull();
    expect(within(alphaGroup).getByText("Alpha 2")).not.toBeNull();
    expect(within(alphaGroup).getByText("Alpha 3")).not.toBeNull();
    expect(within(alphaGroup).queryByText("Alpha 4")).toBeNull();

    fireEvent.click(within(alphaGroup).getByText("Ещё 1"));
    expect(within(alphaGroup).getByText("Alpha 4")).not.toBeNull();

    const overflowToggle = screen.getByTestId("focus-overflow-projects-toggle");
    expect(overflowToggle.textContent).toContain("Ещё проекты · 1");
    fireEvent.click(overflowToggle);

    expect(await screen.findByTitle("Delta")).not.toBeNull();
  });

  it("shows all projects and threads when focus mode is disabled", async () => {
    setPreferencesMirrorStorageForTest(null);
    setSidebarFocusMode(false);
    const projects = [
      makePluginProject({ id: "p1", name: "Alpha" }),
      makePluginProject({ id: "p2", name: "Beta" }),
      makePluginProject({ id: "p3", name: "Gamma" }),
      makePluginProject({ id: "p4", name: "Delta" }),
    ];
    const threads = [
      makeSidebarThread({ id: "t1", projectId: "p1", title: "Alpha 1" }),
      makeSidebarThread({ id: "t2", projectId: "p2", title: "Beta 1" }),
      makeSidebarThread({ id: "t3", projectId: "p3", title: "Gamma 1" }),
      makeSidebarThread({ id: "t4", projectId: "p4", title: "Delta 1" }),
    ];

    renderSlot(registration, listProps(), {
      sidebarThreads: { projects, sections: [], threads },
      rpc: {
        listPreferences: () => ({
          preferences: { ...defaultPreferences(), organizationMode: "project" },
        }),
      },
    });

    await screen.findByTitle("Delta");
    expect(sectionHeaders()).toEqual(["Alpha", "Beta", "Gamma", "Delta"]);
    expect(screen.queryByTestId("focus-overflow-projects-toggle")).toBeNull();
  });
});
