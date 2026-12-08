import { hasDeviceProperty } from "./deviceProperties";
import { deviceInterfaces, hasInterfaces } from "./interfaces";
import type { Device, DeviceInterface, Project } from "./model";

/** IPv4 addressing checks for the addressing table. Pure: no DOM, no UI. */

export function parseIPv4(value: string): number | undefined {
  const parts = value.trim().split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return undefined;
  const bytes = parts.map(Number);
  if (bytes.some((byte) => byte > 255)) return undefined;
  return ((bytes[0] << 24) >>> 0) + (bytes[1] << 16) + (bytes[2] << 8) + bytes[3];
}

/**
 * An IPv6 address, with an optional "/prefix", in one comparable form (lowercase, no compression,
 * no leading zeros); undefined when it is not valid. Accepts the "::" shorthand.
 */
export function parseIPv6(value: string): string | undefined {
  const [address, prefix, extra] = value.trim().split("/");
  if (extra !== undefined || (prefix !== undefined && !(/^\d{1,3}$/.test(prefix) && Number(prefix) <= 128))) return undefined;
  const sides = address.split("::");
  if (sides.length > 2) return undefined;
  const groups = (side: string) => (side ? side.split(":") : []);
  const head = groups(sides[0]);
  const tail = sides.length === 2 ? groups(sides[1]) : [];
  const missing = 8 - head.length - tail.length;
  if (sides.length === 2 ? missing < 1 : missing !== 0) return undefined;
  const all = [...head, ...Array<string>(missing).fill("0"), ...tail];
  if (!all.every((group) => /^[0-9a-f]{1,4}$/i.test(group))) return undefined;
  return all.map((group) => parseInt(group, 16).toString(16)).join(":");
}

