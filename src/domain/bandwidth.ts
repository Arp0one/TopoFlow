import type { Connection, Device, Port, Project } from "./model";

/** Usual speed of each port kind, in Mbit/s; a virtual port has none. */
const portMbps: Record<Port["type"], number | undefined> = {
  "RJ45 100M": 100,
  RJ45: 1000,
  SFP: 1000,
  "RJ45 2.5G": 2500,
  "RJ45 5G": 5000,
  "RJ45 mGig": 10000,
  "RJ45 10G": 10000,
  "SFP+": 10000,
  "Mini-SAS HD": 12000,
  SFP28: 25000,
  "QSFP+": 40000,
  Virtuel: undefined,
};

/** A typed bandwidth in Mbit/s ("1 Gbit/s", "10G", "500 Mb/s"), or undefined when it cannot be read. */
export function parseBandwidth(text: string | undefined): number | undefined {
  const match = text?.trim().match(/^([\d.,]+)\s*([gmt])/i);
  if (!match) return undefined;
  const value = Number(match[1].replace(",", "."));
  if (!Number.isFinite(value)) return undefined;
  return value * { m: 1, g: 1000, t: 1000000 }[match[2].toLowerCase() as "m" | "g" | "t"];
}

/** What one end of a cable can carry: its port, or the fastest of the device when none is chosen. */
function endLimit(device: Device, portId?: string) {
  const speeds = device.ports.filter((port) => !portId || port.id === portId).flatMap((port) => portMbps[port.type] ?? []);
  return speeds.length ? Math.max(...speeds) : undefined;
}

/**
 * The end of a cable whose ports cannot reach its typed bandwidth, or undefined. Cables of a same
 * aggregate between the same devices add up.
 */
export function bandwidthIssue(p: Project, cable: Connection) {
  const wanted = parseBandwidth(cable.bandwidth);
  if (wanted === undefined) return undefined;
  const members = cable.aggregate?.trim()
    ? p.connections.filter(
        (other) => other.aggregate?.trim() === cable.aggregate?.trim() && other.source === cable.source && other.target === cable.target,
      ).length
    : 1;
  for (const [id, port] of [
    [cable.source, cable.sourcePort],
    [cable.target, cable.targetPort],
  ] as const) {
    const device = p.devices.find((item) => item.id === id);
    const limit = device && endLimit(device, port);
    if (device && limit !== undefined && wanted > limit * members) return { device, limitMbps: limit * members };
  }
  return undefined;
}
