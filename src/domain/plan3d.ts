import type { Device, FloorPlan, Project } from "./model";
import { rackCapacity } from "./racks";
import { RACK_UNIT_MM } from "./rack3d";
import { mountHeightM } from "./mounting";

/** Height of the walls in the 3D plan view, in metres (a usual office ceiling); low walls cut them away. */
export const WALL_HEIGHT_M = 2.5;
export const LOW_WALL_HEIGHT_M = 0.9;
/** Size of a device marker on a plan, in plan pixels (as drawn by the Plans workspace). */
const PLAN_DEVICE_SIZE = { width: 148, height: 68 };
/** Usual network cabinet footprint, in metres (width × depth); the front is the bottom edge. */
const RACK_FOOTPRINT_M = { width: 0.6, depth: 1 };
const RACK_FOOTPRINT_MIN = { width: 30, height: 48 };

export const rackFootprint = (pixelsPerMeter: number) => ({
  width: Math.max(RACK_FOOTPRINT_MIN.width, RACK_FOOTPRINT_M.width * pixelsPerMeter),
  height: Math.max(RACK_FOOTPRINT_MIN.height, RACK_FOOTPRINT_M.depth * pixelsPerMeter),
});

/** A Wi-Fi access point is a small round marker, centred on its position. */
const WIFI_MARKER_SIZE = 40;

/** Size of a device on a plan, in plan pixels: racks to scale, access points round, others a card. */
export const planMarkerSize = (device: Device, pixelsPerMeter: number) =>
  device.type === "rack"
    ? rackFootprint(pixelsPerMeter)
    : device.type === "wifi" || device.type === "camera"
      ? { width: WIFI_MARKER_SIZE, height: WIFI_MARKER_SIZE }
      : PLAN_DEVICE_SIZE;

/** Cabinet height in metres: its units plus the roof and the plinth. */
export const rackHeightM = (rack: Device) => (rackCapacity(rack) * RACK_UNIT_MM + 120) / 1000;

type Wall3D = { x: number; y: number; length: number; thickness: number; angle: number };

/** Each wall as a centred segment (plan pixels), with its angle in degrees and its thickness to scale. */
export function walls3d(plan: FloorPlan): Wall3D[] {
  const ppm = plan.pixelsPerMeter ?? 50;
  return (plan.walls ?? []).flatMap((wall) => {
    const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
    if (length < 0.5) return [];
    return [
      {
        x: (wall.x1 + wall.x2) / 2,
        y: (wall.y1 + wall.y2) / 2,
        // Walls overlap by their thickness at the corners, so joints stay closed.
        thickness: Math.max(2, (wall.thicknessMeters ?? 0.12) * ppm),
        length: length + Math.max(2, (wall.thicknessMeters ?? 0.12) * ppm),
        angle: (Math.atan2(wall.y2 - wall.y1, wall.x2 - wall.x1) * 180) / Math.PI,
      },
    ];
  });
}

export type PlanItem3D = {
  device: Device;
  /** Centre of the footprint, in plan pixels. */
  x: number;
  y: number;
  width: number;
  depth: number;
  /** Racks only: the cabinet height in plan pixels. */
  height: number;
  /** Access points and cameras: their mounting height (ceiling or wall), in plan pixels; 0 on the floor. */
  elevation: number;
};

/** Devices placed on the plan, with their footprint centre; racks get their real size. */
export function planItems3d(project: Project, plan: FloorPlan): PlanItem3D[] {
  const ppm = plan.pixelsPerMeter ?? 50;
  return Object.entries(plan.placements ?? {}).flatMap(([id, point]) => {
    const device = project.devices.find((item) => item.id === id && !item.hostId);
    if (!device) return [];
    if (device.type === "rack") {
      const size = rackFootprint(ppm);
      return [
        {
          device,
          x: point.x + size.width / 2,
          y: point.y + size.height / 2,
          width: size.width,
          depth: size.height,
          height: rackHeightM(device) * ppm,
          elevation: 0,
        },
      ];
    }
    const size = planMarkerSize(device, ppm);
    return [
      {
        device,
        x: point.x + size.width / 2,
        y: point.y + size.height / 2,
        width: size.width,
        depth: size.height,
        height: 0,
        elevation: mountHeightM(device) * ppm,
      },
    ];
  });
}

/** Named camera angles (degrees): tilt 0 looks straight down, yaw turns around the vertical axis. */
export const planViews = {
  top: { tilt: 0, yaw: 0 },
  angle: { tilt: 55, yaw: -25 },
  low: { tilt: 70, yaw: 0 },
} as const;

export const clampTilt = (tilt: number) => Math.max(0, Math.min(80, tilt));

/**
 * Screen position of a plan point (x, y in plan pixels, z upwards) for the 3D view: the same
 * maths as the CSS `rotateX(tilt) rotateZ(yaw) scale(k)` on the floor, centred on the screen and
 * shifted by `pan`, then the perspective (origin at the screen centre). `depth` grows towards the viewer.
 */
export function projectPlanPoint(
  point: { x: number; y: number; z: number },
  view: {
    planWidth: number;
    planHeight: number;
    k: number;
    tilt: number;
    yaw: number;
    pan: { x: number; y: number };
    perspective: number;
    center: { x: number; y: number };
  },
) {
  const yaw = (view.yaw * Math.PI) / 180;
  const tilt = (view.tilt * Math.PI) / 180;
  const x = (point.x - view.planWidth / 2) * view.k;
  const y = (point.y - view.planHeight / 2) * view.k;
  const z = point.z * view.k;
  const x1 = x * Math.cos(yaw) - y * Math.sin(yaw);
  const y1 = x * Math.sin(yaw) + y * Math.cos(yaw);
  const y2 = y1 * Math.cos(tilt) - z * Math.sin(tilt);
  const depth = y1 * Math.sin(tilt) + z * Math.cos(tilt);
  const factor = view.perspective / Math.max(1, view.perspective - depth);
  return {
    x: view.center.x + (x1 + view.pan.x) * factor,
    y: view.center.y + (y2 + view.pan.y) * factor,
    depth,
  };
}
