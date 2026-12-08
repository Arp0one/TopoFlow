import { useState } from "react";
import type { Project } from "../domain/model";
import type { TopologyLayer } from "../domain/physicalView";
import type { Selection } from "../features/topology/selection";
import { defaultRackPdfOptions } from "../features/workspace/rackPdfLayout";
import type { Language } from "../i18n";
import { runExport, type ExportFormat, type Workspace } from "./exportActions";

/** What a diagram export shows: one view, or both (a PDF of two pages). */
export type ExportViews = TopologyLayer | "both";
/** Time for a view put on screen to lay itself out before its capture. */
const LAYER_SETTLE_MS = 300;

/** What the export window works on, and running an export. */
export function useProjectExport({
  project,
  workspace,
  activePlanId,
  activeRackId,
  language,
  layer,
  setLayer,
  selection,
  setSelection,
  setNotice,
  setError,
}: {
  project: Project;
  workspace: Workspace;
  activePlanId: string;
  activeRackId: string;
  language: Language;
  layer: TopologyLayer;
  setLayer: (layer: TopologyLayer) => void;
  selection: Selection;
  setSelection: (selection: Selection) => void;
  setNotice: (message: string) => void;
  setError: (message: string) => void;
}) {
  const [exportTarget, setExportTarget] = useState("all");
  const [rackPdf, setRackPdf] = useState(defaultRackPdfOptions);
  const [busy, setBusy] = useState(false);
  /** Customer version: technical details left out of the diagram exports. */
  const [redact, setRedact] = useState(false);
  /** The views of the diagram to export: the one shown when the window opens, the other, or both (PDF). */
  const [views, setViews] = useState<ExportViews>("logical");

  const exportAs = async (format: ExportFormat) => {
    setBusy(true);
    // The diagram is captured as displayed: drop selection outlines for the capture only.
    const previousSelection = selection;
    const capturing = workspace === "topology" && (format === "png" || format === "pdf");
    let shownLayer = layer;
    try {
      if (capturing && (selection.nodes.length || selection.edge)) {
        setSelection({ nodes: [] });
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
      // A view not shown is put on screen for its capture, then the one shown comes back.
      const layers: TopologyLayer[] = views === "both" ? ["logical", "physical"] : [views];
      const showLayer = async (next: TopologyLayer) => {
        if (next === shownLayer) return;
        shownLayer = next;
        setLayer(next);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await new Promise((resolve) => setTimeout(resolve, LAYER_SETTLE_MS));
      };
      await runExport(format, { project, workspace, exportTarget, activePlanId, language, rackPdf, layers, showLayer, redact });
      setNotice(format === "json" ? "Projet exporté : conservez ce fichier en lieu sûr." : "Export prêt : téléchargement lancé.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export impossible.");
    } finally {
      if (shownLayer !== layer) setLayer(layer);
      if (capturing) setSelection(previousSelection);
      setBusy(false);
    }
  };

  /** Points the export window at what is shown: the open plan or rack, or everything. */
  const targetShown = () => {
    if (workspace === "plans") return activePlanId || project.plans[0]?.id || "";
    if (workspace !== "racks") return "all";
    const racks = project.devices.filter((device) => device.type === "rack");
    return (racks.some((rack) => rack.id === activeRackId) ? activeRackId : racks[0]?.id) || "all";
  };

  return {
    exportTarget,
    setExportTarget,
    rackPdf,
    setRackPdf,
    redact,
    setRedact,
    views,
    setViews,
    busy,
    exportAs,
    aimAtWhatIsShown: () => {
      setExportTarget(targetShown());
      setViews(layer);
    },
  };
}
