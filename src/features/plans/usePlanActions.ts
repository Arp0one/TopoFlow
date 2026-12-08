import { catalog } from "../../domain/catalog";
import { defaultDeviceName, planBackgroundsSize, type FloorPlan, type Project } from "../../domain/model";
import { newFloorPlan } from "../../domain/planEditing";
import { addToPlan } from "../../domain/planPlacement";
import { t } from "../../i18n";
import { importPlanModule } from "../workspace/workspaceData";
import { PlanBackgroundError, planBackgroundErrorMessage, readPlanBackground } from "./backgroundImport";
import type { usePlanDrawing } from "./usePlanDrawing";

/** Creating, importing and deleting plans, and new devices placed on them. */
export function usePlanActions({
  project,
  active,
  commit,
  readOnly,
  drawing,
  updatePlan,
  onActivePlanChange,
  setMessage,
}: {
  project: Project;
  active: FloorPlan | undefined;
  commit: (fn: (p: Project) => Project) => void;
  readOnly: boolean;
  drawing: ReturnType<typeof usePlanDrawing>;
  updatePlan: (id: string, update: (plan: FloorPlan) => FloorPlan) => unknown;
  onActivePlanChange: (id: string) => void;
  setMessage: (message: string) => void;
}) {
  const { switchTool } = drawing;

  /** A new access point or camera in the shared inventory (also on the diagram), placed at the plan centre. */
  const createOnPlan = (type: "wifi" | "camera") => {
    if (readOnly || !active) return;
    if (project.devices.length >= 1000) {
      setMessage(t("Limite de 1 000 équipements atteinte."));
      return;
    }
    const name = defaultDeviceName(project, type, undefined, t(catalog[type].label));
    commit((p) => addToPlan(p, active.id, type, name).project);
    setMessage("");
  };

  const createPlan = () => {
    if (readOnly) return;
    if (project.plans.length >= 100) {
      setMessage(t("Limite de 100 étages atteinte."));
      return;
    }
    const floor = newFloorPlan(project.plans);
    commit((p) => ({ ...p, plans: [...p.plans, floor] }));
    onActivePlanChange(floor.id);
    switchTool("select");
    setMessage("");
  };

  const importPlanJson = async (file?: File) => {
    if (!file || readOnly) return;
    try {
      if (file.size > 25 * 1024 * 1024) throw Error("Le fichier dépasse la limite de 25 Mo.");
      const restored = importPlanModule(project, JSON.parse(await file.text()));
      commit(() => restored.project);
      onActivePlanChange(restored.planId);
      drawing.setTool("select");
      setMessage(t("Plan importé avec succès."));
    } catch (error) {
      setMessage(error instanceof Error && error.name !== "ZodError" ? error.message : t("Fichier de plan invalide ou incompatible."));
    }
  };

  const importBackground = async (file?: File) => {
    if (readOnly || !file || !active) return;
    try {
      const background = await readPlanBackground(file, planBackgroundsSize(project.plans.filter((plan) => plan.id !== active.id)));
      updatePlan(active.id, (plan) => ({ ...plan, ...background }));
      setMessage("");
    } catch (error) {
      if (!(error instanceof PlanBackgroundError)) console.warn("Plan background import failed", error);
      setMessage(planBackgroundErrorMessage(error));
    }
  };

  /** Deletes a plan and opens the next one, with nothing in progress. */
  const deletePlan = (planId: string) => {
    commit((p) => ({ ...p, plans: p.plans.filter((plan) => plan.id !== planId) }));
    onActivePlanChange(project.plans.find((plan) => plan.id !== planId)?.id ?? "");
    drawing.selectOnly(undefined);
    drawing.dropDrawing();
  };

  return { createOnPlan, createPlan, importPlanJson, importBackground, deletePlan };
}
