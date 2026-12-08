import { VM_PAGE_SIZE, VM_WIDTH, VM_HEIGHT, VM_GAP, VM_HEADER, VM_FOOTER, VM_COLUMNS, VM_HOST_WIDTH } from "./vmGeometry";
import { MAX_RACK_UNITS } from "./model/schema";
import type { Device, DeviceType, Port, Project, RackPlacement } from "./model";
import { portGroups } from "./ports";
import { deviceInterfaces, hasInterfaces } from "./interfaces";

const RACK_WIDTH = 320,
  RACK_TOP = 56,
  UNIT_HEIGHT = 64;
export const rackCapacity = (d: Device) => d.rackUnits ?? 24;
/**
 * Front panel layout, as on real switches: up to 24 ports sit on one row; beyond that ports
 * pair up in columns (odd numbers on top, even below). Each group of same-kind ports (e.g.
 * 4 SFP+ uplinks after 48 RJ45) starts after an empty column; a pair of rows holds at most
 * 28 columns, so 48 + 4 ports still fit in one rack unit.
 */
const PORTS_PER_ROW = 24;
const MAX_PAIR_COLUMNS = 28;
export function portLayout(ports: Port[]) {
  const groups = portGroups(ports);
  const cells: { row: number; column: number }[] = [];
  if (ports.length <= PORTS_PER_ROW) {
    let column = 0;
    groups.forEach((group, index) => {
      if (index) column++;
      for (let k = 0; k < group.count; k++) cells.push({ row: 1, column: ++column });
    });
    return { rows: 1, columns: Math.max(1, column), cells };
  }
  let pair = 0;
  let used = 0;
  let columns = 0;
  for (const group of groups) {
    if (used && used + 1 + Math.ceil(group.count / 2) > MAX_PAIR_COLUMNS) {
      pair++;
      used = 0;
    } else if (used) used++;
    for (let k = 0; k < group.count; k += 2) {
      if (used >= MAX_PAIR_COLUMNS) {
        pair++;
        used = 0;
      }
      used++;
      cells.push({ row: pair * 2 + 1, column: used });
      if (k + 1 < group.count) cells.push({ row: pair * 2 + 2, column: used });
      columns = Math.max(columns, used);
    }
  }
  return { rows: (pair + 1) * 2, columns, cells };
}
/** One rack unit holds one row of 24 ports, or one pair of rows. */
export const minRackUnits = (d: Device) => Math.max(1, portLayout(d.ports).rows / 2);
export const rackable = (type: DeviceType) =>
  ![
    "rack",
    "site",
    "cloud",
    "saas",
    "vlan",
    "vm",
    "wifi",
    "phone",
    "printer",
    "computer",
    "camera",
    "access",
    "mobile",
    "tablet",
    "solar",
    "domain",
    "iot",
    "media",
    "evcharger",
    "alarm",
    "remote",
  ].includes(type);

export const rackPlacement = (p: Project, deviceId: string): RackPlacement | undefined => p.rackPlacements?.[deviceId];

/**
 * Rows of a diagram card (mirrored by the card CSS), each in a fixed place: the header (icon,
 * name, type) at the top, the IP / VLAN line on the bottom row and the service badges on the
 * row just above it. The spare space lies between the header and the services.
 */
/** `header` is its smallest height: it grows to 72 on a default 128-high card, filling it. */
const CARD_ROWS = { header: 60, services: 28, info: 22, bottom: 6 } as const;
const CARD_GRID = 32;
/**
 * The IP / VLAN line of a card (a site always shows its member count). The model alone needs no
 * such line: on a two-square card it sits on the right of the header.
 */
export const cardHasInfo = (d: Device) =>
  d.type === "site" ||
  (d.type === "domain" && !!d.expires) ||
  !!(d.ip || d.publicIp || d.description || d.location || d.vlan) ||
  (hasInterfaces(d.type) && deviceInterfaces(d).length > 1);
/**
 * Smallest height showing a card's content. A card grows downwards, to whole grid squares,
 * only when its content needs more room than its height.
 */
