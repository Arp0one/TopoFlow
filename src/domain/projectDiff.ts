import type { Connection, Device, Project } from "./model";

/** What changed between two versions of a project, by name. */
type ProjectDiff = { added: string[]; removed: string[]; changed: string[]; cables: { added: number; removed: number } };

/** Compares what a device says, without the fields that only follow the display. */
const facts = (device: Device) => {
  const { width: _width, height: _height, vmPage: _vmPage, vmCollapsed: _vmCollapsed, ...rest } = device;
  return JSON.stringify(rest);
};
const cableIds = (project: Project) =>
  new Set([...project.connections, ...project.physicalLinks].map((cable: Connection | { id: string }) => cable.id));

/** From `before` to `after`. */
export function diffProjects(before: Project, after: Project): ProjectDiff {
  const old = new Map(before.devices.map((device) => [device.id, device]));
  const now = new Map(after.devices.map((device) => [device.id, device]));
  const oldCables = cableIds(before);
  const newCables = cableIds(after);
  return {
    added: after.devices.filter((device) => !old.has(device.id)).map((device) => device.name),
    removed: before.devices.filter((device) => !now.has(device.id)).map((device) => device.name),
    changed: after.devices.filter((device) => old.has(device.id) && facts(old.get(device.id)!) !== facts(device)).map((device) => device.name),
    cables: {
      added: [...newCables].filter((id) => !oldCables.has(id)).length,
      removed: [...oldCables].filter((id) => !newCables.has(id)).length,
    },
  };
}
