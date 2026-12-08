import { describe, expect, it } from "vitest";
import { blankProject, floorPlanSchema, makeDevice } from "../../src/domain/model";
import { planItems3d, projectPlanPoint, rackHeightM, walls3d } from "../../src/domain/plan3d";

function plan() {
  return floorPlanSchema.parse({
    id: "rdc",
    name: "RDC",
    building: "",
    width: 1000,
    height: 600,
    pixelsPerMeter: 50,
    walls: [
      { x1: 100, y1: 100, x2: 900, y2: 100, thicknessMeters: 0.2 },
      { x1: 100, y1: 100, x2: 100, y2: 500 },
    ],
  });
}

describe("3D floor plan", () => {
  it("turns walls into centred segments with their angle and scaled thickness", () => {
    const [top, left] = walls3d(plan());
    expect(top).toMatchObject({ x: 500, y: 100, angle: 0, thickness: 10 });
    // Walls are lengthened by their thickness so that corners stay closed.
    expect(top.length).toBe(810);
    expect(left.angle).toBe(90);
    expect(left.thickness).toBeCloseTo(6);
  });

  it("places devices at the centre of their footprint; racks get their real height", () => {
    const p = blankProject();
    const rack = makeDevice("rack", "Baie");
    rack.rackUnits = 42;
    const sw = makeDevice("switch", "Switch");
    p.devices.push(rack, sw);
    const floor = { ...plan(), placements: { [rack.id]: { x: 200, y: 200 }, [sw.id]: { x: 400, y: 300 } } };
    const [rackItem, switchItem] = planItems3d(p, floor);
    expect(rackItem).toMatchObject({ x: 215, y: 225, width: 30, depth: 50 });
    expect(rackItem.height).toBeCloseTo(rackHeightM(rack) * 50);
    expect(rackHeightM(rack)).toBeCloseTo(1.987, 2);
    expect(switchItem).toMatchObject({ x: 474, y: 334, height: 0 });
  });

  it("projects the plan centre on the screen centre and the top view without distortion", () => {
    const view = { planWidth: 1000, planHeight: 600, k: 1, tilt: 0, yaw: 0, pan: { x: 0, y: 0 }, perspective: 2000, center: { x: 700, y: 450 } };
    expect(projectPlanPoint({ x: 500, y: 300, z: 0 }, view)).toMatchObject({ x: 700, y: 450, depth: 0 });
    expect(projectPlanPoint({ x: 600, y: 400, z: 0 }, view)).toMatchObject({ x: 800, y: 550 });
    // Tilted, a point at the back of the plan recedes (smaller depth) and rises on screen.
    const back = projectPlanPoint({ x: 500, y: 0, z: 0 }, { ...view, tilt: 55 });
    expect(back.depth).toBeLessThan(0);
    expect(back.y).toBeLessThan(450);
  });
});
