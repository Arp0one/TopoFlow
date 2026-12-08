import type { DeviceType } from "./model";

type DeviceProperty =
  | "manufacturer"
  | "model"
  | "serial"
  | "provider"
  | "offer"
  | "os"
  | "address"
  | "siteMembers"
  | "ip"
  | "mac"
  | "vlan"
  | "adminUrl"
  | "location"
  | "site"
  | "rack"
  | "ports"
  | "vmHost"
  | "rackCapacity"
  /** Services and applications shown as badges on the card. */
  | "services"
  /** "Connected over Wi-Fi": a wireless device is not linked on the diagram, it carries a badge. */
  | "wireless"
  /** Transmit power of a Wi-Fi access point, used by the coverage map on floor plans. */
  | "wifiPower"
  /** The type shown by a free object. */
  | "customType"
  /** A camera's field of view on floor plans (direction, angle, range). */
  | "cameraView"
  /** How an access point or a camera is fixed: ceiling or wall (height in 3D, snapping to walls). */
  | "mounting"
  /** Area announced by the maker for an access point (m²), for the coverage map. */
  | "wifiCoverageArea"
  /** Wi-Fi networks broadcast by an access point. */
  | "ssids"
  /** Member of a stack or a high-availability pair. */
  | "redundancy"
  /** How a router or firewall routes: protocol and routes. */
  | "routing"
  /** Whether an Internet box routes (NAT) or is a bridge. */
  | "boxMode"
  /** An Internet box's public address, in place of an IP and interfaces. */
  | "publicIp";

/** Type-specific properties shown in the topology inspector. */
export const deviceProperties: Record<DeviceType, readonly DeviceProperty[]> = {
  firewall: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "rack", "ports", "routing"],
  router: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "rack", "ports", "routing"],
  // Supplied by the operator: the operator and its offer instead of a manufacturer and model;
  // its addresses are interfaces, like a router's.
  // Panels and their inverter: the inverter often reports production over the network.
  solar: ["manufacturer", "model", "serial", "ip", "mac", "adminUrl", "location", "site", "ports"],
  box: ["provider", "offer", "serial", "publicIp", "mac", "adminUrl", "location", "site", "ports", "boxMode"],
  switch: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "rack", "ports"],
  radio: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports"],
  wifi: [
    "manufacturer",
    "model",
    "serial",
    "ip",
    "mac",
    "vlan",
    "adminUrl",
    "location",
    "site",
    "ports",
    "mounting",
    "wifiCoverageArea",
    "wifiPower",
    "ssids",
  ],
  server: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "rack", "ports"],
  hypervisor: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "rack", "ports"],
  vm: ["os", "ip", "mac", "vlan", "adminUrl", "site", "ports", "vmHost"],
  nas: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "rack", "ports"],
  san: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "rack", "ports"],
  computer: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "location", "site", "ports"],
  printer: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports"],
  phone: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports"],
  ups: ["manufacturer", "model", "serial", "ip", "mac", "adminUrl", "location", "site", "rack", "ports"],
  camera: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports", "mounting", "cameraView"],
  access: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports"],
  mobile: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "location", "site"],
  tablet: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "location", "site"],
  // Internet is the same for everyone: the carrier and offer belong to each access link.
  cloud: [],
  saas: ["provider", "offer"],
  // The registrar and DNS host; the expiry date has its own field.
  domain: ["provider", "offer"],
  custom: ["customType", "manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports"],
  site: ["address", "siteMembers"],
  rack: ["location", "site", "rackCapacity"],
  patch: ["manufacturer", "model", "serial", "location", "site", "rack", "ports"],
  iot: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports"],
  media: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports"],
  nvr: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "rack", "ports"],
  evcharger: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports"],
  pbx: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "rack", "ports"],
  alarm: ["manufacturer", "model", "serial", "ip", "mac", "vlan", "adminUrl", "location", "site", "ports"],
  // A person, not a machine: only where they connect from.
  remote: ["ip", "vlan", "location", "site"],
};

/** Devices that run services or applications (a VPN on a firewall, apps on a NAS such as TrueNAS). */
const serviceHosts: readonly DeviceType[] = ["firewall", "router", "box", "switch", "wifi", "server", "hypervisor", "vm", "nas", "san"];

/** Devices that may reach the network over Wi-Fi (a Wi-Fi access point too, as a mesh repeater). */
const wirelessDevices: readonly DeviceType[] = [
  "computer",
  "printer",
  "phone",
  "mobile",
  "tablet",
  "camera",
  "access",
  "nas",
  "server",
  "wifi",
  "iot",
  "media",
  "evcharger",
  "alarm",
];

/** Devices commonly doubled for availability. */
const redundantDevices: readonly DeviceType[] = ["firewall", "router", "switch", "server", "hypervisor", "nas", "san"];

export const hasDeviceProperty = (type: DeviceType, property: DeviceProperty) =>
  property === "redundancy"
    ? redundantDevices.includes(type)
    : property === "services"
      ? serviceHosts.includes(type)
      : property === "wireless"
        ? wirelessDevices.includes(type)
        : deviceProperties[type].includes(property);

/**
 * The address to open for a device's administration, or undefined. Checked here and not only when
 * it is typed: an imported project could hold a `javascript:` link, which must never become clickable.
 */
export function adminLink(device: { adminUrl: string }): string | undefined {
  const url = device.adminUrl.trim();
  return /^https?:\/\/\S+$/i.test(url) ? url : undefined;
}
