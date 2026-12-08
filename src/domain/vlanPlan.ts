import { analyzeAddressing, formatIPv4, formatSubnet, networkOf, parseIPv4, parseMask, vlanTokens, type AddressIssue } from "./addressing";
import { hasInterfaces } from "./interfaces";
import { uid, type AddressEntry, type Device, type DeviceType, type Project, type Vlan } from "./model";
import { rackPlacement } from "./racks";
import { deviceVlans } from "./vlans";

/**
 * The addressing plan: its own lines (`project.addressing`) and VLANs (`project.vlans`),
 * independent of the diagram, which an import copies from. Filed by VLAN: an overview of the
 * VLANs, one sheet per VLAN (subnet, gateway, DNS, DHCP range, the hosts in it) and the hosts in
 * no VLAN. Pure: shared by the addressing workspace and its Excel export.
 */

/** What a network gives: its mask, first and last host, broadcast and host count. */
type SubnetFacts = { network: string; prefix: number; mask: string; first: string; last: string; broadcast: string; hosts: number };

/** Reads "192.168.10.0/24"; /31 and /32 have no broadcast of their own (RFC 3021). */
export function subnetFacts(value: string): SubnetFacts | undefined {
  const match = /^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/.exec(value.trim());
  const ip = match ? parseIPv4(match[1]) : undefined;
  const prefix = match ? Number(match[2]) : NaN;
  if (ip === undefined || !(prefix >= 1 && prefix <= 32)) return undefined;
  const size = 2 ** (32 - prefix);
  const network = Math.floor(ip / size) * size;
  const broadcast = network + size - 1;
  const mask = prefix === 32 ? 2 ** 32 - 1 : 2 ** 32 - size;
  const small = prefix >= 31;
  return {
    network: formatIPv4(network),
    prefix,
    mask: formatIPv4(mask),
    first: formatIPv4(small ? network : network + 1),
    last: formatIPv4(small ? broadcast : broadcast - 1),
    broadcast: small ? "" : formatIPv4(broadcast),
    hosts: small ? size : size - 2,
  };
}

/** Addresses from `start` to `end` included; undefined when either is not an IPv4 address or they are reversed. */
export function rangeSize(start?: string, end?: string): number | undefined {
  const from = start ? parseIPv4(start) : undefined;
  const to = end ? parseIPv4(end) : undefined;
  if (from === undefined || to === undefined || to < from) return undefined;
  return to - from + 1;
}

/** A line of the plan, read: its address as a number, its prefix, and what is wrong with it. */
export type PlanHost = { entry: AddressEntry; ip?: number; prefix?: number; issues: AddressIssue[] };

export type VlanSheet = {
  vlan: Vlan;
  facts?: SubnetFacts;
  /** The gateway given on the VLAN, else the address a router or firewall has in it. */
  gateway: string;
  gatewayFound: boolean;
  dhcp?: { start: string; end: string; count?: number };
  hosts: PlanHost[];
};

const inNetwork = (ip: number, facts: SubnetFacts) => {
  const network = parseIPv4(facts.network)!;
  return ip >= network && ip < network + 2 ** (32 - facts.prefix);
};

/** The VLAN a line is in: the one it names, else the one whose network holds its address. */
const vlanOf = (entry: AddressEntry, ip: number | undefined, vlans: { vlan: Vlan; facts?: SubnetFacts }[]) =>
  entry.vlan !== undefined
    ? vlans.find(({ vlan }) => vlan.number === entry.vlan)
    : ip === undefined
      ? undefined
      : vlans.find(({ facts }) => facts && inNetwork(ip, facts));