const cardMinHeight = (d: Device) =>
  CARD_ROWS.header +
  (d.services?.length ? CARD_ROWS.services : 0) +
  // Services sit above the bottom row, which is kept even when empty.
  (cardHasInfo(d) || d.services?.length ? CARD_ROWS.info : 0) +
  CARD_ROWS.bottom;
/**
 * Height of a card whose height follows its content, in whole grid squares: 2 (64) for the
 * header alone, 3 (96) with the IP / VLAN line, 4 (128) with services. With 3 squares the side
 * connection points sit half a square off the grid lines; top and bottom stay on them.
 */
const autoCardHeight = (d: Device) =>
  // Internet and sites keep the 2:1 proportions their outline is drawn for.
  d.type === "cloud" || d.type === "site" || d.services?.length ? 4 * CARD_GRID : cardHasInfo(d) ? 3 * CARD_GRID : 2 * CARD_GRID;
/** Rounded up to an even number of grid squares (a multiple of 64): the middle falls on a grid line. */
const onEvenSquares = (value: number) => Math.ceil(value / (2 * CARD_GRID)) * 2 * CARD_GRID;
/**
 * The width a card needs to show all its service badges on one row, every name whole: about
 * 6.4 units a character at the badges' size, plus each badge's padding, logo and gap, and the
 * card's own margins. Rounded up to even squares, so the middles of its top and bottom (where
 * cables attach) stay on grid lines.
 */
export function servicesWidth(d: Pick<Device, "services">) {
  const services = d.services ?? [];
  if (!services.length) return 0;
  const badges = services.reduce((sum, service) => sum + 16 + service.name.length * 6.4 + (service.iconId ? 17 : 0) + 4, 0);
  return onEvenSquares(badges + 20);
}
const cardHeight = (d: Device) => {
  if (d.autoHeight) return autoCardHeight(d);
  const height = d.height ?? 88;
  const needed = cardMinHeight(d);
  return needed <= height ? height : Math.ceil(needed / CARD_GRID) * CARD_GRID;
};
export function dimensions(d: Device, placement?: RackPlacement, vmCount = 0, compactVm = false) {
  return d.type === "rack"
    ? {
        width: RACK_WIDTH,
        height: RACK_TOP + rackCapacity(d) * UNIT_HEIGHT + 20,
      }
    : compactVm
      ? { width: VM_WIDTH, height: VM_HEIGHT }
      : d.type === "hypervisor"
        ? // Even numbers of grid squares, so the side middles (where cables attach) sit on grid lines.
          d.vmCollapsed
          ? { width: onEvenSquares(210), height: onEvenSquares(88) }
          : {
              width: onEvenSquares(Math.max(d.width ?? 210, VM_HOST_WIDTH, servicesWidth(d))),
              height: onEvenSquares(
                Math.max(d.height ?? 88, VM_HEADER + VM_FOOTER + Math.ceil(Math.min(vmCount, VM_PAGE_SIZE) / VM_COLUMNS) * (VM_HEIGHT + VM_GAP)),
              ),
            }
        : placement
          ? { width: 210, height: placement.height * UNIT_HEIGHT - 4 }
          : // As wide as its services need, so that every name can be read.
            { width: Math.max(d.width ?? 210, servicesWidth(d)), height: cardHeight(d) };
}
export function validateRacks(p: Project) {
  for (const [deviceId, placement] of Object.entries(p.rackPlacements ?? {})) {
    const d = p.devices.find((item) => item.id === deviceId);
    const rack = p.devices.find((item) => item.id === placement.rackId && item.type === "rack");
    if (!d || !rack || !rackable(d.type) || d.hostId) throw Error("Baie ou équipement rackable invalide.");
    const { start, height } = placement;
    if (!Number.isInteger(start) || !Number.isInteger(height) || start < 1 || height < 1 || height > MAX_RACK_UNITS)
      throw Error("Position ou hauteur en U invalide.");
    if (start + height - 1 > rackCapacity(rack)) throw Error("L’équipement dépasse la capacité de la baie.");
    if (
      Object.entries(p.rackPlacements).some(
        ([otherId, other]) =>
          otherId !== deviceId && other.rackId === placement.rackId && start < other.start + other.height && start + height > other.start,
      )
    )
      throw Error("Ces unités sont déjà occupées dans la baie.");
  }
}
function firstFreeUnit(p: Project, rackId: string, height = 1, exclude?: string): number | undefined {
  const rack = p.devices.find((d) => d.id === rackId && d.type === "rack");
  if (!rack) return;
  for (let start = 1; start <= rackCapacity(rack) - height + 1; start++) {
    if (
      !Object.entries(p.rackPlacements).some(
        ([deviceId, placement]) =>
          deviceId !== exclude && placement.rackId === rackId && start < placement.start + placement.height && start + height > placement.start,
      )
    )
      return start;
  }
}
/**
 * Every first unit where `height` units are free in a rack, from the top down (a rack is filled
 * from the top as often as from the bottom): what the person chooses from when installing.
 */
