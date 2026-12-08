import { interfaceEnds, linkSubnet } from "../../domain/interfaces";
import { useCallback, useMemo } from "react";
import type { Edge, Node } from "@xyflow/react";
import { cableDash, drawnLink, lineStyleOf, linkKind, linkPalette, usesDefaultCableColor } from "../../domain/catalog";
import { addHostedVM, topologyProjection, vmPage } from "../../domain/hypervisors";
import type { Connection, Device, Point, Project } from "../../domain/model";
import { dimensions } from "../../domain/racks";
import { physicalProjection, type TopologyLayer } from "../../domain/physicalView";
import { routeConnections } from "../../domain/routing";
import { updateCable } from "../../domain/topologyEditing";
import { filterView, type TopologyFilters } from "../../domain/topologyFilters";
import { t, useLanguage } from "../../i18n";
import { resolveIcon } from "../../shared/logos/defaultLogos";
import type { CableEnd } from "./RoutedEdge";
import type { Selection } from "./selection";

type Commit = (update: (p: Project) => Project) => void;
/** A cable moved to another connection point, in React Flow's terms. */
export type Reconnection = {
  source: string;
  target: string;
  sourceHandle: string | null;
  targetHandle: string | null;
  /** The end moved, and whether it was dropped on a connection point (that side is then kept). */
  moved?: { end: CableEnd; onPoint: boolean };
};

const cableColorTokens: Record<Connection["type"] | "internet" | "service", string> = {
  "RJ45 cuivre": "var(--cable-ethernet)",
  "Fibre multimode": "var(--cable-multimode)",
  "Fibre monomode": "var(--cable-fibre)",
  "DAC / Twinax": "var(--cable-dac)",
  AOC: "var(--cable-aoc)",
  "SAS cuivre": "var(--cable-sas)",
  "VPN site-à-site": "var(--cable-vpn)",
  "Liaison radio": "var(--cable-radio)",
  internet: "var(--cable-internet)",
  service: "var(--cable-service)",
};

/** What a device card needs to draw itself. */
function deviceCardData(
  device: Device,
  project: Project,
  actions: { onToggleVMs: (id: string) => void; commit: Commit; readOnly: boolean; outside?: Set<string> },
) {
  const { onToggleVMs, commit, readOnly, outside } = actions;
  return {
    device,
    onToggleVMs,
    onAddVM: (id: string) => commit((p) => addHostedVM(p, id)),
    vmPage: vmPage(project, device),
    onVMPage: (id: string, page: number) =>
      commit((p) => ({ ...p, devices: p.devices.map((item) => (item.id === id ? { ...item, vmPage: page } : item)) })),
    connectedSides: [
      ...new Set(project.connections.flatMap((c) => (c.source === device.id ? [c.sourceSide] : c.target === device.id ? [c.targetSide] : []))),
    ],
    siteName: project.devices.find((site) => site.id === device.siteId)?.name,
    memberCount: project.devices.filter((item) => item.siteId === device.id).length,
    icon: resolveIcon(project, device.iconId),
    serviceIcons: Object.fromEntries(
      (device.services ?? []).flatMap((service) => {
        const icon = resolveIcon(project, service.iconId);
        return icon ? [[service.id, icon]] : [];
      }),
    ),
    vmCount: project.devices.filter((vm) => vm.hostId === device.id).length,
    readOnly,
    outside: outside && [...outside],
  };
}

/** The stroke of a cable: default colours come from theme tokens (lighter in dark mode), custom ones are kept. */
function cableStyle(cable: Connection, project: Project, physical: boolean) {
  // Default colours follow the view (`linkPalette`): cable types in the physical view only.
  const kind = linkKind(project.devices, cable);
  const drawn = drawnLink(cable, kind);
  return {
    stroke: usesDefaultCableColor(cable.color) ? cableColorTokens[linkPalette(cable, kind, physical)] : cable.color,
    strokeWidth: cable.width,
    strokeDasharray: cableDash(drawn),
    strokeLinecap: lineStyleOf(drawn) === "dotted" ? ("round" as const) : undefined,
  };
}

