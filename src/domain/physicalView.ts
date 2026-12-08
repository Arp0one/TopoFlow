import { cableShortLabel } from "./cables";
import { cableColors, linkKind } from "./catalog";
import { topologyProjection } from "./hypervisors";
import type { Connection, Device, PhysicalLink, Project } from "./model";
import { physicalLayout, roomOf, siteOf } from "./physicalLayout";
import { cabledTogether } from "./physicalLinks";
import { portLabel, portNumber } from "./ports";
import { rackPlacement } from "./racks";

/** Which view of the diagram is shown. */
export type TopologyLayer = "logical" | "physical";

/** Not equipment standing on a site: racks and sites are frames there, the rest has no cable. */
const notOnSite = new Set<Device["type"]>(["saas", "domain", "site", "vm", "rack"]);
/** From this many cables of a kind between two devices, the diagram draws them as one line. */
const BUNDLE_MIN = 3;
const CABLE_WIDTH = 2;
const BUNDLE_WIDTH = 4;
const NO_CABLE_COLOR = "#94a3b8";
/** Logical links that need no cable: a VPN goes through Internet, a radio link through the air. */
const notCabled = new Set<Connection["type"]>(["VPN site-à-site", "Liaison radio"]);

const portOf = (devices: Device[], deviceId: string, portId: string) => {
  const device = devices.find((item) => item.id === deviceId);
  return device ? portNumber(device, portId) : "?";
};

/** A port as written on a cable: its interface name when it has one ("Gi0/24"), else its number. */
const portName = (devices: Device[], deviceId: string, portId: string) => {
  const port = devices.find((item) => item.id === deviceId)?.ports.find((item) => item.id === portId);
  return (port && portLabel(port)) || String(portOf(devices, deviceId, portId));
};

/** Port numbers as they read best: "1–12", or "1, 3, 7" when they do not follow each other. */
function portList(ports: string[]) {
  const numbers = ports.map(Number).sort((a, b) => a - b);
  const follow = numbers.every((value, index) => Number.isInteger(value) && (!index || value === numbers[index - 1] + 1));
  return follow ? `${numbers[0]}–${numbers[numbers.length - 1]}` : ports.join(", ");
}

/** Turns the French words of a generated label into the interface language (`t`); the default keeps them. */
export type Translate = (text: string) => string;
const keep: Translate = (text) => text;

function cableOf(link: PhysicalLink, devices: Device[], translate: Translate): Connection {
  const end = (deviceId: string, portId: string) => portName(devices, deviceId, portId);
  return {
    id: link.id,
    source: link.sourceDeviceId,
    target: link.targetDeviceId,
    sourcePort: link.sourcePortId,
    targetPort: link.targetPortId,
    sourceSide: "bottom",
    targetSide: "top",
    type: link.cableType,
    label: `${translate(cableShortLabel(link.cableType))} · ${end(link.sourceDeviceId, link.sourcePortId)} ↔ ${end(link.targetDeviceId, link.targetPortId)}`,
    color: cableColors[link.cableType],
    width: CABLE_WIDTH,
    dashed: false,
  };
}

/** The lines of the cables: one each, except for many of a kind between two devices, drawn as one. */
function cableLines(links: PhysicalLink[], devices: Device[], translate: Translate): Connection[] {
  const groups = new Map<string, PhysicalLink[]>();
  for (const link of links) {
    const key = [[link.sourceDeviceId, link.targetDeviceId].sort().join("|"), link.cableType, !!(link.sourceRear || link.targetRear)].join("|");
    groups.set(key, [...(groups.get(key) ?? []), link]);
  }
  return [...groups.values()].flatMap((group) => {
    if (group.length < BUNDLE_MIN) return group.map((link) => cableOf(link, devices, translate));
    const [first] = group;
    const ports = (deviceId: string) =>
      group.map((link) =>
        link.sourceDeviceId === deviceId ? portOf(devices, deviceId, link.sourcePortId) : portOf(devices, deviceId, link.targetPortId),
      );
    return [
      {
        ...cableOf(first, devices, translate),
        label: `${translate(cableShortLabel(first.cableType))} · ${portList(ports(first.sourceDeviceId).map(String))} ↔ ${portList(ports(first.targetDeviceId).map(String))}`,
        width: BUNDLE_WIDTH,
      },
    ];
  });
}