export function freeStarts(p: Project, rackId: string, height = 1, exclude?: string): number[] {
  const rack = p.devices.find((d) => d.id === rackId && d.type === "rack");
  if (!rack) return [];
  const taken = Object.entries(p.rackPlacements).filter(([deviceId, placement]) => deviceId !== exclude && placement.rackId === rackId);
  const starts: number[] = [];
  for (let start = rackCapacity(rack) - height + 1; start >= 1; start--)
    if (!taken.some(([, placement]) => start < placement.start + placement.height && start + height > placement.start)) starts.push(start);
  return starts;
}

export function mountInRack(p: Project, id: string, rackId: string, start?: number, height = 1): Project {
  const d = p.devices.find((d) => d.id === id);
  if (!d || !rackable(d.type)) throw Error("Ce type d’élément ne peut pas être installé dans une baie.");
  // The lock keeps a mounted device in place; a locked device not yet in a rack can be installed.
  if (d.locked && p.rackPlacements[id]) throw Error("Déverrouillez l’équipement avant de changer son emplacement.");
  height = Math.max(height, minRackUnits(d));
  const unit = start ?? firstFreeUnit(p, rackId, height, id);
  if (!unit) throw Error("La baie ne dispose pas d’unités libres suffisantes.");
  const next = {
    ...p,
    rackPlacements: {
      ...p.rackPlacements,
      [id]: { rackId, start: unit, height },
    },
  };
  validateRacks(next);
  return next;
}

/**
 * After a port count change, grow mounted devices to their minimum height when free units
 * allow it (upwards first, then downwards). Placements that cannot grow are left untouched.
 */
export function fitRackHeights(p: Project): Project {
  let next = p;
  for (const [id, placement] of Object.entries(p.rackPlacements)) {
    const device = p.devices.find((item) => item.id === id);
    if (!device || device.locked || placement.height >= minRackUnits(device)) continue;
    const height = minRackUnits(device);
    for (const start of [placement.start, placement.start - (height - placement.height)]) {
      if (start < 1) continue;
      try {
        next = mountInRack(next, id, placement.rackId, start, height);
        break;
      } catch {
        // Not enough free units on this side.
      }
    }
  }
  return next;
}

/**
 * Changes a rack's capacity. When shrinking, equipment above the new top slides down to the
 * nearest free units, keeping the vertical order; nothing else moves. Refused only when the
 * equipment does not fit at all, or when a locked device would have to move.
 */
