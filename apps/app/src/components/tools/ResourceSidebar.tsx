import type { MouseEvent as ReactMouseEvent } from "react";
import { useTranslation } from "@bb/i18n/react";
import { useLocation } from "react-router-dom";
import {
  SectionSidebar,
  SectionSidebarRow,
} from "@/components/sidebar/SectionSidebar";
import {
  getPluginPages,
  getSkillPages,
  resolveToolsActivePage,
  type ToolsSectionId,
} from "./tools-navigation";

export function ResourceSidebar({
  workspace,
  backTo,
  isResizing,
  onResizeMouseDown,
}: {
  workspace: ToolsSectionId;
  backTo: string | null;
  isResizing: boolean;
  onResizeMouseDown: (event: ReactMouseEvent<HTMLDivElement>) => void;
}) {
  const { t } = useTranslation();
  const location = useLocation();
  const activePage = resolveToolsActivePage(location.pathname, location.search);
  const pages = workspace === "plugins" ? getPluginPages() : getSkillPages();

  return (
    <SectionSidebar
      backTo={backTo}
      title={
        workspace === "plugins"
          ? t("tools.nav.plugins", "Plugins")
          : t("tools.nav.skills", "Skills")
      }
      isResizing={isResizing}
      onResizeMouseDown={onResizeMouseDown}
      testIdPrefix={workspace}
    >
      <div className="mt-1 space-y-0.5">
        {pages.map((page) => (
          <SectionSidebarRow
            key={page.id}
            active={activePage === page.id}
            label={page.label}
            to={page.to}
          />
        ))}
      </div>
    </SectionSidebar>
  );
}
