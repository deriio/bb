import { useSyncExternalStore } from "react";

const FOCUS_MODE_STORAGE_KEY = "bb.sidebar.focusMode";
const FOCUS_MODE_CHANGE_EVENT = "bb:sidebar-focus-mode-change";

function getServerSnapshot(): boolean {
  return true;
}

export function getSidebarFocusMode(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  try {
    return window.localStorage.getItem(FOCUS_MODE_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

export function setSidebarFocusMode(enabled: boolean): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(
      FOCUS_MODE_STORAGE_KEY,
      enabled ? "true" : "false",
    );
  } catch {}
  window.dispatchEvent(new Event(FOCUS_MODE_CHANGE_EVENT));
}

export function toggleSidebarFocusMode(): void {
  setSidebarFocusMode(!getSidebarFocusMode());
}

function subscribeSidebarFocusMode(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handleCustomChange = () => {
    onStoreChange();
  };
  const handleStorageChange = (event: StorageEvent) => {
    if (event.key === null || event.key === FOCUS_MODE_STORAGE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener(FOCUS_MODE_CHANGE_EVENT, handleCustomChange);
  window.addEventListener("storage", handleStorageChange);
  return () => {
    window.removeEventListener(FOCUS_MODE_CHANGE_EVENT, handleCustomChange);
    window.removeEventListener("storage", handleStorageChange);
  };
}

export function useSidebarFocusMode(): boolean {
  return useSyncExternalStore(
    subscribeSidebarFocusMode,
    getSidebarFocusMode,
    getServerSnapshot,
  );
}