/** Whether a device or zone of the project stands in a view of the diagram (zones only in the logical one). */
export function shownInView(p: Project, id: string, layer: TopologyLayer) {
  const device = p.devices.find((item) => item.id === id);
  if (!device) return layer === "logical" && p.containers.some((zone) => zone.id === id);
  return layer === "physical" ? !notOnSite.has(device.type) : topologyProjection(p).devices.some((item) => item.id === id);
}

/**
 * A device as the physical view shows it: what it is and where it stands, without what belongs to
 * the logical view (addresses, VLANs, services). The cards and the SVG export read these fields.
 */
function physicalCard(p: Project, device: Device): Device {
  const placement = rackPlacement(p, device.id);
  const units = placement && (placement.height > 1 ? `U${placement.start}–${placement.start + placement.height - 1}` : `U${placement.start}`);
  const place = units ?? roomOf(p, device);
  return {
    ...device,
    ip: "",
    mask: "",
    ipv6: undefined,
    publicIp: undefined,
    vlan: "",
    interfaces: undefined,
    services: undefined,
    routing: undefined,
    routes: undefined,
    boxMode: undefined,
    description: "",
    location: place || device.model,
    model: place ? device.model : "",
  };
}

/**
 * The diagram as cabled: the equipment placed by site, room and rack, patch panels included, with
 * one line per cable of `project.physicalLinks`, named after its ports. `onlySite` keeps one site.
 * Wired links of the logical view with no cable behind them show as faint lines, marked with
 * `noCable`: the documentation is incomplete there.
 */
export function physicalProjection(
  p: Project,
  onlySite = "",
  translate: Translate = keep,
): Omit<Project, "connections"> & { connections: (Connection & { noCable?: boolean })[] } {
  const base = topologyProjection(p);
  // Laid out with every site, so that one shown alone keeps its place; Internet stays.
  const all = p.devices.filter((device) => !notOnSite.has(device.type)).map((device) => physicalCard(p, device));
  const devices = all.filter((device) => !onlySite || device.type === "cloud" || siteOf(p, device) === onlySite);
  const ids = new Set(devices.map((device) => device.id));
  const cables = p.physicalLinks.filter((link) => ids.has(link.sourceDeviceId) && ids.has(link.targetDeviceId));
  const missing = base.connections
    .filter((c) => linkKind(p.devices, c) === "plain" && !notCabled.has(c.type) && ids.has(c.source) && ids.has(c.target))
    .filter((c) => !cabledTogether(p, c.source, c.target))
    .map((c) => ({ ...c, id: `no-cable-${c.id}`, label: "", color: NO_CABLE_COLOR, width: 1, lineStyle: "dotted" as const, noCable: true }));
  // The carrier's line to Internet is real, though not a cable of the project: it stays as drawn.
  const access = base.connections.filter((c) => linkKind(p.devices, c) === "access" && ids.has(c.source) && ids.has(c.target));
  // A radio link is the physical link itself, through the air: drawn as it is.
  const radio = base.connections.filter((c) => c.type === "Liaison radio" && ids.has(c.source) && ids.has(c.target));
  const { positions, frames } = physicalLayout(p, all);
  return {
    ...base,
    devices,
    containers: frames.filter((frame) => !onlySite || frame.siteId === onlySite),
    connections: [...access, ...radio, ...cableLines(cables, p.devices, translate), ...missing],
    view: { ...base.view, positions: { ...base.view.positions, ...positions } },
  };
}
