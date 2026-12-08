import { formatSubnet, networkOf, parseIPv4, vlanTokens } from "./addressing";
import { linkKind } from "./catalog";
import type { Connection, Device, Project, Vlan } from "./model";

/** VLANs a device carries: its own VLAN field (every interface's, mirrored) plus those of its ports and SSIDs. */
export const deviceVlans = (device: Device) => [
  ...new Set([
    ...vlanTokens(device.vlan),
    ...device.ports.flatMap((port) => vlanTokens(port.vlan)),
    ...(device.ssids ?? []).flatMap((ssid) => vlanTokens(ssid.vlan)),
  ]),
];

const byNumber = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/** The VLANs one end of a link carries: those of its port when the link names one with VLANs, else the device's. */
function endVlans(p: Project, deviceId: string, portId?: string) {
  const device = p.devices.find((item) => item.id === deviceId);
  if (!device) return [];
  const port = portId ? device.ports.find((item) => item.id === portId) : undefined;
  const onPort = port ? vlanTokens(port.vlan) : [];
  return onPort.length ? onPort : deviceVlans(device);
}

/**
 * The VLANs a logical link carries: those both its ends have. Only a plain link has VLANs: not a
 * VPN, an Internet access or a link to an online service.
 */
export const carriesVlans = (p: Project, c: Connection) => linkKind(p.devices, c) === "plain" && c.type !== "VPN site-à-site";

export function linkVlans(p: Project, c: Connection): string[] {
  if (!carriesVlans(p, c)) return [];
  const target = new Set(endVlans(p, c.target, c.targetPort));
  return endVlans(p, c.source, c.sourcePort)
    .filter((vlan) => target.has(vlan))
    .sort(byNumber);
}

/**
 * Trunk or access: as set on the link, else a trunk when it carries several VLANs, access when
 * one, nothing when none is known.
 */
export function linkVlanMode(p: Project, c: Connection): "trunk" | "access" | undefined {
  if (!carriesVlans(p, c)) return undefined;
  if (c.vlanMode) return c.vlanMode;
  const vlans = linkVlans(p, c);
  return vlans.length > 1 ? "trunk" : vlans.length === 1 ? "access" : undefined;
}

/** A row of the project's VLAN list: the declared VLANs and those found on devices, by number. */
type VlanRow = Vlan & { declared: boolean; devices: number };

export function projectVlans(p: Project): VlanRow[] {
  const used = new Map<number, number>();
  for (const device of p.devices)
    for (const token of deviceVlans(device)) {
      const number = Number(token);
      if (Number.isInteger(number) && number >= 1 && number <= 4094) used.set(number, (used.get(number) ?? 0) + 1);
    }
  const declared = new Map(p.vlans.map((vlan) => [vlan.number, vlan]));
  return [...new Set([...declared.keys(), ...used.keys()])]
    .sort((a, b) => a - b)
    .map((number) => ({
      ...(declared.get(number) ?? { number, name: "", network: "" }),
      declared: declared.has(number),
      devices: used.get(number) ?? 0,
    }));
}

/**
 * Adds a VLAN to the list or changes one of its fields. The list is the addressing plan's: a VLAN
 * stays in it, even emptied, until it is removed (`removeVlan`).
 */
export function setVlan(p: Project, number: number, patch: Partial<Omit<Vlan, "number">>): Project {
  const current = p.vlans.find((vlan) => vlan.number === number) ?? { number, name: "", network: "" };
  const others = p.vlans.filter((vlan) => vlan.number !== number);
  const vlans = [...others, { ...current, ...patch }];
  return { ...p, vlans: vlans.sort((a, b) => a.number - b.number) };
}

export const removeVlan = (p: Project, number: number): Project => ({ ...p, vlans: p.vlans.filter((vlan) => vlan.number !== number) });

/** Reads a VLAN number typed by hand: 1 to 4094, "VLAN 10" accepted. */
export function parseVlanNumber(value: string): number | undefined {
  const text = value.replace(/^\s*vlan\s*/i, "").trim();
  if (!/^\d{1,4}$/.test(text)) return undefined;
  const number = Number(text);
  return number >= 1 && number <= 4094 ? number : undefined;
}

/** Reads a network "192.168.10.0/24" (a host address is brought back to its network); "" clears it. */
export function parseVlanNetwork(value: string): string | undefined {
  const text = value.trim();
  if (!text) return "";
  const match = /^(\d{1,3}(?:\.\d{1,3}){3})\s*\/\s*(\d{1,2})$/.exec(text);
  const ip = match ? parseIPv4(match[1]) : undefined;
  const prefix = match ? Number(match[2]) : NaN;
  if (ip === undefined || !(prefix >= 1 && prefix <= 32)) return undefined;
  return formatSubnet(networkOf(ip, prefix), prefix);
}

/** "10 · Administration · 192.168.10.0/24", the parts given. */
export const vlanCaption = (vlan: Pick<Vlan, "number" | "name" | "network">) =>
  [String(vlan.number), vlan.name.trim(), vlan.network].filter(Boolean).join(" · ");
