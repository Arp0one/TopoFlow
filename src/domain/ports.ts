import type { Port, Project } from "./model";
import { makePort } from "./model";
import { portPresets } from "./portPresets";

/** Port kinds offered for equipment, with their usual speed. Stored values never change. */
export const portKinds = {
  RJ45: { label: "RJ45", speed: "1G", family: "copper" },
  "RJ45 mGig": { label: "RJ45", speed: "2.5G/10G", family: "copper" },
  SFP: { label: "SFP", speed: "1G", family: "optic" },
  "SFP+": { label: "SFP+", speed: "10G", family: "optic" },
  SFP28: { label: "SFP28", speed: "25G", family: "optic" },
  "QSFP+": { label: "QSFP+", speed: "40G", family: "optic" },
  Virtuel: { label: "Virtuel", speed: "", family: "virtual" },
  "RJ45 100M": { label: "RJ45", speed: "10/100M", family: "copper" },
  "RJ45 2.5G": { label: "RJ45", speed: "2.5G", family: "copper" },
  "RJ45 5G": { label: "RJ45", speed: "5G", family: "copper" },
  "RJ45 10G": { label: "RJ45", speed: "10G", family: "copper" },
  "Mini-SAS HD": { label: "Mini-SAS HD", speed: "12G", family: "sas" },
} as const;
export type PortKind = keyof typeof portKinds;
/** Kinds offered when configuring ports, slowest to fastest. */
export const offeredPortKinds: PortKind[] = ["RJ45 100M", "RJ45", "RJ45 2.5G", "RJ45 5G", "RJ45 10G", "SFP", "SFP+", "SFP28", "QSFP+", "Mini-SAS HD"];
export const portKindLabel = (kind: PortKind) => [portKinds[kind].label, portKinds[kind].speed].filter(Boolean).join(" ");

export type PortGroup = { type: PortKind; count: number };

/** Port roles, "" being a standard access port. */
export const portRoles = [
  ["", "Standard"],
  ["uplink", "Uplink"],
  ["wan", "Internet / WAN"],
] as const;

/** Consecutive ports of the same kind form a group (e.g. 48 × RJ45 then 4 × SFP+ uplinks). */
export function portGroups(ports: Port[]): PortGroup[] {
  const groups: PortGroup[] = [];
  for (const port of ports) {
    const last = groups[groups.length - 1];
    if (last && last.type === port.type) last.count++;
    else groups.push({ type: port.type, count: 1 });
  }
  return groups;
}

/**
 * Rebuilds a device's ports from groups. Existing ports are reused in order within each group,
 * so their ids, names and cables survive; a reduction that would drop a cabled port is refused.
 */
/** A reduction would drop cabled ports: lists them so the user can confirm removing their cables. */
export class CabledPortsError extends Error {
  constructor(
    message: string,
    readonly ports: string[],
  ) {
    super(message);
  }
}

