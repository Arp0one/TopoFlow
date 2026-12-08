import type { Device, FloorPlan } from "./model";

/** How a Wi-Fi access point or an IP camera is fixed. */
export type Mounting = "ceiling" | "dropCeiling" | "wall" | "mast" | "desk";

/**
 * Usual height of the device above the floor (m): just under a 2.5 m ceiling (the walls of the 3D
 * view, `WALL_HEIGHT_M`, not imported to keep this module free of cycles), above the tiles of a
 * false ceiling, high on a wall, on a mast, or on a desk. `device.mountHeight` replaces it.
 */
export const MOUNT_HEIGHT_M: Record<Mounting, number> = { ceiling: 2.45, dropCeiling: 2.6, wall: 2.2, mast: 4, desk: 0.8 };
/** French name of each mounting (to translate with t). */
export const mountingLabels: Record<Mounting, string> = {
  ceiling: "Au plafond",
  dropCeiling: "Dans le faux plafond",
  wall: "Au mur",
  mast: "Sur un mât ou un poteau",
  desk: "Sur un bureau ou une table",
};
/** Mountings offered: a camera is not hidden in a false ceiling nor left on a desk. */
export const offeredMountings = (type: Device["type"]): Mounting[] =>
  type === "wifi" ? ["ceiling", "dropCeiling", "wall", "mast", "desk"] : ["ceiling", "wall", "mast"];
/** Accepted for a typed mounting height (m). */
export const MOUNT_HEIGHT_RANGE = { min: 0.1, max: 30 };
/** Ceiling tiles above an access point hidden in a false ceiling weaken its signal (dB). */
export const DROP_CEILING_LOSS_DB = 3;
/** Height of the devices the coverage is estimated for (a laptop or a phone in hand), in metres. */
export const CLIENT_HEIGHT_M = 1;
/** A wall-mounted device dropped closer than this to a wall (m) is fixed on it. */
const WALL_SNAP_M = 1.5;

/** How a device is fixed, with the defaults; undefined for devices that are not mounted. */
export const deviceMounting = (device: Device): Mounting | undefined =>
  device.type === "wifi" ? (device.mounting ?? "ceiling") : device.type === "camera" ? (device.mounting ?? "wall") : undefined;

/** Mounting height in metres (0 for devices standing on the floor). */
export const mountHeightM = (device: Device) => {
  const mounting = deviceMounting(device);
  return mounting ? (device.mountHeight ?? MOUNT_HEIGHT_M[mounting]) : 0;
};

type Point = { x: number; y: number };

/**
 * The nearest wall within `maxMeters` of `centre`: the point where a device of `marker` pixels is
 * fixed on its face (on the side it was dropped) and the direction facing away from the wall
 * (degrees, clockwise from the right, screen axes). Undefined when no wall is close enough.
 */
export function snapToWall(plan: FloorPlan, centre: Point, marker: number, maxMeters = WALL_SNAP_M) {
  const ppm = plan.pixelsPerMeter ?? 50;
  let best: { centre: Point; facing: number; distance: number } | undefined;
  for (const wall of plan.walls ?? []) {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const length = Math.hypot(dx, dy);
    if (length < 1) continue;
    const along = Math.max(0, Math.min(1, ((centre.x - wall.x1) * dx + (centre.y - wall.y1) * dy) / (length * length)));
    const foot = { x: wall.x1 + dx * along, y: wall.y1 + dy * along };
    const distance = Math.hypot(centre.x - foot.x, centre.y - foot.y);
    if (distance > maxMeters * ppm || (best && distance >= best.distance)) continue;
    // Unit normal on the side of the drop (the left-hand normal when dropped right on the wall).
    let nx = -dy / length;
    let ny = dx / length;
    if ((centre.x - foot.x) * nx + (centre.y - foot.y) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    // The marker leans on the wall face, a third of it overlapping the wall.
    const offset = ((wall.thicknessMeters ?? 0.12) * ppm) / 2 + marker / 6;
    best = {
      centre: { x: foot.x + nx * offset, y: foot.y + ny * offset },
      facing: ((((Math.atan2(ny, nx) * 180) / Math.PI) % 360) + 360) % 360,
      distance,
    };
  }
  return best && { centre: best.centre, facing: best.facing };
}
