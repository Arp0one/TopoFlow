import { useMemo, useRef, useState } from "react";
import type { Node, NodeChange, NodePositionChange } from "@xyflow/react";
import { proposeMove, samePoint } from "../../domain/layout";
import type { Point, Project } from "../../domain/model";
import { finishDrag } from "../../domain/topologyEditing";
import type { Selection } from "./selection";

/**
 * Moves and selects nodes. During a drag, positions stay here and only the end of the drag
 * commits to the project, so a long drag makes one undo step. Moves that would overlap are refused.
 */
export function useNodeDragging({
  project,
  selection,
  onSelect,
  commit,
  readOnly,
}: {
  project: Project;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  commit: (update: (p: Project) => Project) => void;
  readOnly: boolean;
}) {
  const [dragPositions, setDragPositions] = useState<Record<string, Point>>({});
  const [blocked, setBlocked] = useState(false);
  const dragStart = useRef<Project>(project);
  const lastAccepted = useRef(project.view.positions);
  const dragging = useRef(false);
  const positions = useMemo(() => ({ ...project.view.positions, ...dragPositions }), [project.view.positions, dragPositions]);

  const updateSelection = (changes: NodeChange[]) => {
    const selected = changes.filter((change) => change.type === "select");
    if (!selected.length) return;
    const ids = new Set(selection.nodes);
    for (const change of selected) {
      if (change.selected) ids.add(change.id);
      else ids.delete(change.id);
    }
    onSelect({ nodes: [...ids] });
  };

  const applyMoves = (updates: NodePositionChange[]) => {
    const moved = Object.fromEntries(updates.map((change) => [change.id, change.position!]));
    const base = dragging.current ? dragStart.current : project;
    // A VM may cross a host boundary during a drag; placement is resolved on drop.
    const movementProject = dragging.current
      ? { ...base, devices: base.devices.map((d) => (d.type === "vm" && moved[d.id] && !d.hostId ? { ...d, hostId: "dragging" } : d)) }
      : base;
    const accepted = proposeMove(movementProject, moved);
    setBlocked(!accepted);
    if (dragging.current) {
      if (accepted) lastAccepted.current = accepted;
      // Always send a fresh controlled positions object, including on rejection.
      setDragPositions({ ...lastAccepted.current });
      return;
    }
    if (accepted && Object.keys(moved).some((id) => !samePoint(accepted[id], project.view.positions[id])))
      commit((p) => ({ ...p, view: { ...p.view, positions: accepted } }));
    setDragPositions({});
  };

  const onNodesChange = (changes: NodeChange[]) => {
    updateSelection(changes);
    const updates = readOnly ? [] : changes.filter((c): c is NodePositionChange => c.type === "position" && !!c.position);
    if (updates.length) applyMoves(updates);
  };

  const onNodeDragStart = (startPositions: Project["view"]["positions"]) => {
    if (readOnly) return;
    setBlocked(false);
    dragging.current = true;
    dragStart.current = { ...project, devices: project.devices.filter((d) => d.type !== "rack"), rackPlacements: {} };
    lastAccepted.current = startPositions;
  };

  const onNodeDragStop = (node: Node) => {
    if (readOnly) return;
    dragging.current = false;
    const next = finishDrag(project, node.id, node.position, lastAccepted.current, positions);
    if (next) commit(() => next);
    setDragPositions({});
  };

  return { positions, blocked, clearBlocked: () => setBlocked(false), onNodesChange, onNodeDragStart, onNodeDragStop };
}