export function setPortGroups(project: Project, deviceId: string, groups: PortGroup[], options: { removeCables?: boolean } = {}): Project {
  const device = project.devices.find((item) => item.id === deviceId);
  if (!device) return project;
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  if (groups.some((group) => !Number.isInteger(group.count) || group.count < 1)) throw Error("Nombre de ports invalide.");
  const max = portPresets[device.type].max;
  if (total > max) throw Error(max ? `Ce type d’équipement accepte au plus ${max} ports.` : "Ce type d’équipement n’a pas de port physique.");
  const cabled = new Set(
    project.physicalLinks.flatMap((link) => [
      link.sourceDeviceId === deviceId ? link.sourcePortId : "",
      link.targetDeviceId === deviceId ? link.targetPortId : "",
    ]),
  );
  const previous = portGroups(device.ports);
  let cursor = 0;
  const oldByGroup = previous.map((group) => {
    const slice = device.ports.slice(cursor, cursor + group.count);
    cursor += group.count;
    return slice;
  });
  const ports: Port[] = [];
  const kept = new Set<string>();
  groups.forEach((group, groupIndex) => {
    const reusable = oldByGroup[groupIndex] ?? [];
    for (let index = 0; index < group.count; index++) {
      const existing = reusable[index];
      if (existing) {
        kept.add(existing.id);
        ports.push({ ...existing, type: group.type });
      } else ports.push({ ...makePort(""), type: group.type });
    }
  });
  const dropped = device.ports.filter((port) => !kept.has(port.id) && cabled.has(port.id));
  if (dropped.length && !options.removeCables) {
    const names = dropped.map((port) => portDisplayName(device, port.id));
    throw new CabledPortsError(
      dropped.length === 1
        ? `Le port ${names[0]} est raccordé : retirez son câble pour réduire ce groupe.`
        : `${dropped.length} ports raccordés seraient supprimés (${names.slice(0, 4).join(", ")}${dropped.length > 4 ? "…" : ""}) : retirez leurs câbles pour réduire ce groupe.`,
      names,
    );
  }
  const removed = new Set(device.ports.filter((port) => !kept.has(port.id)).map((port) => port.id));
  return {
    ...project,
    // Confirmed reduction: cables of the removed ports go with them.
    physicalLinks: project.physicalLinks.filter(
      (link) =>
        !(link.sourceDeviceId === deviceId && removed.has(link.sourcePortId)) &&
        !(link.targetDeviceId === deviceId && removed.has(link.targetPortId)),
    ),
    devices: project.devices.map((item) => (item.id === deviceId ? { ...item, ports } : item)),
    connections: project.connections.map((connection) => ({
      ...connection,
      sourcePort: connection.source === deviceId && connection.sourcePort && removed.has(connection.sourcePort) ? undefined : connection.sourcePort,
      targetPort: connection.target === deviceId && connection.targetPort && removed.has(connection.targetPort) ? undefined : connection.targetPort,
    })),
  };
}

/**
 * Names generated by earlier versions (eth0, eth1, Gi1/0/7, Port 7): not labels typed by the user.
 * They are left as stored but never shown, a port being known by its number.
 */
const isGeneratedPortName = (name: string) => !name.trim() || /^(?:eth\d+|Gi\d+\/\d+\/\d+|Port \d+)$/i.test(name.trim());

/** The optional label of a port ("Uplink", "NAS"…), "" when it only has its number. */
export const portLabel = (port: { name: string }) => (isGeneratedPortName(port.name) ? "" : port.name.trim());

/** Number of a port on its device, from 1 (0 when unknown). */
export const portNumber = (device: { ports: { id: string }[] }, portId: string) => device.ports.findIndex((port) => port.id === portId) + 1;

/** A port as shown everywhere: its number, then its label if any ("7", "7 · Uplink"). */
export function portDisplayName(device: { ports: { id: string; name: string }[] }, portId: string) {
  const number = portNumber(device, portId);
  if (!number) return "?";
  const label = portLabel(device.ports[number - 1]);
  return label ? `${number} · ${label}` : String(number);
}

/** Speed class of a port kind, as UniFi colours connected ports. */
export type PortSpeed = "100m" | "1g" | "mgig" | "10g" | "25g" | "40g";
export function portSpeed(kind: PortKind): PortSpeed {
  if (kind === "RJ45 100M") return "100m";
  if (kind === "RJ45 2.5G" || kind === "RJ45 5G" || kind === "RJ45 mGig") return "mgig";
  if (kind === "RJ45 10G" || kind === "SFP+" || kind === "Mini-SAS HD") return "10g";
  if (kind === "SFP28") return "25g";
  if (kind === "QSFP+") return "40g";
  return "1g";
}

/** Ready-made port layouts for new equipment ("Personnalisé" edits the groups). */
export const portTemplates: { label: string; groups: PortGroup[] }[] = [
  {
    label: "8 × 1G + 2 × SFP",
    groups: [
      { type: "RJ45", count: 8 },
      { type: "SFP", count: 2 },
    ],
  },
  {
    label: "16 × 1G + 2 × SFP",
    groups: [
      { type: "RJ45", count: 16 },
      { type: "SFP", count: 2 },
    ],
  },
  {
    label: "24 × 1G + 4 × SFP+",
    groups: [
      { type: "RJ45", count: 24 },
      { type: "SFP+", count: 4 },
    ],
  },
  {
    label: "48 × 1G + 4 × SFP+",
    groups: [
      { type: "RJ45", count: 48 },
      { type: "SFP+", count: 4 },
    ],
  },
  { label: "24 ports 10/100", groups: [{ type: "RJ45 100M", count: 24 }] },
];
