import { cableColors, defaultLinkType, isInternetLink } from "./catalog";
import { arrangeVMs, hypervisorAt, revealVM, vmSlot } from "./hypervisors";
import { GRID_SIZE, onGridLine, proposeMove, samePoint } from "./layout";
import { dimensions } from "./racks";
import { makeDevice, replaceDeviceType, uid, ZONE_MIN_SIZE, type Connection, type Device, type DeviceType, type Point, type Project } from "./model";

/**
 * Changes made on the topology diagram. Each function takes the project and returns the new one
 * (nothing is changed in place), so the editor only has to commit the result.
 */

/**
 * A new device on the diagram at `point`. A virtual machine dropped on a hypervisor goes into it
 * (and the hypervisor shows its VMs); otherwise the point follows the grid when it is on.
 */
export function addDevice(p: Project, type: DeviceType, name: string, point: Point, dropped: boolean): { project: Project; device: Device } {
  const device = makeDevice(type, name);
  device.autoNamed = true;
  const position = { ...point };
  const host = type === "vm" && dropped ? hypervisorAt(p, point) : undefined;
  if (host) {
    device.hostId = host.id;
    const index = p.devices.filter((vm) => vm.hostId === host.id).length;
    Object.assign(position, vmSlot(p.view.positions[host.id], index));
  } else if (p.view.snap) {
    position.x = Math.round(position.x / GRID_SIZE) * GRID_SIZE;
    position.y = Math.round(position.y / GRID_SIZE) * GRID_SIZE;
  }
  let project: Project = {
    ...p,
    devices: [...p.devices, device],
    view: { ...p.view, positions: { ...p.view.positions, [device.id]: position } },
  };
  if (host) project = revealVM(arrangeVMs(project, host.id), device.id);
  return { project, device };
}

/** The two ends of a cable drawn on the diagram: devices, and the side of each one. */
type CableEnds = {
  source: string;
  target: string;
  sourceSide?: string | null;
  targetSide?: string | null;
  /** The end was drawn from, or dropped on, a connection point: its side is kept. False: the card, an automatic side. */
  sourceSideFixed?: boolean;
  targetSideFixed?: boolean;
};

/**
 * A new cable between two devices. Its type follows the devices (a link to Internet is a fibre
 * access link by default), its ends the connection points it was drawn between. Returns
 * undefined when both ends are the same device.
 */
export function connectDevices(p: Project, ends: CableEnds): { project: Project; id: string } | undefined {
  if (!ends.source || !ends.target || ends.source === ends.target) return undefined;
  const typeOf = (id: string) => p.devices.find((device) => device.id === id)!.type;
  const internet = isInternetLink(p.devices, { source: ends.source, target: ends.target });
  const type = internet ? "Fibre monomode" : defaultLinkType(typeOf(ends.source), typeOf(ends.target));
  const cable: Connection = {
    id: uid(),
    source: ends.source,
    target: ends.target,
    sourceSide: (ends.sourceSide || "bottom") as Connection["sourceSide"],
    targetSide: (ends.targetSide || "top") as Connection["targetSide"],
    // Drawn from one connection point to another: those points stay, the route goes between them.
    ...(ends.sourceSideFixed && ends.sourceSide ? { sourceSideFixed: true } : {}),
    ...(ends.targetSideFixed && ends.targetSide ? { targetSideFixed: true } : {}),
    type,
    ...(internet ? { access: "ftth" as const } : {}),
    label: "",
    color: cableColors[type],
    width: 3,
    dashed: false,
  };
  return { project: { ...p, connections: [...p.connections, cable] }, id: cable.id };
}

/**
 * Moves the ends of an existing cable. The cable keeps its type, label and colour; a port stays
 * only on an end that did not change device.
 */
export function reconnectCable(p: Project, id: string, ends: CableEnds): Project {
  if (!ends.source || !ends.target || ends.source === ends.target) return p;
  return {
    ...p,
    connections: p.connections.map((link) =>
      link.id === id
        ? {
            ...link,
            source: ends.source,
            target: ends.target,
            sourceSide: (ends.sourceSide || link.sourceSide) as Connection["sourceSide"],
            targetSide: (ends.targetSide || link.targetSide) as Connection["targetSide"],
            sourcePort: ends.source === link.source ? link.sourcePort : undefined,
            targetPort: ends.target === link.target ? link.targetPort : undefined,
            sourceSideFixed: ends.sourceSideFixed ?? link.sourceSideFixed,
            targetSideFixed: ends.targetSideFixed ?? link.targetSideFixed,
          }
        : link,
    ),
  };
}

/**
 * Lines devices up on their left edges or top edges, or spreads them evenly from left to right.
 * Returns undefined when another device is in the way (nothing is moved then).
 */
