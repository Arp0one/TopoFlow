import { isTopologyDevice } from "./catalog";
import { makeDevice, makePort, type Device, type DeviceType, type Port, type Project } from "./model";
import type { PortGroup } from "./ports";
import { minRackUnits, mountInRack, rackPlacement } from "./racks";

/**
 * Changes made in the Baies workspace. Each function takes the project and returns the new one
 * (nothing is changed in place). Mounting and resizing are in `racks.ts`, cables in `physicalLinks.ts`.
 */

/** A new empty 24U rack; racks are laid out three per row in their stored positions. */
export function addRack(p: Project, name: string): { project: Project; rack: Device } {
  const rack = makeDevice("rack", name);
  rack.rackUnits = 24;
  const row = p.devices.filter((device) => device.type === "rack").length;
  const position = { x: 100 + (row % 3) * 380, y: Math.floor(row / 3) * 1280 };
  return {
    project: { ...p, devices: [...p.devices, rack], view: { ...p.view, positions: { ...p.view.positions, [rack.id]: position } } },
    rack,
  };
}

/** What the « Ajouter dans une baie » dialog asks for. */
export type NewRackDevice = {
  type: DeviceType;
  name: string;
  /** Ports in order, by groups of one kind (e.g. 24 × RJ45 1G then 4 × SFP+). */
  portGroups: PortGroup[];
  inTopology: boolean;
};

export const portCountOf = (draft: NewRackDevice) => draft.portGroups.reduce((sum, group) => sum + group.count, 0);

const draftPorts = (draft: NewRackDevice) =>
  draft.portGroups.flatMap((group) => Array.from({ length: group.count }, () => ({ ...makePort(""), type: group.type })));

/** The units a new device will take: 2U for a 48-port patch panel (24 ports per unit), else what its ports need. */
export const newRackDeviceHeight = (draft: NewRackDevice) =>
  Math.max(draft.type === "patch" && portCountOf(draft) > 24 ? 2 : 1, minRackUnits({ ...makeDevice(draft.type, ""), ports: draftPorts(draft) }));

/**
 * A new device mounted in a rack from unit `start` (the first free units without it). Rack
 * equipment can stay off the diagram: it keeps a stored position but is not drawn. Throws when the
 * rack has no room there.
 */
export function createRackDevice(
  p: Project,
  draft: NewRackDevice,
  rackId: string,
  autoNamed: boolean,
  start?: number,
): { project: Project; device: Device } {
  const device = makeDevice(draft.type, draft.name);
  device.autoNamed = autoNamed;
  device.ports = draftPorts(draft);
  if (!draft.inTopology && isTopologyDevice(draft.type)) device.inTopology = false;
  const withDevice: Project = {
    ...p,
    devices: [...p.devices, device],
    view: { ...p.view, positions: { ...p.view.positions, [device.id]: { x: 100, y: 100 } } },
  };
  return { project: mountInRack(withDevice, device.id, rackId, start, newRackDeviceHeight(draft)), device };
}

/** Takes a device out of its rack; it stays in the project. */
export function removeFromRack(p: Project, deviceId: string): Project {
  if (!p.devices.some((item) => item.id === deviceId) || !rackPlacement(p, deviceId)) return p;
  const rackPlacements = { ...p.rackPlacements };
  delete rackPlacements[deviceId];
  return { ...p, rackPlacements };
}

/** The shared device record, so diagram, plans and exports follow. */
export function updateDevice(p: Project, deviceId: string, patch: Partial<Device>): Project {
  return { ...p, devices: p.devices.map((item) => (item.id === deviceId ? { ...item, ...patch } : item)) };
}

export function updatePort(p: Project, deviceId: string, portId: string, patch: Partial<Port>): Project {
  return {
    ...p,
    devices: p.devices.map((item) =>
      item.id === deviceId ? { ...item, ports: item.ports.map((port) => (port.id === portId ? { ...port, ...patch } : port)) } : item,
    ),
  };
}

/** Units used in a rack, for its tab. */
export const rackUsedUnits = (p: Project, rackId: string) =>
  Object.values(p.rackPlacements)
    .filter((placement) => placement.rackId === rackId)
    .reduce((sum, placement) => sum + placement.height, 0);

/** "Name (U12), Name (U3)": where devices ended up after a change. */
export const describeMoved = (p: Project, moved: string[]) =>
  moved.map((id) => `${p.devices.find((item) => item.id === id)!.name} (U${p.rackPlacements[id].start})`).join(", ");
