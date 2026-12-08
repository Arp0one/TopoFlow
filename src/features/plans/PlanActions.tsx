import { FileJson, ImagePlus, Trash2, X } from "lucide-react";
import type { FloorPlan } from "../../domain/model";
import { t } from "../../i18n";

/** The buttons beside the plan name: import a plan, import / replace / remove the background, delete the plan. */
export function PlanActions({
  backgroundType,
  readOnly,
  onImportPlan,
  onImportBackground,
  onRemoveBackground,
  onDelete,
}: {
  backgroundType: FloorPlan["backgroundType"];
  readOnly: boolean;
  onImportPlan: () => void;
  onImportBackground: () => void;
  onRemoveBackground: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="plan-actions">
      <button className="secondary" disabled={readOnly} onClick={onImportPlan}>
        <FileJson size={16} />
        {t("Importer un plan JSON")}
      </button>
      <button className="secondary" disabled={readOnly} onClick={onImportBackground}>
        <ImagePlus size={16} />
        {t(backgroundType === "none" ? "Importer un fond" : "Remplacer le fond")}
      </button>
      {backgroundType !== "none" && (
        <button
          className="icon-button"
          disabled={readOnly}
          aria-label={t("Retirer le fond")}
          title={t("Retirer le fond")}
          onClick={onRemoveBackground}
        >
          <X size={17} />
        </button>
      )}
      <button
        className="icon-button danger"
        disabled={readOnly}
        aria-label={t("Supprimer ce plan")}
        title={t("Supprimer ce plan")}
        onClick={onDelete}
      >
        <Trash2 size={17} />
      </button>
    </div>
  );
}