/** Reads every line and checks it: address and mask well formed, no address twice, inside its VLAN's network. */
function readEntries(project: Project, vlans: { vlan: Vlan; facts?: SubnetFacts }[]): PlanHost[] {
  const hosts = project.addressing.map((entry): PlanHost => {
    const issues: AddressIssue[] = [];
    const ip = entry.ip.trim() ? parseIPv4(entry.ip) : undefined;
    if (entry.ip.trim() && ip === undefined) issues.push({ kind: "invalid-ip" });
    const prefix = entry.mask.trim() ? parseMask(entry.mask) : undefined;
    if (entry.mask.trim() && prefix === undefined) issues.push({ kind: "invalid-mask" });
    return { entry, ip, prefix, issues };
  });
  const byIp = new Map<number, PlanHost[]>();
  for (const host of hosts) if (host.ip !== undefined) byIp.set(host.ip, [...(byIp.get(host.ip) ?? []), host]);
  for (const group of byIp.values())
    if (group.length > 1)
      for (const host of group)
        host.issues.push({
          kind: "duplicate",
          others: group.filter((other) => other !== host).map((other) => other.entry.hostname || other.entry.ip),
        });
  for (const host of hosts) {
    const home = vlanOf(host.entry, host.ip, vlans);
    if (host.ip !== undefined && home?.facts && !inNetwork(host.ip, home.facts))
      host.issues.push({ kind: "outside", subnet: home.vlan.network, vlan: String(home.vlan.number) });
  }
  return hosts;
}

export function vlanPlan(project: Project): { sheets: VlanSheet[]; outside: PlanHost[]; all: PlanHost[] } {
  const vlans = [...project.vlans].sort((a, b) => a.number - b.number).map((vlan) => ({ vlan, facts: subnetFacts(vlan.network) }));
  const all = readEntries(project, vlans);
  const members = new Map<number, PlanHost[]>(vlans.map(({ vlan }) => [vlan.number, []]));
  const outside: PlanHost[] = [];
  for (const host of all) {
    const home = vlanOf(host.entry, host.ip, vlans);
    (home ? members.get(home.vlan.number)! : outside).push(host);
  }
  const byIp = (a: PlanHost, b: PlanHost) => (a.ip ?? Infinity) - (b.ip ?? Infinity);
  const sheets = vlans.map(({ vlan, facts }): VlanSheet => {
    const hosts = members.get(vlan.number)!.sort(byIp);
    const router = hosts.find((host) => host.entry.deviceType && hasInterfaces(host.entry.deviceType) && host.ip !== undefined);
    const given = vlan.gateway?.trim() ?? "";
    const start = vlan.dhcpStart?.trim() ?? "";
    const end = vlan.dhcpEnd?.trim() ?? "";
    return {
      vlan,
      facts,
      gateway: given || (router ? formatIPv4(router.ip!) : ""),
      gatewayFound: !given && !!router,
      dhcp: start || end ? { start, end, count: rangeSize(start, end) } : undefined,
      hosts,
    };
  });
  return { sheets, outside: outside.sort(byIp), all };
}

/** A line's DNS servers: its own, else its VLAN's. */
export const hostDns = (entry: AddressEntry, sheet?: VlanSheet) => ({
  dns1: entry.dns1?.trim() || sheet?.vlan.dns1?.trim() || "",
  dns2: entry.dns2?.trim() || sheet?.vlan.dns2?.trim() || "",
});

/** Where a device stands: its site, and its rack and units when mounted. */
function hostLocation(project: Project, device: Device) {
  const site = project.devices.find((item) => item.id === device.siteId)?.name;
  const placement = rackPlacement(project, device.id);
  const rack = placement && project.devices.find((item) => item.id === placement.rackId)?.name;
  const units = placement && (placement.height > 1 ? `U${placement.start}–U${placement.start + placement.height - 1}` : `U${placement.start}`);
  return [site, rack && `${rack} ${units}`].filter(Boolean).join(" · ");
}

/** A new empty line, in `vlan` when given (added from that VLAN's page). */
export const newAddressEntry = (vlan?: number): AddressEntry => ({
  id: uid(),
  hostname: "",
  description: "",
  type: "",
  ip: "",
  mask: "",
  mac: "",
  location: "",
  ...(vlan !== undefined ? { vlan } : {}),
});

export const addAddressEntry = (project: Project, entry: AddressEntry): Project => ({
  ...project,
  addressing: [...project.addressing, entry].slice(0, 5000),
});

export const updateAddressEntry = (project: Project, id: string, patch: Partial<AddressEntry>): Project => ({
  ...project,
  addressing: project.addressing.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
});

