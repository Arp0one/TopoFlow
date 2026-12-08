import { useEffect, useMemo, useRef } from "react";
import { Upload } from "lucide-react";
import {
  ReactFlow,
  Background,
  ConnectionMode,
  SelectionMode,
  useReactFlow,
  useKeyPress,
  BackgroundVariant,
  type Connection as FlowConnection,
} from "@xyflow/react";
import { catalog, isTopologyDevice } from "../../domain/catalog";
import { GRID_SIZE } from "../../domain/layout";
import type { DeviceType, Point, Project } from "../../domain/model";
import type { TopologyLayer } from "../../domain/physicalView";
import { noFilters, type TopologyFilters } from "../../domain/topologyFilters";
import { t } from "../../i18n";
import { DeviceNode, ContainerNode } from "./DeviceNode";
import { useDiagramElements, type Reconnection } from "./diagramElements";
import { RoutedEdge } from "./RoutedEdge";
import type { Selection } from "./selection";
import { useNodeDragging } from "./useNodeDragging";
import { FIT_MAX_ZOOM, FIT_PADDING } from "./framing";
import { ZONE_DRAG } from "./Library";
import { DiagramLegend } from "./DiagramLegend";
import { DiagramMinimap } from "./DiagramMinimap";
import { linkLegend } from "../../domain/legend";
import { deviceVlans, projectVlans } from "../../domain/vlans";

const nodeTypes = { device: DeviceNode, container: ContainerNode };
const edgeTypes = { routed: RoutedEdge };

interface CanvasProps {
  tool: "select" | "pan";
  /** Logical or physical view of the diagram. */
  layer: TopologyLayer;
  project: Project;
  selection: Selection;
  onSelect: (s: Selection) => void;
  commit: (update: (p: Project) => Project) => void;
  onAdd: (type: DeviceType, pos: Point) => void;
  /** A zone dropped from the library, at that point. */
  onAddZone: (pos: Point) => void;
  onConnect: (c: FlowConnection) => void;
  /** Drag an end of the selected cable to another connection point. */
  onReconnect: (id: string, c: Reconnection) => void;
  onToggleVMs: (hypervisorId: string) => void;
  fitToken: number;
  onViewport: (viewport: Project["view"]["viewport"]) => void;
  readOnly: boolean;
  filters?: TopologyFilters;
  /** Opens the project JSON import, offered on the empty diagram. */
  onImport?: () => void;
}

/** React Flow's texts for screen readers, in the current language. */
const flowLabels = () => ({
  "controls.ariaLabel": t("Commandes du canvas"),
  "controls.zoomIn.ariaLabel": t("Zoomer"),
  "controls.zoomOut.ariaLabel": t("Dézoomer"),
  "controls.fitView.ariaLabel": t("Cadrer le schéma"),
  "node.a11yDescription.default": t("Appuyez sur Entrée pour sélectionner cet équipement. Les flèches permettent de le déplacer."),
  "edge.a11yDescription.default": t("Appuyez sur Entrée pour sélectionner cette connexion."),
  "handle.ariaLabel": t("Point de connexion"),
});

function CanvasEmptyState({ onImport }: { onImport?: () => void }) {
  return (
    <div className="canvas-empty">
      <span className="empty-symbol">＋</span>
      <h2>{t("Votre réseau commence ici")}</h2>
      <p>
        {t("Glissez un équipement depuis la bibliothèque,")} <br />
        {t("puis reliez les points situés sur ses bords.")}{" "}
      </p>
      {onImport && (
        <div className="canvas-empty-actions">
          <span>{t("Vous avez déjà un projet ?")}</span>
          <button type="button" className="primary" onClick={onImport}>
            <Upload size={16} aria-hidden="true" /> {t("Importer un projet")}
          </button>
        </div>
      )}
    </div>
  );
}