export function alignDevices(p: Project, ids: string[], mode: "left" | "top" | "horizontal"): Project | undefined {
  const placed = ids.filter((id) => p.view.positions[id]);
  if (placed.length < 2) return p;
  const positions = { ...p.view.positions };
  const minX = Math.min(...placed.map((id) => positions[id].x));
  const minY = Math.min(...placed.map((id) => positions[id].y));
  if (mode === "horizontal") {
    const maxX = Math.max(...placed.map((id) => positions[id].x));
    const fromLeft = [...placed].sort((a, b) => positions[a].x - positions[b].x);
    fromLeft.forEach((id, index) => {
      positions[id] = { ...positions[id], x: minX + (index * (maxX - minX)) / (placed.length - 1) };
    });
  } else {
    for (const id of placed) positions[id] = mode === "left" ? { ...positions[id], x: minX } : { ...positions[id], y: minY };
  }
  const allowed = proposeMove(p, Object.fromEntries(placed.map((id) => [id, positions[id]])));
  return allowed ? { ...p, view: { ...p.view, positions: allowed } } : undefined;
}

/** Shows or hides the virtual machines inside a hypervisor. */
export function toggleVirtualMachines(p: Project, hypervisorId: string): Project {
  return {
    ...p,
    devices: p.devices.map((device) => (device.id === hypervisorId ? { ...device, vmCollapsed: !device.vmCollapsed } : device)),
  };
}

/**
 * Applies a change made in the properties panel. A new type goes through `replaceDeviceType`
 * (`typeLabel` is its name in the interface language), and a virtual machine moved to another
 * host is put back in order on both hosts.
 */
export function updateDevice(p: Project, id: string, patch: Partial<Device>, typeLabel = ""): Project {
  const device = p.devices.find((item) => item.id === id);
  if (!device) return p;
  const retyped = patch.type ? replaceDeviceType(p, id, patch.type, typeLabel) : p;
  const noSite = patch.type === "site" || patch.siteId === "";
  let next: Project = {
    ...retyped,
    devices: retyped.devices.map((item) =>
      item.id === id ? { ...item, ...patch, siteId: noSite ? undefined : (patch.siteId ?? item.siteId) } : item,
    ),
  };
  if (device.type === "vm" && Object.hasOwn(patch, "hostId")) {
    if (device.hostId) next = arrangeVMs(next, device.hostId);
    if (patch.hostId) next = revealVM(arrangeVMs(next, patch.hostId), id);
  }
  return next;
}

export function updateCable(p: Project, id: string, patch: Partial<Connection>): Project {
  return { ...p, connections: p.connections.map((cable) => (cable.id === id ? { ...cable, ...patch } : cable)) };
}

/** Size of a new zone: whole grid squares (18 × 11). */
const NEW_ZONE_SIZE = { width: 576, height: 352 };
const NEW_ZONE_COLOR = "#5b879a";
/** The size given to a zone when its field is left empty. */
const FALLBACK_ZONE_SIDE = 384;
/** The largest multiple of the grid accepted by the schema (10,000). */
const MAX_ZONE_SIDE = 9984;

/** A new zone, on the grid, around `point`. */
export function addZone(p: Project, point: Point, name: string): { project: Project; id: string } {
  const id = uid();
  const position = { x: onGridLine(point.x), y: onGridLine(point.y) };
  const project: Project = {
    ...p,
    containers: [...p.containers, { id, name, color: NEW_ZONE_COLOR, ...NEW_ZONE_SIZE, locked: false }],
    view: { ...p.view, positions: { ...p.view.positions, [id]: position } },
  };
  return { project, id };
}

export function updateZone(p: Project, id: string, patch: Partial<Project["containers"][number]>): Project {
  return { ...p, containers: p.containers.map((zone) => (zone.id === id ? { ...zone, ...patch } : zone)) };
}

/** A typed width or height: whole grid squares, as for the zone's position, within the allowed bounds. */
export function zoneSide(typed: number): number {
  return Math.max(ZONE_MIN_SIZE, Math.min(MAX_ZONE_SIDE, onGridLine(typed || FALLBACK_ZONE_SIDE)));
}

/**
 * Ends the drag of `nodeId`: keeps the accepted positions, and a virtual machine dropped on a
 * hypervisor goes into it (dropped elsewhere, it leaves its host). `positions` are those shown
 * during the drag. Returns undefined when nothing changed.
 */
export function finishDrag(
  p: Project,
  nodeId: string,
  droppedAt: Point,
  accepted: Record<string, Point>,
  positions: Record<string, Point>,
): Project | undefined {
  const vm = p.devices.find((device) => device.id === nodeId && device.type === "vm");
  const dropped = accepted[nodeId] || droppedAt;
  const size = vm && dimensions(vm, undefined, 0, !!vm.hostId);
  const host = vm && size ? hypervisorAt(p, { x: dropped.x + size.width / 2, y: dropped.y + size.height / 2 }, accepted) : undefined;
  let final = accepted;
  if (vm && host) {
    const index = p.devices.filter((item) => item.hostId === host.id && item.id !== vm.id).length;
    final = { ...accepted, [vm.id]: vmSlot(accepted[host.id] || positions[host.id], index) };
  }
  const moved = Object.keys(final).some((id) => !samePoint(final[id], p.view.positions[id]));
  if (vm?.hostId === host?.id && !moved) return undefined;
  let next: Project = {
    ...p,
    devices: vm ? p.devices.map((device) => (device.id === vm.id ? { ...device, hostId: host?.id } : device)) : p.devices,
    view: { ...p.view, positions: final },
  };
  if (vm?.hostId) next = arrangeVMs(next, vm.hostId);
  if (vm && host) next = revealVM(arrangeVMs(next, host.id), vm.id);
  return next;
}
