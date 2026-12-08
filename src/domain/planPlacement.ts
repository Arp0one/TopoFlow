import { cameraView } from "./cameraView";
import { DEVICE_HEIGHT, DEVICE_WIDTH, findFreePosition } from "./layout";
import { makeDevice, type Device, type Point, type Project } from "./model";
import { deviceMounting, snapToWall } from "./mounting";
import { planMarkerSize } from "./plan3d";

const withPlan = (p: Project, planId: string, update: (plan: Project["plans"][number]) => Project["plans"][number]): Project => ({
  ...p,
  plans: p.plans.map((plan) => (plan.id === planId ? update(plan) : plan)),
});

/**
 * Places a device on a plan with its top-left corner at `topLeft` (plan units), kept inside the
 * plan. A wall-mounted access point or camera is fixed on the nearest wall instead; a camera that
 * would then look into that wall is turned to face the room.
 */
export function placeOnPlan(p: Project, planId: string, device: Device, topLeft: Point): Project {
  const plan = p.plans.find((item) => item.id === planId);
  if (!plan) return p;
  const size = planMarkerSize(device, plan.pixelsPerMeter);
  let { x, y } = topLeft;
  let direction: number | undefined;
  const onWall = deviceMounting(device) === "wall" ? snapToWall(plan, { x: x + size.width / 2, y: y + size.height / 2 }, size.width) : undefined;
  if (onWall) {
    x = onWall.centre.x - size.width / 2;
    y = onWall.centre.y - size.height / 2;
    if (device.type === "camera") {
      // Angle between where the camera looks and the room side of the wall.
      const gap = Math.abs(((((cameraView(device).direction - onWall.facing) % 360) + 540) % 360) - 180);
      if (gap >= 90) direction = Math.round(onWall.facing);
    }
  }
  const placed = withPlan(p, planId, (current) => ({
    ...current,
    placements: {
      ...(current.placements ?? {}),
      [device.id]: {
        x: Math.max(0, Math.min(current.width - size.width, x)),
        y: Math.max(0, Math.min(current.height - size.height, y)),
      },
    },
  }));
  if (direction === undefined) return placed;
  return {
    ...placed,
    devices: placed.devices.map((item) => (item.id === device.id ? { ...item, cameraDirection: direction } : item)),
  };
}

/** Takes a device off a plan; it stays in the project (and on the diagram). */
export function removeFromPlan(p: Project, planId: string, deviceId: string): Project {
  return withPlan(p, planId, (plan) => {
    const placements = { ...(plan.placements ?? {}) };
    delete placements[deviceId];
    return { ...plan, placements };
  });
}

/**
 * A new access point or camera, added to the shared inventory and placed at the centre of the
 * plan. On the diagram it goes below everything already there, so nothing overlaps.
 */
export function addToPlan(p: Project, planId: string, type: "wifi" | "camera", name: string): { project: Project; device: Device } {
  const device = makeDevice(type, name);
  device.autoNamed = true;
  const occupied = Object.entries(p.view.positions).map(([id, point]) => {
    const other = p.devices.find((item) => item.id === id);
    return { ...point, width: other?.width ?? DEVICE_WIDTH, height: other?.height ?? DEVICE_HEIGHT };
  });
  const below = Math.max(0, ...occupied.map((rect) => rect.y + rect.height));
  const position = findFreePosition({ x: 0, y: below + 96 }, occupied, p.view.snap);
  const withDevice: Project = {
    ...p,
    devices: [...p.devices, device],
    view: { ...p.view, positions: { ...p.view.positions, [device.id]: position } },
  };
  const plan = p.plans.find((item) => item.id === planId);
  if (!plan) return { project: withDevice, device };
  const size = planMarkerSize(device, plan.pixelsPerMeter);
  const project = withPlan(withDevice, planId, (current) => ({
    ...current,
    placements: {
      ...(current.placements ?? {}),
      [device.id]: { x: current.width / 2 - size.width / 2, y: current.height / 2 - size.height / 2 },
    },
  }));
  return { project, device };
}

/** Turns a camera's field of view by `step` degrees (clockwise). */
export function turnCamera(p: Project, cameraId: string, step: number): Project {
  return {
    ...p,
    devices: p.devices.map((device) =>
      device.id === cameraId ? { ...device, cameraDirection: (((cameraView(device).direction + step) % 360) + 360) % 360 } : device,
    ),
  };
}
