import type { Project } from "../domain/model";
import type { TopologyLayer } from "../domain/physicalView";
import { redactProject } from "../domain/redaction";
import type { Language } from "../i18n";
import { downloadProject, fileName } from "../shared/lib/download";
import { withBundledLogoReferences } from "../shared/logos/defaultLogos";
import { markBackedUp } from "../persistence/backup";
import { downloadWorkspaceModule } from "../features/workspace/workspaceData";
import type { RackPdfOptions } from "../features/workspace/rackPdfLayout";

export type ExportFormat = "json" | "module-json" | "svg" | "pdf" | "png" | "excel";
export type Workspace = "topology" | "racks" | "plans" | "addressing";
type ExportContext = {
  project: Project;
  workspace: Workspace;
  exportTarget: string;
  activePlanId: string;
  language: Language;
  /** Page setup of rack PDFs. */
  rackPdf?: RackPdfOptions;
  /** The views of the diagram to export: one, or both for a PDF of two pages. */
  layers?: TopologyLayer[];
  /** Puts a view of the diagram on screen before it is captured. */
  showLayer?: (layer: TopologyLayer) => Promise<void>;
  /** Customer version of a diagram export: no addresses, serial numbers, links or notes. */
  redact?: boolean;
};

/** Runs one entry of the export menu; heavy exporters are loaded on demand. */
export async function runExport(
  format: ExportFormat,
  { project, workspace, exportTarget, activePlanId, language, rackPdf, layers = ["logical"], showLayer, redact }: ExportContext,
) {
  const workspaceRacks = project.devices.filter((device) => device.type === "rack");
  const workspacePlans = project.plans;
  if (format === "json") {
    // Imported copies of bundled logos are exported as references: only the user's own logos are embedded.
    downloadProject(withBundledLogoReferences(project));
    markBackedUp(project.id);
    return;
  }
  if (format === "module-json") {
    const module = workspace === "topology" ? "topology" : workspace === "racks" ? "racks" : "plan";
    downloadWorkspaceModule(withBundledLogoReferences(project), module, exportTarget === "all" ? undefined : exportTarget);
    return;
  }
  if (format === "excel") {
    const { exportAddressingExcel } = await import("../features/addressing/addressingExport");
    exportAddressingExcel(project, language);
    return;
  }
  // The customer version of a diagram: its legend comes from the same redacted project.
  const shown = workspace === "topology" && redact ? redactProject(project) : project;
  const titleBlock = (target: Parameters<typeof import("../features/workspace/titleBlock").legendFor>[2]) =>
    (project.titleBlock.enabled || project.titleBlock.legend) && format !== "svg"
      ? async (canvas: HTMLCanvasElement, layer?: TopologyLayer) => {
          const { legendFor, withTitleBlock } = await import("../features/workspace/titleBlock");
          const visual = workspace === "racks" || workspace === "plans" ? workspace : "topology";
          return withTitleBlock(canvas, shown, legendFor(shown, visual, { ...target, layer }), language);
        }
      : undefined;
  if (workspace === "topology") {
    const { exportProject } = await import("../features/topology/export");
    await exportProject(shown, format, titleBlock({}), layers, redact, showLayer);
    return;
  }
  const { exportWorkspaceElements } = await import("../features/workspace/workspaceExport");
  let elements: HTMLElement[] = [];
  let label = workspace === "racks" ? "baies" : "plan";
  let target: { rackIds?: string[]; planId?: string } = {};
  if (workspace === "racks") {
    const rackIds = exportTarget === "all" ? workspaceRacks.map((rack) => rack.id) : [exportTarget];
    target = { rackIds };
    elements = rackIds.flatMap((id) => {
      const element = [...document.querySelectorAll<HTMLElement>("[data-export-id]")].find((item) => item.dataset.exportId === `rack:${id}`);
      return element ? [element] : [];
    });
    label = exportTarget === "all" ? "toutes-les-baies" : fileName(workspaceRacks.find((rack) => rack.id === exportTarget)?.name || "baie");
  } else if (workspace === "plans") {
    const planId = exportTarget === "all" ? activePlanId || workspacePlans[0]?.id : exportTarget;
    target = { planId };
    elements = [...document.querySelectorAll<HTMLElement>("[data-export-id]")].filter((item) => item.dataset.exportId === `plan:${planId}`);
    label = fileName(workspacePlans.find((plan) => plan.id === planId)?.name || "plan");
  }
  await exportWorkspaceElements(elements, format, project, label, titleBlock(target), workspace === "racks" ? rackPdf : undefined);
}
