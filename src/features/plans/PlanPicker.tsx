import { Building2, Layers3, Plus } from "lucide-react";
import type { FloorPlan, Project } from "../../domain/model";
import { t } from "../../i18n";
import { PlanTextField } from "./PlanTextField";

/**
 * The plan menu of the Plans workspace: the project's floors (buildings and levels), a button
 * to add one, and the active floor's building, level and site.
 */
export function PlanPicker({
  project,
  active,
  readOnly,
  onCreate,
  onOpen,
  onChange,
}: {
  project: Project;
  active?: FloorPlan;
  readOnly: boolean;
  onCreate: () => void;
  onOpen: (planId: string) => void;
  /** Changes the active floor's building, name or site. */
  onChange: (patch: Partial<Pick<FloorPlan, "building" | "name" | "siteId">>) => void;
}) {
  return (
    <details className="plan-picker">
      <summary>
        <Layers3 size={18} />
        <span>{active?.name || t("Plans du projet")}</span>
        <span className="picker-chevron">⌄</span>
      </summary>
      <div className="plan-picker-content">
        <div className="space-sidebar-heading">
          <span className="space-icon">
            <Building2 size={18} />
          </span>
          <div>
            <h2>{t("Plans du projet")}</h2>
            <p>{t("Bâtiments et niveaux")}</p>
          </div>
          <button className="icon-button" disabled={readOnly} onClick={onCreate} title={t("Ajouter un niveau")} aria-label={t("Ajouter un niveau")}>
            <Plus size={17} />
          </button>
        </div>
        <button className="primary plan-create-button" disabled={readOnly} onClick={onCreate}>
          <Plus size={16} />
          {t("Nouveau plan")}
        </button>
        <div className="plan-list">
          {project.plans.map((plan) => (
            <button
              key={plan.id}
              className={`plan-list-item ${active?.id === plan.id ? "active" : ""}`}
              aria-pressed={active?.id === plan.id}
              onClick={() => onOpen(plan.id)}
            >
              <span className="plan-list-icon">
                <Layers3 size={17} />
              </span>
              <span>
                <strong>{plan.name}</strong>
                <small>{plan.building}</small>
              </span>
            </button>
          ))}
          {!project.plans.length && <p className="space-empty">{t("Ajoutez un plan pour commencer à positionner les équipements.")}</p>}
        </div>
        {active && (
          <div className="plan-heading-fields">
            <PlanTextField label={t("Bâtiment")} value={active.building} onCommit={(building) => onChange({ building })} readOnly={readOnly} />
            <PlanTextField label={t("Niveau")} value={active.name} onCommit={(name) => onChange({ name })} readOnly={readOnly} />
            <label>
              <span>{t("Site")}</span>
              <select
                aria-label={t("Site")}
                disabled={readOnly}
                value={active.siteId ?? ""}
                onChange={(event) => onChange({ siteId: event.target.value || undefined })}
              >
                <option value="">{t("Non attribué")}</option>
                {project.devices
                  .filter((device) => device.type === "site")
                  .map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        )}
      </div>
    </details>
  );
}
