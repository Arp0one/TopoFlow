import { formatSubnet, networkOf, parseIPv4, parseMask, vlanTokens } from "./addressing";
import type { Connection, Device, DeviceInterface, DeviceType, Project } from "./model";

/** Firewalls, routers and Internet boxes have several interfaces (WAN, LAN, one per VLAN…) instead of one IP. */
export const hasInterfaces = (type: DeviceType) => type === "firewall" || type === "router";

/**
 * Interfaces of a firewall or router. A device with none stored: its ip / mask / vlan, if
 * any, stand for a single primary "LAN" interface.
 */
export function deviceInterfaces(d: Pick<Device, "interfaces" | "ip" | "mask" | "vlan" | "ipv6">): DeviceInterface[] {
  if (d.interfaces) return d.interfaces;
  if (!d.ip.trim() && !d.mask.trim() && !d.vlan.trim() && !d.ipv6?.trim()) return [];
  return [{ id: "lan", name: "LAN", ip: d.ip, mask: d.mask, vlan: d.vlan, ipv6: d.ipv6, primary: true }];
}

/** The interface shown on the card: the one marked primary, else the first. */
export const primaryInterface = (list: DeviceInterface[]) => list.find((item) => item.primary) ?? list[0];

/**
 * Patch storing a device's interfaces. Its ip / mask mirror the primary interface and its vlan
 * lists every interface's VLAN, so search, VLAN filters and exports keep working unchanged.
 */
export function interfacesPatch(list: DeviceInterface[]): Pick<Device, "interfaces" | "ip" | "mask" | "vlan" | "ipv6"> {
  const main = primaryInterface(list);
  const vlans = [...new Set(list.flatMap((item) => vlanTokens(item.vlan)))];
  return { interfaces: list, ip: main?.ip ?? "", mask: main?.mask ?? "", vlan: vlans.join(", "), ipv6: main?.ipv6 };
}

/** How a router or firewall learns its routes (to translate with t). */
export const routingLabels: Record<NonNullable<Device["routing"]>, string> = { static: "Statique", ospf: "OSPF", bgp: "BGP", rip: "RIP" };
/** Short names of an Internet box's modes, on its card (to translate with t). */
export const boxModeLabels: Record<NonNullable<Device["boxMode"]>, string> = { nat: "NAT", bridge: "Bridge" };

/**
 * Bottom-right of a card, what the logical view says of a device beside its address: how a
 * router routes, otherwise its VLANs, otherwise its model (a
 * box's mode is a flag on its top edge instead, so its model shows).
 */
export function cardMetric(d: Device): string {
  if (d.type === "router" && d.routing) return routingLabels[d.routing];
  return d.vlan ? `VLAN ${d.vlan}` : d.model.trim();
}

/** Devices that route between networks: a link between two of them is a network of its own. */
const routes = (type: DeviceType) => hasInterfaces(type);

type Address = { name?: string; ip: number; prefix?: number };

/** A device's IPv4 addresses, each with its interface name when interfaces are stored (not the "LAN" stand-in of a single IP). */
function addressesOf(d: Device): Address[] {
  return deviceInterfaces(d).flatMap((item) => {
    const ip = parseIPv4(item.ip);
    const prefix = item.mask.trim() ? parseMask(item.mask) : undefined;
    return ip === undefined ? [] : [{ name: d.interfaces ? item.name.trim() || undefined : undefined, ip, prefix }];
  });
}

/** The network two devices share, and the address each one has in it. A missing mask takes the other's. */
function sharedNetwork(a: Device, b: Device) {
  for (const x of addressesOf(a))
    for (const y of addressesOf(b)) {
      const prefix = x.prefix ?? y.prefix;
      if (prefix === undefined || (x.prefix !== undefined && y.prefix !== undefined && x.prefix !== y.prefix)) continue;
      if (networkOf(x.ip, prefix) === networkOf(y.ip, prefix)) return { subnet: formatSubnet(networkOf(x.ip, prefix), prefix), prefix, a: x, b: y };
    }
  return undefined;
}

const ends = (p: Project, c: Pick<Connection, "source" | "target">) =>
  [p.devices.find((d) => d.id === c.source), p.devices.find((d) => d.id === c.target)] as const;

/** The network written on a link between two routing devices ("10.0.0.0/30"), when their addresses share one. */
export function linkSubnet(p: Project, c: Pick<Connection, "source" | "target">): string | undefined {
  const [a, b] = ends(p, c);
  if (!a || !b || !routes(a.type) || !routes(b.type)) return undefined;
  return sharedNetwork(a, b)?.subnet;
}

/** The host part of an address, as network diagrams write it: ".1" in a /24 or smaller network. */
const hostPart = (ip: number, prefix: number) => (prefix >= 24 ? `.${ip & 255}` : [24, 16, 8, 0].map((shift) => (ip >>> shift) & 255).join("."));

/**
 * What each end of a link says when interfaces are shown: the interface and the address in the
 * network the two devices share ("WAN .2"). Nothing for an end without one.
 */
export function interfaceEnds(p: Project, c: Pick<Connection, "source" | "target">): { source?: string; target?: string } {
  const [a, b] = ends(p, c);
  const shared = a && b && sharedNetwork(a, b);
  if (!shared) return {};
  const text = (end: Address) => [end.name, hostPart(end.ip, shared.prefix)].filter(Boolean).join(" ");
  return { source: text(shared.a), target: text(shared.b) };
}