/** Turns the project into what React Flow draws: nodes, edges, and the routes of the cables. */
export function useDiagramElements({
  project,
  positions: dragged,
  layer,
  selection,
  panning,
  filters,
  readOnly,
  commit,
  onToggleVMs,
  onReconnect,
}: {
  project: Project;
  positions: Record<string, Point>;
  layer: TopologyLayer;
  selection: Selection;
  panning: boolean;
  filters: TopologyFilters;
  readOnly: boolean;
  commit: Commit;
  onToggleVMs: (hypervisorId: string) => void;
  onReconnect: (id: string, connection: Reconnection) => void;
}) {
  const language = useLanguage();
  const topologyProject = useMemo(
    () => (layer === "physical" ? physicalProjection(project, filters.onlySite, t) : topologyProjection(project)),
    // The language: generated cable labels are written in it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project, layer, filters.onlySite, language],
  );
  // The physical view places everything itself; only the logical view follows the drag.
  const positions = layer === "physical" ? topologyProject.view.positions : dragged;
  const routes = useMemo(
    () => routeConnections(topologyProject, positions, layer === "physical", t),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the language: generated cable labels are written in it.
    [topologyProject, positions, layer, language],
  );
  const filtered = useMemo(() => filterView(project, filters), [project, filters]);
  /** Class of a node or cable while a filter highlights part of the diagram. */
  const filterClass = useCallback(
    (ids: string[]) => (filtered.highlighted ? (ids.every((id) => filtered.highlighted!.has(id)) ? "filter-highlight" : "filter-dimmed") : undefined),
    [filtered],
  );

  const nodes: Node[] = useMemo(() => {
    const zones = topologyProject.containers.map((zone) => ({
      id: zone.id,
      type: "container",
      position: positions[zone.id],
      data: { name: zone.name, color: zone.color, locked: zone.locked },
      style: { width: zone.width, height: zone.height },
      selected: selection.nodes.includes(zone.id),
      zIndex: -1,
      draggable: layer === "logical" && !readOnly && !zone.locked && !panning,
      selectable: layer === "logical",
      // A zone whose devices are all hidden by the filters goes with them.
      hidden: filtered.hiddenZones.has(zone.id),
    }));
    const shown = topologyProject.devices.filter((device) => {
      if (device.type === "rack") return false;
      if (!device.hostId) return true;
      return !project.devices.find((item) => item.id === device.hostId)?.vmCollapsed;
    });
    // Virtual machines come after their hosts, so they are drawn over them.
    const devices = shown
      .sort((a, b) => Number(!!a.hostId) - Number(!!b.hostId))
      .map((device) => {
        const size = dimensions(
          device,
          undefined,
          (layer === "physical" ? topologyProject : project).devices.filter((vm) => vm.hostId === device.id).length,
          !!device.hostId,
        );
        return {
          id: device.id,
          type: "device",
          position: positions[device.id],
          data: deviceCardData(device, project, { onToggleVMs, commit, readOnly, outside: filtered.outside.get(device.id) }),
          selected: selection.nodes.includes(device.id),
          ...size,
          style: size,
          draggable: layer === "logical" && !readOnly && !device.locked && !panning,
          zIndex: device.hostId ? 3 : 2,
          hidden: filtered.hidden.has(device.id),
          className: filterClass([device.id]),
        };
      });
    return [...zones, ...devices];
  }, [filtered, filterClass, project, topologyProject, selection.nodes, panning, positions, onToggleVMs, commit, readOnly, layer]);

  const visibleConnections = useMemo(
    () =>
      topologyProject.connections.filter((cable) => nodes.some((node) => node.id === cable.source) && nodes.some((node) => node.id === cable.target)),
    [topologyProject.connections, nodes],
  );

  const edges: Edge[] = useMemo(
    () =>
      visibleConnections.map((c) => {
        const moveEnd = (end: CableEnd, nodeId: string, side?: string) =>
          onReconnect(c.id, {
            source: end === "source" ? nodeId : c.source,
            target: end === "target" ? nodeId : c.target,
            sourceHandle: end === "source" ? (side ?? null) : c.sourceSide,
            targetHandle: end === "target" ? (side ?? null) : c.targetSide,
            moved: { end, onPoint: !!side },
          });
        return {
          id: c.id,
          source: c.source,
          target: c.target,
          sourceHandle: c.sourceSide,
          targetHandle: c.targetSide,
          type: "routed",
          data: {
            route: routes.get(c.id),
            animated: !!project.view.animateCables,
            ends: layer === "logical" && project.view.showInterfaces ? interfaceEnds(project, c) : undefined,
            subnet: layer === "logical" ? linkSubnet(project, c) : undefined,
            waypoints: c.waypoints,
            onWaypoints:
              readOnly || layer === "physical"
                ? undefined
                : (waypoints: Point[]) => commit((p) => updateCable(p, c.id, { waypoints: waypoints.length ? waypoints : undefined })),
            onReconnect: readOnly || layer === "physical" ? undefined : moveEnd,
          },
          ariaLabel: `${t("Connexion")} ${t(c.type)} : ${c.label || t("sans libellé")}`,
          selected: selection.edge === c.id,
          // Above the devices (z-index 2–3) while selected: its end anchors overlap their borders.
          zIndex: selection.edge === c.id ? 4 : undefined,
          hidden: filtered.hidden.has(c.source) || filtered.hidden.has(c.target),
          className: [filterClass([c.source, c.target]), usesDefaultCableColor(c.color) && "cable-default"].filter(Boolean).join(" ") || undefined,
          style: cableStyle(c, project, layer === "physical"),
        };
      }),
    // t() reads the current language, which the linter cannot see: `language` must stay listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      visibleConnections,
      project.devices,
      project.view.animateCables,
      project.view.showInterfaces,
      layer,
      selection.edge,
      routes,
      language,
      filtered,
      filterClass,
      readOnly,
      onReconnect,
      commit,
      layer,
    ],
  );

  return { topologyProject, nodes, edges, unroutedCount: [...routes.values()].filter((route) => !route).length };
}
