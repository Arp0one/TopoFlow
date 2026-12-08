import { describe, expect, it } from "vitest";
import { blankProject, makeDevice, type FloorPlan } from "../../src/domain/model";
import { addToPlan, placeOnPlan, removeFromPlan, turnCamera } from "../../src/domain/planPlacement";

const plan = (): FloorPlan => ({
  id: "plan",
  name: "RDC",
  building: "Siège",
  width: 1000,
  height: 600,
  pixelsPerMeter: 50,
  showDimensions: true,
  backgroundType: "none",
  placements: {},
  // One horizontal wall at y = 300.
  walls: [{ x1: 100, y1: 300, x2: 900, y2: 300, thicknessMeters: 0.12 }],
});

describe("placing devices on a floor plan", () => {
  it("keeps a ceiling access point where it is dropped, inside the plan", () => {
    const p = blankProject("plan");
    p.plans.push(plan());
    const ap = makeDevice("wifi", "AP");
    p.devices.push(ap);
    expect(placeOnPlan(p, "plan", ap, { x: 200, y: 100 }).plans[0].placements[ap.id]).toEqual({ x: 200, y: 100 });
    const outside = placeOnPlan(p, "plan", ap, { x: -50, y: 5000 }).plans[0].placements[ap.id];
    expect(outside.x).toBe(0);
    expect(outside.y).toBeLessThan(600);
  });

  it("fixes a wall camera on the nearest wall, facing the room", () => {
    const p = blankProject("plan");
    p.plans.push(plan());
    const camera = makeDevice("camera", "CAM");
    // Looking up (270°) from just below the wall: it would look into the wall.
    camera.cameraDirection = 270;
    p.devices.push(camera);
    const placed = placeOnPlan(p, "plan", camera, { x: 480, y: 310 });
    const point = placed.plans[0].placements[camera.id];
    expect(Math.abs(point.y - 300)).toBeLessThan(30);
    expect(placed.devices.find((d) => d.id === camera.id)!.cameraDirection).toBe(90);
  });

  it("adds a new access point to the inventory and the plan centre, and takes it off again", () => {
    const p = blankProject("plan");
    p.plans.push(plan());
    const { project, device } = addToPlan(p, "plan", "wifi", "Borne 1");
    expect(project.devices).toContainEqual(device);
    expect(project.view.positions[device.id]).toBeDefined();
    expect(project.plans[0].placements[device.id]).toBeDefined();
    const removed = removeFromPlan(project, "plan", device.id);
    expect(removed.plans[0].placements[device.id]).toBeUndefined();
    expect(removed.devices).toContainEqual(device);
  });

  it("turns a camera and keeps its direction between 0 and 359°", () => {
    const p = blankProject("plan");
    const camera = makeDevice("camera", "CAM");
    camera.cameraDirection = 350;
    p.devices.push(camera);
    expect(turnCamera(p, camera.id, 15).devices[0].cameraDirection).toBe(5);
  });
});