export const removeAddressEntry = (project: Project, id: string): Project => ({
  ...project,
  addressing: project.addressing.filter((entry) => entry.id !== id),
});

/** Adds a VLAN to the plan's list (kept even with no name: it was asked for). */
const addVlan = (project: Project, vlan: Vlan): Project =>
  project.vlans.some((item) => item.number === vlan.number)
    ? project
    : { ...project, vlans: [...project.vlans, vlan].sort((a, b) => a.number - b.number) };

/**
 * Copies the diagram's addressed devices into the plan: one line per device with an address (per
 * interface of a firewall or router), and the VLANs they carry with the network most of their
 * lines are in and the SSIDs of their access points. Lines already imported from the same device
 * are not copied again and are counted as duplicates; nothing in the plan is overwritten.
 */
export function importAddressing(project: Project, typeLabel: (device: Device) => string): { project: Project; added: number; duplicates: number } {
  const known = new Set(project.addressing.map((entry) => `${entry.sourceDeviceId ?? ""}\u0000${entry.sourceInterfaceId ?? ""}`));
  let duplicates = 0;
  const lines: AddressEntry[] = [];
  for (const row of analyzeAddressing(project)) {
    if (row.ip === undefined) continue;
    const { device, iface } = row;
    if (known.has(`${device.id}\u0000${iface?.id ?? ""}`)) {
      duplicates++;
      continue;
    }
    const address = iface ?? device;
    const named = vlanTokens(address.vlan)
      .map(Number)
      .filter((number) => Number.isInteger(number) && number >= 1 && number <= 4094);
    lines.push({
      ...newAddressEntry(named.length === 1 ? named[0] : undefined),
      hostname: (iface ? `${device.name} · ${iface.name}` : device.name).slice(0, 160),
      description: device.description.slice(0, 200),
      type: typeLabel(device).slice(0, 60),
      deviceType: device.type as DeviceType,
      ip: formatIPv4(row.ip),
      mask: row.prefix !== undefined ? `/${row.prefix}` : "",
      // The MAC belongs to the device: on its first line only.
      mac: !iface || iface.primary || !hasInterfaces(device.type) ? device.mac : "",
      location: hostLocation(project, device).slice(0, 160),
      sourceDeviceId: device.id,
      ...(iface ? { sourceInterfaceId: iface.id } : {}),
    });
  }
  let next = { ...project, addressing: [...project.addressing, ...lines].slice(0, 5000) };
  // The VLANs carried on the diagram, with the network most of their lines are in.
  const numbers = new Set(
    project.devices
      .flatMap(deviceVlans)
      .map(Number)
      .filter((number) => Number.isInteger(number) && number >= 1 && number <= 4094),
  );
  for (const number of [...numbers].sort((a, b) => a - b)) {
    const counts = new Map<string, number>();
    for (const line of next.addressing) {
      const ip = parseIPv4(line.ip);
      const prefix = line.mask ? parseMask(line.mask) : undefined;
      if (line.vlan !== number || ip === undefined || prefix === undefined) continue;
      const network = formatSubnet(networkOf(ip, prefix), prefix);
      counts.set(network, (counts.get(network) ?? 0) + 1);
    }
    const network = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
    const ssid = [
      ...new Set(
        project.devices.flatMap((device) =>
          (device.ssids ?? []).filter((item) => vlanTokens(item.vlan).map(Number).includes(number)).map((item) => item.name),
        ),
      ),
    ].join(", ");
    const current = next.vlans.find((vlan) => vlan.number === number);
    // A VLAN already in the plan keeps what it has; only its empty network and SSIDs are filled.
    next = current
      ? {
          ...next,
          vlans: next.vlans.map((vlan) =>
            vlan === current ? { ...vlan, network: vlan.network || network, ...(!vlan.ssid?.trim() && ssid ? { ssid } : {}) } : vlan,
          ),
        }
      : addVlan(next, { number, name: "", network, ...(ssid ? { ssid } : {}) });
  }
  return { project: next, added: lines.length, duplicates };
}
