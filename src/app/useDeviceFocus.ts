import { useCallback, useEffect, useState } from "react";
import { useReactFlow } from "@xyflow/react";
import type { Project } from "../domain/model";
import type { TopologyLayer } from "../domain/physicalView";
import { dimensions } from "../domain/racks";
import { filterView, noFilters, type TopologyFilters } from "../domain/topologyFilters";

/**
 * Shared by quick search and the addressing table: show one device in the diagram, centred.
 * `reveal` does what surrounds it (opening the topology and selecting the device).
 */
export function useDeviceFocus({
  project,
  workspaceOpen,
  layer,
  setLayer,
  filters,
  clearFilters,
  reveal,
}: {
  project: Project;
  /** The topology is the workspace shown. */
  workspaceOpen: boolean;
  layer: TopologyLayer;
  setLayer: (layer: TopologyLayer) => void;
  filters: TopologyFilters;
  clearFilters: (filters: TopologyFilters) => void;
  reveal: (deviceId: string) => void;
}) {
  const flow = useReactFlow();
  const [focusId, setFocusId] = useState<string | null>(null);
  useEffect(() => {
    if (!workspaceOpen || !focusId) return;
    // Wait one frame: the canvas may have just been mounted by the workspace switch.
    const frame = requestAnimationFrame(() => {
      const device = project.devices.find((item) => item.id === focusId);
      const anchor = device?.hostId ? project.devices.find((item) => item.id === device.hostId) : device;
      // The physical view places devices itself, and leaves out those without a place of their own.
      const node = anchor && flow.getNode(anchor.id);
      if (anchor && !node && layer === "physical") {
        setLayer("logical");
        return;
      }
      const position = node?.position ?? (anchor && project.view.positions[anchor.id]);
      if (anchor && position) {
        const size = dimensions(anchor, undefined, project.devices.filter((vm) => vm.hostId === anchor.id).length, !!anchor.hostId);
        void flow.setCenter(position.x + size.width / 2, position.y + size.height / 2, { zoom: Math.max(flow.getZoom(), 0.9), duration: 300 });
      }
      setFocusId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [workspaceOpen, focusId, project, flow, layer, setLayer]);
  return useCallback(
    (id: string) => {
      if (!project.devices.some((device) => device.id === id)) return;
      if (filterView(project, filters).hidden.has(id)) clearFilters(noFilters);
      reveal(id);
      setFocusId(id);
    },
    [project, filters, clearFilters, reveal],
  );
}
