import {
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { cn } from "@bb/shared-ui/lib/utils";
import { Button } from "@bb/shared-ui/button";
import { Icon } from "@bb/shared-ui/icon";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@bb/shared-ui/tooltip";
import {
  useCloseMobileSidebar,
  useIsSidebarFramed,
} from "@/components/ui/sidebar.js";
import {
  CHROME_ROW_CLASS,
  getBbDesktopInfo,
  MACOS_CHROME_CONTROL_AXIS_CLASS,
  MACOS_CHROME_CONTROL_NO_DRAG_CLASS,
  MACOS_WINDOW_DRAG_CLASS,
  shouldReserveMacosTrafficLights,
  shouldUseMacosDesktopChrome,
} from "@/lib/bb-desktop";
import { useDesktopWindowState } from "@/hooks/useDesktopWindowState";
import { SidebarHistoryNavigationControls } from "./SidebarHistoryNavigationControls";
import {
  toggleSidebarFocusMode,
  useSidebarFocusMode,
} from "./sidebarFocusMode";
import { useSidebarNavigationPlacement } from "./sidebarNavigationProvider";

const FRAMED_CARD_TOP_BORDER_OFFSET_CLASS = "-mt-px";

export function useSidebarHeaderControlAxisClass(): string | undefined {
  const isFramed = useIsSidebarFramed();
  const [desktopInfo] = useState(getBbDesktopInfo);
  return shouldUseMacosDesktopChrome(desktopInfo) && !isFramed
    ? MACOS_CHROME_CONTROL_AXIS_CLASS
    : undefined;
}

const BROWSER_HEADER_SLOT_START_CLASS =
  "pl-[calc(env(safe-area-inset-left)_+_12px_+_var(--bb-sidebar-control-size)_-_4px)]";
const MACOS_TRAFFIC_LIGHT_HEADER_SLOT_START_CLASS =
  "pl-[calc(84px_+_var(--bb-sidebar-control-size)_-_4px)]";

export const MACOS_DRAWER_HEADER_RESERVE_CLASS =
  "pl-[calc(var(--bb-macos-traffic-light-reserve,84px)_+_32px_-_var(--bb-sidebar-control-size)_-_2_*_var(--bb-sidebar-rail-padding))]";

export function SidebarTopReserveRow({
  testId,
  headerSlot,
  leadingTrigger,
}: {
  testId: string;
  headerSlot?: ReactNode;
  leadingTrigger?: ReactNode;
}) {
  const closeOnMobile = useCloseMobileSidebar();
  const isFramed = useIsSidebarFramed();
  const [desktopInfo] = useState(getBbDesktopInfo);
  const desktopWindowState = useDesktopWindowState();
  const usesDesktopChrome = shouldUseMacosDesktopChrome(desktopInfo);
  const reserveMacosTrafficLights = shouldReserveMacosTrafficLights({
    desktopInfo,
    windowState: desktopWindowState,
  });
  const hasRail = useSidebarNavigationPlacement() === "rail";
  const isFocusMode = useSidebarFocusMode();
  const focusToggleLabel = isFocusMode
    ? "Развернуть весь сайдбар"
    : "Компактный режим (3×3)";

  if (isFramed && headerSlot === undefined) {
    return <div data-testid={testId} className="h-2 shrink-0" />;
  }

  return (
    <div
      data-testid={testId}
      className={cn(
        CHROME_ROW_CLASS,
        "shrink-0 justify-end gap-0.5 px-2",
        !isFramed && "border-b border-border-hairline/40",
        isFramed && FRAMED_CARD_TOP_BORDER_OFFSET_CLASS,
        usesDesktopChrome && !isFramed && MACOS_WINDOW_DRAG_CLASS,
        hasRail &&
          reserveMacosTrafficLights &&
          !isFramed &&
          MACOS_DRAWER_HEADER_RESERVE_CLASS,
      )}
    >
      {leadingTrigger ? (
        <div
          className={cn(
            "flex shrink-0 items-center",
            usesDesktopChrome && MACOS_CHROME_CONTROL_NO_DRAG_CLASS,
          )}
        >
          {leadingTrigger}
        </div>
      ) : null}
      {isFramed || hasRail || headerSlot === undefined ? (
        leadingTrigger && headerSlot === undefined ? (
          <div className="min-w-0 flex-1" />
        ) : (
          headerSlot
        )
      ) : (
        <div
          className={cn(
            "flex h-full min-w-0 flex-1",
            !leadingTrigger &&
              (reserveMacosTrafficLights
                ? MACOS_TRAFFIC_LIGHT_HEADER_SLOT_START_CLASS
                : BROWSER_HEADER_SLOT_START_CLASS),
          )}
        >
          {headerSlot}
        </div>
      )}
      {isFramed ? null : (
        <div
          className={cn(
            "flex shrink-0 items-center gap-0.5",
            usesDesktopChrome && MACOS_CHROME_CONTROL_NO_DRAG_CLASS,
          )}
        >
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  data-testid="sidebar-focus-mode-toggle"
                  aria-pressed={isFocusMode}
                  aria-label={focusToggleLabel}
                  onClick={toggleSidebarFocusMode}
                  className={cn(
                    "size-6 rounded-md p-0 text-muted-foreground ring-sidebar-ring transition-transform duration-150 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-2 active:scale-95 max-md:pointer-coarse:size-9 [&_[data-icon-root]]:size-3.5 max-md:pointer-coarse:[&_[data-icon-root]]:size-5",
                    isFocusMode && "text-primary",
                  )}
                >
                  <Icon
                    name={isFocusMode ? "Maximize2" : "Minimize2"}
                    className="size-3.5"
                    aria-hidden
                  />
                </Button>
              </TooltipTrigger>
              <TooltipContent className="px-1.5 py-1">
                {focusToggleLabel}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          {!isFocusMode ? (
            <SidebarHistoryNavigationControls onNavigate={closeOnMobile} />
          ) : null}
        </div>
      )}
    </div>
  );
}

export function SidebarResizeHandle({
  isResizing,
  onMouseDown,
  testId,
}: {
  isResizing: boolean;
  onMouseDown: (event: ReactMouseEvent<HTMLDivElement>) => void;
  testId: string;
}) {
  return (
    <div
      data-testid={testId}
      className={cn(
        "absolute -right-1.5 top-0 z-30 hidden h-full w-3 cursor-col-resize md:block",
        "before:absolute before:inset-y-3 before:left-1/2 before:w-px before:-translate-x-1/2 before:rounded-full before:bg-transparent before:transition-[background-color,box-shadow] before:duration-150 hover:before:bg-primary/55",
        "after:absolute after:top-1/2 after:left-1/2 after:h-8 after:w-[3px] after:-translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:bg-transparent after:transition-[background-color,box-shadow,transform] after:duration-150 hover:after:bg-primary/80 hover:after:shadow-[0_0_8px_color-mix(in_oklab,var(--primary)_45%,transparent)]",
        isResizing &&
          "before:bg-primary/65 after:bg-primary after:scale-y-110 after:shadow-[0_0_10px_color-mix(in_oklab,var(--primary)_55%,transparent)]",
      )}
      onMouseDown={onMouseDown}
    />
  );
}