export const formatIPv4 = (value: number) => [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join(".");

/** Accepts "255.255.255.0", "/24" or "24"; returns the prefix length. */
export function parseMask(value: string): number | undefined {
  const text = value.trim().replace(/^\//, "");
  if (/^\d{1,2}$/.test(text)) {
    const prefix = Number(text);
    return prefix <= 32 ? prefix : undefined;
  }
  const mask = parseIPv4(text);
  if (mask === undefined) return undefined;
  const prefix = 32 - Math.log2((~mask >>> 0) + 1 || 2 ** 32);
  return Number.isInteger(prefix) ? prefix : undefined;
}

const maskOf = (prefix: number) => (prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0);
export const networkOf = (ip: number, prefix: number) => (ip & maskOf(prefix)) >>> 0;
export const formatSubnet = (network: number, prefix: number) => `${formatIPv4(network)}/${prefix}`;

/** One "IP / mask" value as shown in the inspector and the addressing table: "192.168.1.1/24". */
export function formatIpMask(ip: string, mask: string) {
  const prefix = mask.trim() ? parseMask(mask) : undefined;
  if (!ip.trim()) return "";
  // A mask that is not a valid netmask is kept visible rather than silently dropped.
  return prefix !== undefined ? `${ip.trim()}/${prefix}` : mask.trim() ? `${ip.trim()} ${mask.trim()}` : ip.trim();
}

/**
 * Reads "192.168.1.1/24" (prefix optional). Returns the IP and the mask in "/24" form, or
 * undefined when the format is wrong. An empty value clears both.
 */
export function parseIpMask(value: string): { ip: string; mask: string } | undefined {
  const text = value.trim();
  if (!text) return { ip: "", mask: "" };
  const match = /^(\d{1,3}(?:\.\d{1,3}){3})\s*(?:\/\s*(\d{1,2}))?$/.exec(text);
  if (!match || parseIPv4(match[1]) === undefined) return undefined;
  if (match[2] !== undefined && Number(match[2]) > 32) return undefined;
  return { ip: match[1], mask: match[2] !== undefined ? `/${Number(match[2])}` : "" };
}

/** "10, 20 / 30" or "VLAN 10" → ["10", "20", "30"]; non-numeric names are kept as written. */
export function vlanTokens(value: string): string[] {
  return value
    .split(/[,;/\s]+/)
    .map((token) => token.replace(/^vlan/i, "").trim())
    .filter(Boolean);
}

export type AddressIssue =
  | { kind: "invalid-ip" }
  | { kind: "invalid-mask" }
  | { kind: "invalid-ipv6" }
  | { kind: "duplicate"; others: string[] }
  | { kind: "outside"; subnet: string; vlan: string };

type AddressRow = {
  device: Device;
  /** One row per interface of a firewall or router; absent for single-address devices. */
  iface?: DeviceInterface;
  ip?: number;
  prefix?: number;
  /** Comparable form of its IPv6 address. */
  ipv6?: string;
  issues: AddressIssue[];
};

/** An "ip" field may carry its own CIDR suffix ("192.168.1.10/24"). */
function readAddress(device: Pick<Device, "ip" | "mask">) {
  const [address, cidr] = device.ip.split("/");
  const ip = address.trim() ? parseIPv4(address) : undefined;
  const maskText = device.mask.trim() || (cidr ? `/${cidr}` : "");
  const prefix = maskText ? parseMask(maskText) : undefined;
  return {
    ip,
    prefix,
    invalidIp: !!address.trim() && ip === undefined,
    invalidMask: !!maskText && prefix === undefined,
  };
}

const addressableDevices = (project: Project) => project.devices.filter((device) => hasDeviceProperty(device.type, "ip"));

/**
 * Duplicates are exact matches, in IPv4 or IPv6. A VLAN's reference subnet is the most common network
 * among its devices that declare a mask, site by site (VLAN numbers and untagged networks are
 * local to a site: Lyon's WAN is not on Paris's); devices of that VLAN outside it are flagged.
 */
export function analyzeAddressing(project: Project): AddressRow[] {
  // A firewall or router contributes one row per interface (one per gateway of its VLANs).
  const rows: AddressRow[] = addressableDevices(project).flatMap((device) => {
    const interfaces = hasInterfaces(device.type) ? deviceInterfaces(device) : [];
    const entries: { address: Pick<Device, "ip" | "mask" | "vlan" | "ipv6">; iface?: DeviceInterface }[] = interfaces.length
      ? interfaces.map((iface) => ({ address: iface, iface }))
      : [{ address: device }];
    return entries.map(({ address, iface }) => {
      const read = readAddress(address);
      const issues: AddressIssue[] = [];
      if (read.invalidIp) issues.push({ kind: "invalid-ip" });
      if (read.invalidMask) issues.push({ kind: "invalid-mask" });
      const ipv6 = address.ipv6?.trim() ? parseIPv6(address.ipv6) : undefined;
      if (address.ipv6?.trim() && !ipv6) issues.push({ kind: "invalid-ipv6" });
      return { device, iface, ip: read.ip, prefix: read.prefix, ipv6, issues };
    });
  });

  const byAddress = new Map<string, AddressRow[]>();
  const note = (key: string, row: AddressRow) => byAddress.set(key, [...(byAddress.get(key) ?? []), row]);
  for (const row of rows) {
    if (row.ip !== undefined) note(String(row.ip), row);
    if (row.ipv6) note(row.ipv6, row);
  }
  for (const group of byAddress.values())
    if (group.length > 1)
      for (const row of group)
        row.issues.push({
          kind: "duplicate",
          others: group
            .filter((other) => other !== row)
            .map((other) => (other.iface ? `${other.device.name} · ${other.iface.name}` : other.device.name)),
        });

  const byVlan = new Map<string, { vlan: string; rows: AddressRow[] }>();
  for (const row of rows) {
    if (row.ip === undefined) continue;
    const vlan = vlanTokens((row.iface ?? row.device).vlan)[0] ?? "";
    const key = `${row.device.siteId ?? ""}\u0000${vlan}`;
    const entry = byVlan.get(key) ?? { vlan, rows: [] };
    entry.rows.push(row);
    byVlan.set(key, entry);
  }
  for (const { vlan, rows: group } of byVlan.values()) {
    const counts = new Map<string, { network: number; prefix: number; count: number }>();
    for (const row of group) {
      if (row.prefix === undefined) continue;
      const network = networkOf(row.ip!, row.prefix);
      const key = formatSubnet(network, row.prefix);
      const entry = counts.get(key) ?? { network, prefix: row.prefix, count: 0 };
      entry.count++;
      counts.set(key, entry);
    }
    const reference = [...counts.values()].sort((a, b) => b.count - a.count)[0];
    if (!reference) continue;
    for (const row of group) {
      const prefix = row.prefix ?? reference.prefix;
      if (prefix === reference.prefix && networkOf(row.ip!, prefix) === reference.network) continue;
      row.issues.push({
        kind: "outside",
        subnet: formatSubnet(reference.network, reference.prefix),
        vlan,
      });
    }
  }
  return rows;
}

/** The address a card shows: an Internet box's public one, any other device's IP / mask. */
export const cardAddress = (d: Pick<Device, "type" | "ip" | "mask" | "publicIp">) =>
  d.type === "box" ? (d.publicIp ?? "").trim() : formatIpMask(d.ip, d.mask);
