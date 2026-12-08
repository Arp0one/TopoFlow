import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useReactFlow, type Viewport } from "@xyflow/react";
import type { Project } from "../domain/model";
import { onSite } from "../domain/physicalLayout";
import { shownInView } from "../domain/physicalView";
import { filtersActive, noFilters, type TopologyFilters } from "../domain/topologyFilters";
import { Canvas } from "../features/topology/Canvas";
import { EditorToolbar } from "../features/topology/EditorToolbar";
import { Inspector } from "../features/topology/Inspector";
import { InventoryImportDialog } from "../features/topology/InventoryImportDialog";
import { Library } from "../features/topology/Library";
import { PhysicalCableDialog } from "../features/topology/PhysicalCableDialog";
import type { Selection } from "../features/topology/selection";
import { FIT_MAX_ZOOM, FIT_PADDING } from "../features/topology/framing";
import { t } from "../i18n";
import type { useTopologyEditing } from "./useTopologyEditing";
import type { useTopologyPanels } from "./useTopologyPanels";

/** Time for the new view to be drawn before it is framed. */
const FRAME_DELAY_MS = 60;

/** The topology screen: library, toolbar, diagram and properties panel. */
export function TopologyWorkspace({
  project,
  readOnly,
  selection,
  setSelection,
  commit,
  undo,
  redo,
  canUndo,
  canRedo,
  updateView,
  editing,
  panels,
  filters,
  setFilters,
  fitToken,
  setFitToken,
  onImport,
}: {
  project: Project;
  readOnly: boolean;
  selection: Selection;
  setSelection: (selection: Selection) => void;
  commit: (update: Project | ((p: Project) => Project)) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  updateView: (view: Partial<Project["view"]>) => void;
  editing: ReturnType<typeof useTopologyEditing>;
  panels: ReturnType<typeof useTopologyPanels>;
  filters: TopologyFilters;
  setFilters: Dispatch<SetStateAction<TopologyFilters>>;
  fitToken: number;
  setFitToken: Dispatch<SetStateAction<number>>;
  onImport: () => void;
}) {
  const flow = useReactFlow();
  const [importing, setImporting] = useState(false);
  const [pendingCable, setPendingCable] = useState<{ source: string; target: string }>();
  const { add, toggleVMs, remove, duplicate, reconnect, connect, align, newZone } = editing;
  const { layer, setLayer, inspector, setInspector, libraryOpen, setLibraryOpen, tool, setTool } = panels;
  const selectedCount = selection.nodes.length + (selection.edge ? 1 : 0);
  const showInspector = inspector && selectedCount > 0;
  const selectedDevice = selection.nodes.length === 1 ? project.devices.find((device) => device.id === selection.nodes[0]) : undefined;
  // The two views and each site do not cover the same area: frame what is shown, a site alone
  // centred, once the new view is drawn. Not on opening, which keeps the saved view.
  // On a change of view, what the other view alone shows is no longer selected: its cables, and
  // devices or zones this view leaves out. A device shown in both stays selected.
  const latestSelection = useRef(selection);
  latestSelection.current = selection;
  const selectedIn = useRef(layer);
  useEffect(() => {
    if (selectedIn.current === layer) return;
    selectedIn.current = layer;
    const current = latestSelection.current;
    if (!current.edge && current.nodes.every((id) => shownInView(project, id, layer))) return;
    setSelection({ nodes: current.nodes.filter((id) => shownInView(project, id, layer)) });
    // Only on a change of view: the project is read as it is then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer, setSelection]);

  const framed = useRef(`${layer}|${filters.onlySite}`);
  /** The zoom and position left in each view (and site shown), found again on coming back. */
  const leftViewports = useRef(new Map<string, Viewport>());
  // The project as it is when the framing runs, a moment after the change of view.
  const latestProject = useRef(project);
  latestProject.current = project;
  /** The framing waiting for the new view to be laid out: only a further change of view cancels it. */
  const pendingFrame = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(pendingFrame.current), []);
  useEffect(() => {
    const key = `${layer}|${filters.onlySite}`;
    if (framed.current === key) return;
    window.clearTimeout(pendingFrame.current);
    leftViewports.current.set(framed.current, flow.getViewport());
    framed.current = key;
    const left = leftViewports.current.get(key);
    if (left) {
      void flow.setViewport(left, { duration: 300 });
      return;
    }
    // A view or a site shown for the first time is framed.
    pendingFrame.current = window.setTimeout(() => {
      const p = latestProject.current;
      const site = filters.onlySite;
      // In the physical view, the frames of the site shown are framed too (the others are left out).
      const frames =
        layer === "physical"
          ? flow
              .getNodes()
              .filter((node) => node.type === "container")
              .map((node) => ({ id: node.id }))
          : [];
      const members = site ? [...p.devices.filter((device) => onSite(p, device, site)).map((device) => ({ id: device.id })), ...frames] : undefined;
      void flow.fitView({ nodes: members, padding: FIT_PADDING, maxZoom: FIT_MAX_ZOOM, duration: 300 });
    }, FRAME_DELAY_MS);
  }, [layer, filters.onlySite, flow]);

  return (
    <div className="editor-layout">
      <Library
        project={project}
        readOnly={readOnly}
        hidden={!libraryOpen}
        onCollapse={() => setLibraryOpen(false)}
        selectedDevice={selectedDevice}
        onAdd={add}
        onGroup={() => {
          // Zones only exist in the logical view.
          setLayer("logical");
          newZone();
        }}
        onSelectSite={(id) => {
          setSelection({ nodes: [id] });
          setInspector(true);
          void flow.fitView({ nodes: [{ id }], padding: 0.6, maxZoom: 1.2, duration: 250 });
        }}
      />
      <main className="workspace">
        <EditorToolbar
          readOnly={readOnly}
          libraryOpen={libraryOpen}
          toggleLibrary={() => setLibraryOpen((value) => !value)}
          project={project}
          selection={selection}
          selectedCount={selectedCount}
          commit={commit}
          undo={undo}
          redo={redo}
          canUndo={canUndo}
          canRedo={canRedo}
          duplicate={duplicate}
          remove={remove}
          align={align}
          tool={tool}
          setTool={setTool}
          layer={layer}
          setLayer={setLayer}
          onImportInventory={() => setImporting(true)}
          inspector={showInspector}
          setInspector={setInspector}
          setFitToken={setFitToken}
          filters={filters}
          setFilters={setFilters}
        />
        {filtersActive(filters) && (
          <div className="filters-chip" role="status">
            <span>{t("Filtres actifs")}</span>
            <button type="button" onClick={() => setFilters(noFilters)}>
              {t("Tout afficher")}
            </button>
          </div>
        )}
        <Canvas
          key={project.id}
          tool={tool}
          layer={layer}
          project={project}
          selection={selection}
          onSelect={(next) => {
            setSelection(next);
            if (next.nodes.length || next.edge) setInspector(true);
          }}
          commit={commit}
          onAdd={add}
          onAddZone={(at) => {
            // Zones only exist in the logical view.
            setLayer("logical");
            newZone(at);
          }}
          onConnect={(cable) => {
            // In the physical view a link is a real cable, whose ports must be chosen.
            if (layer === "physical") setPendingCable({ source: cable.source, target: cable.target });
            else connect(cable);
          }}
          onReconnect={reconnect}
          onToggleVMs={toggleVMs}
          fitToken={fitToken}
          onViewport={(viewport) => updateView({ viewport })}
          readOnly={readOnly}
          filters={filters}
          onImport={readOnly ? undefined : onImport}
        />
      </main>
      {importing && <InventoryImportDialog project={project} commit={(next) => commit(next)} onClose={() => setImporting(false)} />}
      {pendingCable && (
        <PhysicalCableDialog
          project={project}
          source={project.devices.find((device) => device.id === pendingCable.source)!}
          target={project.devices.find((device) => device.id === pendingCable.target)!}
          commit={(next) => commit(next)}
          onClose={() => setPendingCable(undefined)}
        />
      )}
      {showInspector && (
        <Inspector
          key={selection.nodes[0] || selection.edge || "overview"}
          project={project}
          selection={selection}
          commit={commit}
          onDelete={remove}
          onDuplicate={duplicate}
          onSelect={setSelection}
          onClose={() => setSelection({ nodes: [] })}
          onAlign={align}
          readOnly={readOnly}
          physical={layer === "physical"}
        />
      )}
    </div>
  );
}
