import type { Device, Project } from "./model";

/** French name of each kind of redundancy (to translate with t). */
export const redundancyLabels = { stack: "Stack", ha: "Haute disponibilité (HA)" } as const;
export type RedundancyMode = keyof typeof redundancyLabels;

/** The other members of a device's stack or high-availability pair. */
export const redundancyPeers = (project: Project, device: Device) => {
  const group = device.redundancy?.group.trim().toLowerCase();
  if (!group) return [];
  return project.devices.filter(
    (other) => other.id !== device.id && other.redundancy?.mode === device.redundancy?.mode && other.redundancy?.group.trim().toLowerCase() === group,
  );
};