export function resizeRack(p: Project, rackId: string, units: number) {
  if (!Number.isInteger(units) || units < 1 || units > MAX_RACK_UNITS) throw Error("Une baie doit contenir de 1 à 52 unités U.");
  const mounted = Object.entries(p.rackPlacements)
    .filter(([, placement]) => placement.rackId === rackId)
    .sort(([, a], [, b]) => b.start - a.start);
  const total = mounted.reduce((sum, [, placement]) => sum + placement.height, 0);
  if (total > units) throw Error(`Impossible de passer à ${units}U : les équipements installés occupent ${total}U. Retirez-en de la baie d’abord.`);
  const rackPlacements = { ...p.rackPlacements };
  const moved: string[] = [];
  let ceiling = units;
  for (const [id, placement] of mounted) {
    const top = Math.min(placement.start + placement.height - 1, ceiling);
    const start = top - placement.height + 1;
    if (start !== placement.start) {
      const device = p.devices.find((item) => item.id === id);
      if (device?.locked) throw Error(`Impossible de passer à ${units}U : ${device.name} est verrouillé et devrait être déplacé.`);
      rackPlacements[id] = { ...placement, start };
      moved.push(id);
    }
    ceiling = start - 1;
  }
  const next: Project = {
    ...p,
    rackPlacements,
    devices: p.devices.map((item) => (item.id === rackId ? { ...item, rackUnits: units } : item)),
  };
  validateRacks(next);
  return { project: next, moved };
}

/**
 * Changes the height of a mounted device. It grows upwards first, pushing the equipment above
 * (in order, only as far as needed); if the rack top is reached it also slides down, pushing the
 * equipment below. Refused only when the rack lacks room or a locked device would have to move.
 */
export function resizeDevice(p: Project, deviceId: string, height: number) {
  const placement = p.rackPlacements[deviceId];
  const device = p.devices.find((item) => item.id === deviceId);
  const rack = p.devices.find((item) => item.id === placement?.rackId);
  if (!placement || !device || !rack) throw Error("Équipement introuvable.");
  if (device.locked) throw Error("Déverrouillez l’équipement pour changer sa hauteur.");
  if (!Number.isInteger(height) || height < minRackUnits(device) || height > MAX_RACK_UNITS) throw Error("Hauteur en U invalide.");
  const capacity = rackCapacity(rack);
  const others = Object.entries(p.rackPlacements).filter(([id, item]) => item.rackId === rack.id && id !== deviceId);
  const used = others.reduce((sum, [, item]) => sum + item.height, 0);
  if (used + height > capacity)
    throw Error(`Place insuffisante : ${device.name} en ${height}U demande ${used + height}U au total dans une baie de ${capacity}U.`);
  const above = others.filter(([, item]) => item.start > placement.start).sort(([, a], [, b]) => a.start - b.start);
  const below = others.filter(([, item]) => item.start < placement.start).sort(([, a], [, b]) => b.start - a.start);
  const stackUp = (start: number) => {
    let floor = start + height;
    return above.map(([id, item]) => {
      const next = Math.max(item.start, floor);
      floor = next + item.height;
      return [id, next] as const;
    });
  };
  let start = placement.start;
  let up = stackUp(start);
  const last = up[up.length - 1];
  const top = last ? last[1] + p.rackPlacements[last[0]].height - 1 : start + height - 1;
  if (top > capacity) {
    start -= top - capacity;
    up = stackUp(start);
  }
  let ceiling = start - 1;
  const down = below.map(([id, item]) => {
    const next = Math.min(item.start + item.height - 1, ceiling) - item.height + 1;
    ceiling = next - 1;
    return [id, next] as const;
  });
  const rackPlacements = { ...p.rackPlacements, [deviceId]: { ...placement, start, height } };
  const moved: string[] = [];
  for (const [id, next] of [...up, ...down]) {
    if (next === p.rackPlacements[id].start) continue;
    const other = p.devices.find((item) => item.id === id);
    if (other?.locked) throw Error(`${other.name} est verrouillé et devrait être déplacé : déverrouillez-le d’abord.`);
    rackPlacements[id] = { ...p.rackPlacements[id], start: next };
    moved.push(id);
  }
  const next: Project = { ...p, rackPlacements };
  validateRacks(next);
  return { project: next, moved };
}

/** Rack face category, shown as a coloured band: network, security, servers and storage, passive. */
type RackCategory = "network" | "security" | "server" | "passive";
export function rackCategory(type: DeviceType): RackCategory {
  if (["firewall", "camera", "access", "nvr", "alarm"].includes(type)) return "security";
  if (["server", "hypervisor", "nas", "san", "computer"].includes(type)) return "server";
  if (type === "patch" || type === "ups") return "passive";
  return "network";
}

export { MAX_RACK_UNITS };
