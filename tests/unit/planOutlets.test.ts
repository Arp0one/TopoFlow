import { describe, expect, it } from "vitest";
import { blankProject, type FloorPlan, type Project } from "../../src/domain/model";
import { addOutlet, moveOutlet, nextOutletLabel, removeOutlet, updateOutlet } from "../../src/domain/planOutlets";

const plan = (id: string): FloorPlan => ({
  id,
  name: id,
  building: "",
  width: 1000,
  height: 600,
  pixelsPerMeter: 50,
  showDimensions: true,
  backgroundType: "none",
  // One horizontal wall, 12 cm thick, along y = 300.
  walls: [{ x1: 100, y1: 300, x2: 900, y2: 300, thicknessMeters: 0.12 }],
  placements: {},
});
const project = (): Project => ({ ...blankProject("prises"), plans: [plan("rdc"), plan("etage")] });
const outlets = (p: Project, planId: string) => p.plans.find((item) => item.id === planId)?.outlets ?? [];

describe("wall outlets on floor plans", () => {
  it("numbers each kind in sequence across the plans of the project", () => {
    let p = project();
    expect(nextOutletLabel(p, "power")).toBe("P01");
    p = addOutlet(p, "rdc", "power", { x: 200, y: 280 })!.project;
    p = addOutlet(p, "etage", "power", { x: 200, y: 280 })!.project;
    p = addOutlet(p, "etage", "network", { x: 400, y: 280 })!.project;
    expect(outlets(p, "rdc").map((outlet) => outlet.label)).toEqual(["P01"]);
    expect(outlets(p, "etage").map((outlet) => outlet.label)).toEqual(["P02", "R01"]);
    // A label typed by hand counts too: the next one follows the highest number.
    const id = outlets(p, "rdc")[0].id;
    p = updateOutlet(p, "rdc", id, { label: "P10" });
    expect(nextOutletLabel(p, "power")).toBe("P11");
  });

  it("always puts an outlet on the face of the nearest wall, however far, facing the room; never with no wall", () => {
    let p = project();
    const { project: next, id } = addOutlet(p, "rdc", "power", { x: 300, y: 260 })!;
    p = next;
    // On the wall's upper face: the wall is 12 cm thick at 50 px/m, 3 px on each side of y = 300.
    expect(outlets(p, "rdc")[0]).toMatchObject({ x: 300, y: 297, facing: 270 });
    p = moveOutlet(p, "rdc", id, { x: 500, y: 320 });
    expect(outlets(p, "rdc")[0]).toMatchObject({ x: 500, y: 303, facing: 90 });
    // Far from the wall, it still goes on it: an outlet does not stand in the air.
    p = moveOutlet(p, "rdc", id, { x: 500, y: 550 });
    expect(outlets(p, "rdc")[0]).toMatchObject({ x: 500, y: 303, facing: 90 });
    // A plan without walls takes no outlet.
    const bare: Project = { ...p, plans: [{ ...plan("vide"), walls: [] }] };
    expect(addOutlet(bare, "vide", "power", { x: 100, y: 100 })).toBeUndefined();
  });

  it("keeps the UPS mark to electrical sockets, changes the count and removes an outlet", () => {
    let p = project();
    const { project: next, id } = addOutlet(p, "rdc", "power", { x: 300, y: 260 })!;
    p = updateOutlet(next, "rdc", id, { ups: true, count: 2 });
    expect(outlets(p, "rdc")[0]).toMatchObject({ ups: true, count: 2 });
    p = updateOutlet(p, "rdc", id, { kind: "network" });
    expect(outlets(p, "rdc")[0].ups).toBeUndefined();
    p = removeOutlet(p, "rdc", id);
    expect(outlets(p, "rdc")).toEqual([]);
  });
});
