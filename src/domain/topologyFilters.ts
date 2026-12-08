import { onTopology } from "./catalog";
import { deviceRects } from "./layout";
import type { Device, DeviceType, Project } from "./model";
import { deviceVlans } from "./vlans";

/** View-only diagram filters: they never change the project and are not saved with it. */
export type TopologyFilters = {
  hiddenTypes: DeviceType[];
  /** Site ids; "" stands for devices attached to no site. */
  hiddenSites: string[];
  /** VLAN token to highlight; "" highlights nothing. */
  vlan: string;
  /** Site shown alone; "" shows every site. */
  onlySite: string;
};

export const noFilters: TopologyFilters = { hiddenTypes: [], hiddenSites: [], vlan: "", onlySite: "" };

export const filtersActive = (filters: TopologyFilters) =>
  filters.hiddenTypes.length > 0 || filters.hiddenSites.length > 0 || filters.vlan !== "" || filters.onlySite !== "";

/** A site block belongs to its own site, so hiding a site hides the block and its members. */
const siteKey = (device: Device) => (device.type === "site" ? device.id : (device.siteId ?? ""));

export function filterOptions(project: Project) {
  const devices = project.devices.filter(onTopology);
  const counts = new Map<DeviceType, number>();
  for (const device of devices) counts.set(device.type, (counts.get(device.type) ?? 0) + 1);
  return {
    types: [...counts.keys()],
    /** Devices per type on the diagram, shown on the type chips. */
    counts,
    sites: devices.filter((device) => device.type === "site").map((site) => ({ id: site.id, name: site.name })),
    unassigned: devices.some((device) => device.type !== "site" && !device.siteId),
    vlans: [...new Set(devices.flatMap(deviceVlans))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
  };
}

export function filterView(project: Project, filters: TopologyFilters) {
  const byId = new Map(project.devices.map((device) => [device.id, device]));
  const hiddenOwn = (device: Device) =>
    filters.hiddenTypes.includes(device.type) ||
    filters.hiddenSites.includes(siteKey(device)) ||
    // Internet stays with a site shown alone: its way out is part of it.
    (!!filters.onlySite && device.type !== "cloud" && siteKey(device) !== filters.onlySite);
  const hidden = new Set<string>();
  for (const device of project.devices) {
    const host = device.hostId ? byId.get(device.hostId) : undefined;
    if (hiddenOwn(device) || (host && hiddenOwn(host))) hidden.add(device.id);
  }
  const highlighted = filters.vlan
    ? new Set(project.devices.filter((device) => deviceVlans(device).includes(filters.vlan)).map((device) => device.id))
    : undefined;
  /** With one site alone: the places each of its devices is linked to, outside that site. */
  const outside = new Map<string, Set<string>>();
  if (filters.onlySite) {
    const placeOf = (device: Device) => byId.get(device.siteId ?? "")?.name ?? device.name;
    const ends = [
      ...project.connections.map((cable) => [cable.source, cable.target]),
      ...project.physicalLinks.map((link) => [link.sourceDeviceId, link.targetDeviceId]),
    ];
    for (const [a, b] of [...ends, ...ends.map(([x, y]) => [y, x])]) {
      const other = byId.get(b);
      if (hidden.has(a) || !hidden.has(b) || !other) continue;
      outside.set(a, (outside.get(a) ?? new Set()).add(placeOf(other)));
    }
  }
  return { hidden, highlighted, outside, hiddenZones: emptiedZones(project, hidden) };
}

/**
 * Zones left with nothing shown in them: every device standing in the zone is hidden. A zone with
 * no device at all stays, as it is being drawn.
 */
function emptiedZones(project: Project, hidden: Set<string>) {
  const zones = new Set<string>();
  if (!hidden.size) return zones;
  const rects = deviceRects(project, project.view.positions, true);
  for (const zone of project.containers) {
    const at = project.view.positions[zone.id];
    if (!at) continue;
    const inside = rects.filter((rect) => {
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.height / 2;
      return x >= at.x && x <= at.x + zone.width && y >= at.y && y <= at.y + zone.height;
    });
    if (inside.length && inside.every((rect) => hidden.has(rect.id!))) zones.add(zone.id);
  }
  return zones;
}
