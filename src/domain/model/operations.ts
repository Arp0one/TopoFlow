import { rackable } from "../racks";
import { type DeviceType, type Project } from "./schema";
import { uid } from "./factories";
import { defaultDeviceName, isDefaultDeviceName } from "./naming";
export function removeEntities(p: Project, ids: string[]): Project {
  const gone = new Set(ids);
  return {
    ...p,
    plans: p.plans.map((plan) => ({
      ...plan,
      siteId: gone.has(plan.siteId || "") ? undefined : plan.siteId,
      placements: Object.fromEntries(Object.entries(plan.placements).filter(([id]) => !gone.has(id))),
    })),
    rackPlacements: Object.fromEntries(
      Object.entries(p.rackPlacements).filter(([deviceId, placement]) => !gone.has(deviceId) && !gone.has(placement.rackId)),
    ),
    devices: p.devices
      .filter((d) => !gone.has(d.id))
      .map((d) => ({
        ...d,
        hostId: gone.has(d.hostId || "") ? undefined : d.hostId,
        siteId: gone.has(d.siteId || "") ? undefined : d.siteId,
      })),
    containers: p.containers.filter((c) => !gone.has(c.id)),
    connections: p.connections.filter((c) => !gone.has(c.id) && !gone.has(c.source) && !gone.has(c.target)),
    physicalLinks: p.physicalLinks.filter((link) => !gone.has(link.id) && !gone.has(link.sourceDeviceId) && !gone.has(link.targetDeviceId)),
    view: {
      ...p.view,
      positions: Object.fromEntries(Object.entries(p.view.positions).filter(([id]) => !gone.has(id))),
    },
  };
}
export function duplicateDevices(p: Project, ids: string[]): { project: Project; ids: string[] } {
  const map = new Map<string, string>();
  const portMap = new Map<string, string>();
  const copies = p.devices
    .filter((d) => ids.includes(d.id))
    .map((d) => {
      const id = uid();
      map.set(d.id, id);
      return {
        ...structuredClone(d),
        id,
        name: `${d.name} — copie`,
        locked: false,
        ports: d.ports.map((pt) => {
          const pid = uid();
          portMap.set(pt.id, pid);
          return { ...pt, id: pid };
        }),
      };
    });
  const positions = { ...p.view.positions };
  for (const [old, id] of map) {
    const pos = positions[old];
    positions[id] = { x: pos.x + 40, y: pos.y + 40 };
  }
  for (const d of copies) {
    if (d.hostId && map.has(d.hostId)) d.hostId = map.get(d.hostId);
    if (d.siteId && map.has(d.siteId)) d.siteId = map.get(d.siteId);
  }
  return {
    project: {
      ...p,
      devices: [...p.devices, ...copies],
      rackPlacements: Object.fromEntries([
        ...Object.entries(p.rackPlacements),
        ...Array.from(map.entries()).flatMap(([oldId, newId]) => {
          const placement = p.rackPlacements[oldId];
          return placement && map.has(placement.rackId) ? [[newId, { ...placement, rackId: map.get(placement.rackId)! }] as const] : [];
        }),
      ]),
      connections: [
        ...p.connections,
        ...p.connections
          .filter((c) => map.has(c.source) && map.has(c.target))
          .map((c) => ({
            ...c,
            id: uid(),
            source: map.get(c.source)!,
            target: map.get(c.target)!,
            sourcePort: c.sourcePort ? portMap.get(c.sourcePort) : undefined,
            targetPort: c.targetPort ? portMap.get(c.targetPort) : undefined,
          })),
      ],
      view: { ...p.view, positions },
    },
    ids: copies.map((d) => d.id),
  };
}

/** Change only the classification; retain IDs, ports and their cable references. */
export function replaceDeviceType(p: Project, id: string, type: DeviceType, localizedBase?: string): Project {
  const device = p.devices.find((d) => d.id === id);
  if (!device || device.type === type) return p;
  return {
    ...p,
    devices: p.devices.map((d) => ({
      ...d,
      ...(d.id === id
        ? {
            type,
            name: isDefaultDeviceName(device) ? defaultDeviceName(p, type, id, localizedBase) : d.name,
            autoNamed: device.autoNamed ?? (isDefaultDeviceName(device) ? true : undefined),
            hostId: type === "vm" ? d.hostId : undefined,
            siteId: type === "site" ? undefined : d.siteId,
          }
        : {}),
      ...(device.type === "hypervisor" && type !== "hypervisor" && d.hostId === id ? { hostId: undefined } : {}),
      ...(device.type === "site" && type !== "site" && d.siteId === id ? { siteId: undefined } : {}),
    })),
    rackPlacements: Object.fromEntries(
      Object.entries(p.rackPlacements).filter(
        ([deviceId, placement]) => !(deviceId === id && !rackable(type)) && !(device.type === "rack" && type !== "rack" && placement.rackId === id),
      ),
    ),
  };
}
