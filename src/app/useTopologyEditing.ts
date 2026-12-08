import { useCallback, type Dispatch, type SetStateAction } from "react";
import { useReactFlow, type Connection as FlowConnection } from "@xyflow/react";
import type { Reconnection } from "../features/topology/diagramElements";
import { catalog, isTopologyDevice } from "../domain/catalog";
import { removePhysicalLink } from "../domain/physicalLinks";
import { defaultDeviceName, duplicateDevices, removeEntities, type DeviceType, type Point, type Project } from "../domain/model";
import { addDevice, addZone, alignDevices, connectDevices, reconnectCable, toggleVirtualMachines } from "../domain/topologyEditing";
import type { Selection } from "../features/topology/selection";
import { t } from "../i18n";

/** The actions on the diagram: they commit a change from `domain/` and update the selection. */
export function useTopologyEditing({
  project,
  commit,
  selection,
  setSelection,
  showInspector,
  setError,
  setNotice,
}: {
  project: Project;
  commit: (update: Project | ((p: Project) => Project)) => void;
  selection: Selection;
  setSelection: Dispatch<SetStateAction<Selection>>;
  showInspector: () => void;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const flow = useReactFlow();
  /** Where a device added without a drop point goes: the middle of the visible diagram. */
  const center = useCallback(() => {
    const el = document.querySelector(".canvas")!.getBoundingClientRect();
    const point = flow.screenToFlowPosition({ x: el.left + el.width / 2, y: el.top + el.height / 2 });
    return { x: point.x - 120, y: point.y - 50 };
  }, [flow]);
  const add = useCallback(
    (type: DeviceType, point?: Point) => {
      if (!isTopologyDevice(type)) return;
      if (project.devices.length >= 1000) {
        setError("Limite de 1 000 équipements atteinte.");
        return;
      }
      const name = defaultDeviceName(project, type, undefined, t(catalog[type].label));
      const { project: next, device } = addDevice(project, type, name, point ?? center(), !!point);
      commit(next);
      setSelection({ nodes: [device.id] });
      showInspector();
    },
    [project, commit, center, setError, setSelection, showInspector],
  );
  const toggleVMs = useCallback((hypervisorId: string) => commit((p) => toggleVirtualMachines(p, hypervisorId)), [commit]);
  const remove = useCallback(() => {
    const ids = [...selection.nodes, ...(selection.edge ? [selection.edge] : [])];
    if (!ids.length) return;
    commit((p) => removePhysicalLink(removeEntities(p, ids), selection.edge ?? ""));
    setSelection({ nodes: [] });
  }, [selection, commit, setSelection]);
  const duplicate = useCallback(() => {
    const result = duplicateDevices(project, selection.nodes);
    if (!result.ids.length) return;
    if (result.project.devices.length > 1000 || result.project.connections.length > 4000) {
      setError("Limite du projet atteinte : duplication impossible.");
      return;
    }
    commit(result.project);
    setSelection({ nodes: result.ids });
  }, [project, selection, commit, setError, setSelection]);
  /** Moving a cable end keeps the cable (type, label, colour…); a port stays only on the unchanged end. */
  const reconnect = (id: string, c: Reconnection) => {
    if (!c.source || !c.target || c.source === c.target) return;
    commit((p) =>
      reconnectCable(p, id, {
        source: c.source,
        target: c.target,
        sourceSide: c.sourceHandle,
        targetSide: c.targetHandle,
        ...(c.moved && { [c.moved.end === "source" ? "sourceSideFixed" : "targetSideFixed"]: c.moved.onPoint }),
      }),
    );
  };
  const connect = (c: FlowConnection) => {
    if (project.connections.length >= 4000) {
      setError("Limite de 4 000 connexions atteinte.");
      return;
    }
    const result = connectDevices(project, {
      source: c.source,
      target: c.target,
      sourceSide: c.sourceHandle,
      targetSide: c.targetHandle,
      // The points the cable was drawn between are the person's choice: they are kept.
      sourceSideFixed: !!c.sourceHandle,
      targetSideFixed: !!c.targetHandle,
    });
    if (!result) return;
    commit(result.project);
    setSelection({ nodes: [], edge: result.id });
    showInspector();
  };
  const align = (mode: "left" | "top" | "horizontal") => {
    if (selection.nodes.length < 2) return;
    const aligned = alignDevices(project, selection.nodes, mode);
    if (aligned) commit(aligned);
    else setNotice("Alignement impossible : un équipement gêne le placement.");
  };
  /** A new zone, where it was dropped from the library, else in the middle of the view. */
  const newZone = (at?: Point) => {
    if (project.containers.length >= 100) {
      setError("Limite de 100 zones atteinte.");
      return;
    }
    const { project: next, id } = addZone(project, at ?? center(), "Nouvelle zone");
    commit(next);
    setSelection({ nodes: [id] });
    showInspector();
  };
  return { add, toggleVMs, remove, duplicate, reconnect, connect, align, newZone };
}