export function Canvas({
  tool,
  layer,
  project,
  selection,
  onSelect,
  commit,
  onAdd,
  onAddZone,
  onConnect,
  onReconnect,
  onToggleVMs,
  fitToken,
  onViewport,
  readOnly,
  filters = noFilters,
  onImport,
}: CanvasProps) {
  const flow = useReactFlow();
  const spacePressed = useKeyPress("Space", { actInsideInputWithModifier: false });
  const panning = tool === "pan" || spacePressed;
  const wrapper = useRef<HTMLDivElement>(null);
  // Framed once per request (an import, "Fit to view"), not each time React Flow renews its
  // helpers: that happens on a change of view, and would undo the zoom that view was left at.
  const framedToken = useRef(0);
  useEffect(() => {
    if (!fitToken || fitToken === framedToken.current) return;
    framedToken.current = fitToken;
    requestAnimationFrame(() => void flow.fitView({ padding: FIT_PADDING, maxZoom: FIT_MAX_ZOOM, duration: 300 }));
  }, [fitToken, flow]);
  const dragging = useNodeDragging({ project, selection, onSelect, commit, readOnly });
  const { topologyProject, nodes, edges, unroutedCount } = useDiagramElements({
    project,
    positions: dragging.positions,
    layer,
    selection,
    panning,
    filters,
    readOnly,
    commit,
    onToggleVMs,
    onReconnect,
  });
  // The legend lists only what is drawn: the links and the VLANs of the devices of the view and filters shown.
  const legend = useMemo(() => {
    if (!project.view.showLegend) return { types: [], vlans: [] };
    const drawn = new Set(edges.map((edge) => edge.id));
    const shown = new Set(nodes.map((node) => node.id));
    // VLANs are logical: the physical view lists none.
    const numbers = new Set(layer === "physical" ? [] : topologyProject.devices.filter((device) => shown.has(device.id)).flatMap(deviceVlans));
    return {
      types: linkLegend(
        topologyProject,
        topologyProject.connections.filter((connection) => drawn.has(connection.id)),
        layer === "physical",
      ),
      vlans: projectVlans(project).filter((vlan) => numbers.has(String(vlan.number))),
    };
  }, [project, edges, nodes, topologyProject, layer]);
  return (
    <div
      className={`canvas ${panning ? "canvas-panning" : ""}`}
      ref={wrapper}
      onDragOver={(e) => {
        if (readOnly) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(e) => {
        if (readOnly) return;
        e.preventDefault();
        const type = e.dataTransfer.getData("application/topoflow");
        const at = flow.screenToFlowPosition({ x: e.clientX, y: e.clientY });
        if (type === ZONE_DRAG) onAddZone(at);
        else if (type in catalog && isTopologyDevice(type as DeviceType)) onAdd(type as DeviceType, at);
      }}
    >
      <ReactFlow
        ariaLabelConfig={flowLabels()}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={dragging.onNodesChange}
        onConnect={readOnly ? undefined : onConnect}
        // Cable ends are moved with the edge's own anchors, drawn at the actual attach points.
        edgesReconnectable={false}
        connectionMode={ConnectionMode.Loose}
        onEdgeClick={(_, edge) => onSelect({ nodes: [], edge: edge.id })}
        onPaneClick={() => {
          onSelect({ nodes: [] });
          dragging.clearBlocked();
        }}
        onNodeDragStart={() => dragging.onNodeDragStart(topologyProject.view.positions)}
        onNodeDragStop={(_, node) => dragging.onNodeDragStop(node)}
        defaultViewport={project.view.viewport}
        onMoveEnd={(_, viewport) => {
          if (JSON.stringify(viewport) !== JSON.stringify(project.view.viewport)) onViewport(viewport);
        }}
        minZoom={0.15}
        maxZoom={2}
        snapToGrid={project.view.snap}
        snapGrid={[GRID_SIZE, GRID_SIZE]}
        selectionOnDrag={!panning}
        nodesDraggable={!readOnly && !panning}
        nodesConnectable={!readOnly && !panning}
        elementsSelectable={!panning}
        panActivationKeyCode="Space"
        selectionMode={SelectionMode.Partial}
        panOnDrag={panning ? true : [1, 2]}
        panOnScroll
        zoomOnScroll
        multiSelectionKeyCode={["Meta", "Control", "Shift"]}
        deleteKeyCode={null}
        elevateEdgesOnSelect={false}
        elevateNodesOnSelect={false}
        proOptions={{ hideAttribution: false }}
      >
        {project.view.grid && <Background variant={BackgroundVariant.Lines} gap={GRID_SIZE} size={0.7} color="var(--canvas-grid)" />}
        <DiagramLegend types={legend.types} vlans={legend.vlans} />
        <DiagramMinimap />
      </ReactFlow>
      {!project.devices.some((device) => !device.hostId && device.type !== "rack") && <CanvasEmptyState onImport={onImport} />}
      {(dragging.blocked || unroutedCount > 0) && (
        <div className="canvas-feedback" role="status">
          {unroutedCount > 0
            ? `${unroutedCount} ${t("câble(s) sans trajet sûr : écartez les équipements ou changez le côté de connexion.")}`
            : t("Déplacement bloqué : conservez un espace entre les équipements.")}
        </div>
      )}
    </div>
  );
}
