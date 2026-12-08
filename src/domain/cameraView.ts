import type { Device, FloorPlan, Project } from "./model";
import { planMarkerSize } from "./plan3d";

/** Defaults of a camera's field of view on a floor plan: pointing down the plan, 90°, 10 m. */
export const CAMERA_VIEW_DEFAULTS = { direction: 90, fov: 90, range: 10 } as const;
export const CAMERA_VIEW_LIMITS = { fov: { min: 10, max: 360 }, range: { min: 1, max: 100 } } as const;

/** A camera's view settings, with the defaults; direction in degrees, clockwise from the right (screen axes). */
export const cameraView = (device: Device) => ({
  direction: (((device.cameraDirection ?? CAMERA_VIEW_DEFAULTS.direction) % 360) + 360) % 360,
  fov: device.cameraFov ?? CAMERA_VIEW_DEFAULTS.fov,
  range: device.cameraRange ?? CAMERA_VIEW_DEFAULTS.range,
});

type Point = { x: number; y: number };
type Segment = { x1: number; y1: number; x2: number; y2: number };

/** Distance along the ray from `origin` (unit direction `dx`, `dy`) to the wall, or undefined. */
function hitDistance(origin: Point, dx: number, dy: number, wall: Segment) {
  const sx = wall.x2 - wall.x1;
  const sy = wall.y2 - wall.y1;
  const denominator = dx * sy - dy * sx;
  if (Math.abs(denominator) < 1e-9) return undefined;
  const qx = wall.x1 - origin.x;
  const qy = wall.y1 - origin.y;
  const along = (qx * sy - qy * sx) / denominator;
  const onWall = (qx * dy - qy * dx) / denominator;
  return along > 0.5 && onWall >= 0 && onWall <= 1 ? along : undefined;
}

/**
 * What a camera sees on the plan: a sector of `fov` degrees around `direction`, `range` metres
 * long, cut by the walls (each ray stops at the first wall). Points in plan pixels, starting and
 * ending at the camera (closed polygon).
 */
export function cameraViewPolygon(plan: FloorPlan, origin: Point, view: { direction: number; fov: number; range: number }) {
  const ppm = plan.pixelsPerMeter ?? 50;
  const reach = view.range * ppm;
  const walls = plan.walls ?? [];
  const steps = Math.max(8, Math.ceil(view.fov / 2));
  const points: Point[] = view.fov >= 360 ? [] : [origin];
  for (let index = 0; index <= steps; index++) {
    const angle = ((view.direction - view.fov / 2 + (view.fov * index) / steps) * Math.PI) / 180;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let distance = reach;
    for (const wall of walls) {
      const hit = hitDistance(origin, dx, dy, wall);
      if (hit !== undefined && hit < distance) distance = hit;
    }
    points.push({ x: origin.x + dx * distance, y: origin.y + dy * distance });
  }
  return points;
}

/** The cameras placed on a plan, at the centre of their marker, with their view. */
export function planCameras(project: Project, plan: FloorPlan) {
  const ppm = plan.pixelsPerMeter ?? 50;
  return Object.entries(plan.placements ?? {}).flatMap(([id, point]) => {
    const device = project.devices.find((item) => item.id === id);
    if (device?.type !== "camera") return [];
    const size = planMarkerSize(device, ppm);
    const centre = { x: point.x + size.width / 2, y: point.y + size.height / 2 };
    const view = cameraView(device);
    return [{ device, centre, view, polygon: cameraViewPolygon(plan, centre, view) }];
  });
}
