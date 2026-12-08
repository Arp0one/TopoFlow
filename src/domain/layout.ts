import { dimensions, validateRacks } from "./racks";
import { normalizeVMPositions } from "./hypervisors";
import { onTopology } from "./catalog";
import type { Point, Project } from "./model";

export const DEVICE_WIDTH = 210;
export const DEVICE_HEIGHT = 88;
export const DEVICE_GAP = 32;
/** Displayed grid and snapping step: snapped equipment lands on the visible grid lines. */
export const GRID_SIZE = 32;
/** Nearest grid line: zones keep their position and size on whole squares. */
export const onGridLine = (value: number) => Math.round(value / GRID_SIZE) * GRID_SIZE;
export interface Rect extends Point {
  width: number;
  height: number;
  id?: string;
}
const deviceRect = (id: string, position: Point, size = { width: DEVICE_WIDTH, height: DEVICE_HEIGHT }): Rect => ({
  id,
  ...position,
  ...size,
});
export const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
export function intersects(a: Rect, b: Rect, gap = 0): boolean {
  return a.x < b.x + b.width + gap && a.x + a.width + gap > b.x && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
}
export const deviceRects = (
  p: Project,
  positions = p.view.positions,
  includeHosted = false,
  /** The physical view: everything in the project given stands on the diagram. */
  physical = false,
): Rect[] => {
  return p.devices
    .filter((d) => (includeHosted || !d.hostId) && (physical || onTopology(d)))
    .map((d) =>
      deviceRect(d.id, positions[d.id], dimensions(d, undefined, p.devices.filter((vm) => vm.hostId === d.id).length, includeHosted && !!d.hostId)),
    );
};
export function hasCollisions(p: Project, positions = p.view.positions): boolean {
  const rects = deviceRects(p, positions);
  return rects.some((a, i) => rects.slice(i + 1).some((b) => intersects(a, b, DEVICE_GAP)));
}
/** Search nearby free slots, keeping existing equipment fixed. New equipment and
 * overlapping imported diagrams use this; pointer moves are rejected instead. */
export function findFreePosition(wanted: Point, occupied: Rect[], snap: boolean, size = { width: DEVICE_WIDTH, height: DEVICE_HEIGHT }): Point {
  const step = snap ? GRID_SIZE : 1;
  const origin = {
    x: Math.round(wanted.x / step) * step,
    y: Math.round(wanted.y / step) * step,
  };
  const free = (pos: Point) => !occupied.some((r) => intersects(deviceRect("", pos, size), r, DEVICE_GAP));
  if (free(origin)) return origin;
  // Each obstacle contributes its four nearest, grid-aligned escape positions.
  const candidates = occupied
    .flatMap((r) => [
      {
        x: Math.floor((r.x - size.width - DEVICE_GAP) / step) * step,
        y: origin.y,
      },
      { x: Math.ceil((r.x + r.width + DEVICE_GAP) / step) * step, y: origin.y },
      {
        x: origin.x,
        y: Math.floor((r.y - size.height - DEVICE_GAP) / step) * step,
      },
      {
        x: origin.x,
        y: Math.ceil((r.y + r.height + DEVICE_GAP) / step) * step,
      },
    ])
    .sort((a, b) => (a.x - origin.x) ** 2 + (a.y - origin.y) ** 2 - ((b.x - origin.x) ** 2 + (b.y - origin.y) ** 2));
  return candidates.find(free)!; // The outermost candidate is always outside the occupied set.
}
/** Normalize imports and enforce the invariant at the mutation boundary.
 * Locked nodes and unchanged nodes have priority; only new/moved nodes relocate. */
export function normalizeLayout(p: Project, previous?: Project): Project {
  p = normalizeVMPositions(p);
  validateRacks(p);
  const positions = { ...p.view.positions };
  let changed = false;
  for (const d of p.devices) {
    const old = previous?.devices.find((x) => x.id === d.id);
    if (old?.locked && previous!.view.positions[d.id] && !samePoint(positions[d.id], previous!.view.positions[d.id])) {
      positions[d.id] = previous!.view.positions[d.id];
      changed = true;
    }
  }
  const unchanged = (id: string) => previous?.devices.some((d) => d.id === id && !d.hostId) && samePoint(positions[id], previous.view.positions[id]);
  const devices = p.devices
    .filter((d) => !d.hostId && onTopology(d))
    .sort((a, b) => Number(b.locked) - Number(a.locked) || Number(!!unchanged(b.id)) - Number(!!unchanged(a.id)));
  const occupied: Rect[] = [];
  for (const d of devices) {
    let pos = positions[d.id];
    if (
      occupied.some((r) =>
        intersects(deviceRect(d.id, pos, dimensions(d, undefined, p.devices.filter((vm) => vm.hostId === d.id).length)), r, DEVICE_GAP),
      )
    ) {
      if (d.locked) throw Error("Deux équipements verrouillés se chevauchent. Déverrouillez-en un dans le projet d’origine.");
      pos = findFreePosition(pos, occupied, p.view.snap, dimensions(d, undefined, p.devices.filter((vm) => vm.hostId === d.id).length));
      positions[d.id] = pos;
      changed = true;
    }
    occupied.push(deviceRect(d.id, pos, dimensions(d, undefined, p.devices.filter((vm) => vm.hostId === d.id).length)));
  }
  return normalizeVMPositions(changed ? { ...p, view: { ...p.view, positions } } : p);
}
/** Move selected topology nodes independently; zones are visual backgrounds. */
/** A moved zone set to move with its content takes along the devices whose middle stands in it. */
function withZoneContent(p: Project, moved: Record<string, Point>) {
  const all = { ...moved };
  for (const zone of p.containers) {
    const target = moved[zone.id];
    const origin = p.view.positions[zone.id];
    if (!zone.moveContent || !target || !origin) continue;
    for (const device of p.devices) {
      const from = p.view.positions[device.id];
      if (!from || device.hostId || moved[device.id]) continue;
      const size = dimensions(device);
      const x = from.x + size.width / 2;
      const y = from.y + size.height / 2;
      if (x >= origin.x && x <= origin.x + zone.width && y >= origin.y && y <= origin.y + zone.height)
        all[device.id] = { x: from.x + target.x - origin.x, y: from.y + target.y - origin.y };
    }
  }
  return all;
}

export function proposeMove(p: Project, moved: Record<string, Point>): Record<string, Point> | null {
  const positions = { ...p.view.positions };
  for (const [id, pos] of Object.entries(withZoneContent(p, moved))) {
    if (p.devices.some((d) => d.id === id && (d.locked || !onTopology(d)))) continue;
    positions[id] = pos;
    const device = p.devices.find((candidate) => candidate.id === id);
    if (device?.type === "hypervisor") {
      const origin = p.view.positions[id];
      const delta = { x: pos.x - origin.x, y: pos.y - origin.y };
      for (const vm of p.devices)
        if (vm.hostId === id)
          positions[vm.id] = {
            x: p.view.positions[vm.id].x + delta.x,
            y: p.view.positions[vm.id].y + delta.y,
          };
    }
  }
  return hasCollisions(p, positions) ? null : positions;
}
