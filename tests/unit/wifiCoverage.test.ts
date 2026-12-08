import { describe, expect, it } from "vitest";
import { blankProject, floorPlanSchema, makeDevice, parseProject } from "../../src/domain/model";
import { coverageColor, coverageGrid, maxRangeMeters, planAccessPoints, signalAt, wallLoss } from "../../src/domain/wifiCoverage";

const plan = (walls: { x1: number; y1: number; x2: number; y2: number; thicknessMeters?: number }[] = []) =>
  floorPlanSchema.parse({ id: "rdc", name: "RDC", building: "", width: 1000, height: 600, pixelsPerMeter: 50, walls });

describe("Wi-Fi coverage", () => {
  it("weakens with distance", () => {
    const ap = { x: 100, y: 300, power: 20 };
    const near = signalAt(ap, { x: 150, y: 300 }, plan(), "2.4");
    const far = signalAt(ap, { x: 600, y: 300 }, plan(), "2.4");
    // 1 m from a 20 dBm access point at 2.4 GHz: about −20 dBm (free-space loss of 40 dB).
    expect(near).toBeCloseTo(-20, 0);
    expect(far).toBeLessThan(near - 20);
  });

  it("loses more through walls, thick walls and higher bands", () => {
    const ap = { x: 100, y: 300, power: 20 };
    const target = { x: 400, y: 300 };
    const open = signalAt(ap, target, plan(), "2.4");
    const partition = signalAt(ap, target, plan([{ x1: 250, y1: 0, x2: 250, y2: 600, thicknessMeters: 0.07 }]), "2.4");
    const concrete = signalAt(ap, target, plan([{ x1: 250, y1: 0, x2: 250, y2: 600, thicknessMeters: 0.3 }]), "2.4");
    expect(open - partition).toBeCloseTo(wallLoss(0.07, "2.4"));
    expect(concrete).toBeLessThan(partition);
    expect(wallLoss(0.2, "5")).toBeGreaterThan(wallLoss(0.2, "2.4"));
    // A wall beside the path does not count.
    expect(signalAt(ap, target, plan([{ x1: 250, y1: 0, x2: 250, y2: 200 }]), "2.4")).toBeCloseTo(open);
  });

  it("maps levels to colours and leaves unreachable cells empty", () => {
    expect(coverageColor(-45)).toBe("#1a9641");
    expect(coverageColor(-72)).toBe("#fdae61");
    expect(coverageColor(-95)).toBeUndefined();
    const floor = plan();
    const grid = coverageGrid(floor, [{ device: makeDevice("wifi", "AP"), x: 50, y: 50, power: 1 }], "6");
    expect(grid.columns * grid.cell).toBeGreaterThanOrEqual(1000);
    expect(Math.max(...grid.values)).toBeGreaterThan(-85);
    expect(grid.values[grid.values.length - 1]).toBe(-Infinity);
    expect(maxRangeMeters(1, "6")).toBeLessThan(20);
  });

  it("finds the access points of a plan with their power, and keeps old projects loading", () => {
    const p = blankProject();
    const ap = makeDevice("wifi", "Borne");
    ap.wifiPower = 17;
    const sw = makeDevice("switch", "Switch");
    p.devices.push(ap, sw);
    p.view.positions[ap.id] = { x: 0, y: 0 };
    p.view.positions[sw.id] = { x: 400, y: 0 };
    const floor = { ...plan(), placements: { [ap.id]: { x: 80, y: 280 }, [sw.id]: { x: 500, y: 100 } } };
    p.plans.push(floor);
    expect(planAccessPoints(p, floor, "5")).toMatchObject([{ device: ap, x: 100, y: 300, power: 17 }]);
    const reloaded = parseProject(JSON.parse(JSON.stringify(p)));
    expect(reloaded.devices.find((device) => device.id === ap.id)?.wifiPower).toBe(17);
  });
});
