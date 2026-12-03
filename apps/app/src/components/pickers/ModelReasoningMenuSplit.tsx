import { useTranslation } from "@bb/i18n/react";
import { defineSplit } from "@/lib/define-split";
import { PickerLoadingRows } from "./PickerLoadingRows";

function ModelReasoningMenuLoading() {
  const { t } = useTranslation();
  return (
    <div className="px-1 pt-2">
      <PickerLoadingRows
        label={t("pickers.model.loadingPicker", "Loading model picker")}
        rowDataAttribute="data-model-menu-loading-row"
      />
    </div>
  );
}

export const ModelReasoningMenu = defineSplit({
  id: "model-reasoning-menu",
  load: () =>
    import("./ModelReasoningMenu").then((module) => module.ModelReasoningMenu),
  loading: ModelReasoningMenuLoading,
  tier: "preload",
});
