import { describe, expect, it } from "vitest";
import { blankProject, floorPlanSchema, makeDevice } from "../../src/domain/model";
import { DROP_CEILING_LOSS_DB, MOUNT_HEIGHT_M, deviceMounting, mountHeightM, offeredMountings, snapToWall } from "../../src/domain/mounting";
import { ANNOUNCED_AREA_DBM, areaRadiusMeters, planAccessPoints, signalAt } from "../../src/domain/wifiCoverage";
import { planItems3d } from "../../src/domain/plan3d";

const plan = (walls: { x1: number; y1: number; x2: number; y2: number; thicknessMeters?: number }[] = []) =>
  floorPlanSchema.parse({ id: "rdc", name: "RDC", building: "", width: 1000, height: 600, pixelsPerMeter: 50, walls });

describe("mounting", () => {
  it("defaults to the ceiling for access points and the wall for cameras", () => {
    expect(deviceMounting(makeDevice("wifi", "AP"))).toBe("ceiling");
    expect(deviceMounting(makeDevice("camera", "Cam"))).toBe("wall");
    expect(deviceMounting(makeDevice("switch", "SW"))).toBeUndefined();
    expect(mountHeightM({ ...makeDevice("wifi", "AP"), mounting: "wall" })).toBe(MOUNT_HEIGHT_M.wall);
    expect(mountHeightM(makeDevice("switch", "SW"))).toBe(0);
  });

  it("fixes a device on the face of the nearest wall, facing the room", () => {
    // Horizontal wall at y = 300, 0.2 m thick (10 px); dropped 30 px below it.
    const floor = plan([{ x1: 0, y1: 300, x2: 1000, y2: 300, thicknessMeters: 0.2 }]);
    const snapped = snapToWall(floor, { x: 400, y: 330 }, 40);
    expect(snapped?.centre.x).toBeCloseTo(400);
    expect(snapped?.centre.y).toBeCloseTo(300 + 5 + 40 / 6);
    expect(snapped?.facing).toBeCloseTo(90);
    // Above the wall: on the other face, looking up.
    expect(snapToWall(floor, { x: 400, y: 270 }, 40)?.facing).toBeCloseTo(270);
    // Too far (over 1.5 m = 75 px): left where it was dropped.
    expect(snapToWall(floor, { x: 400, y: 400 }, 40)).toBeUndefined();
  });

  it("raises mounted devices in the 3D plan", () => {
    const ap = makeDevice("wifi", "AP");
    const project = { ...blankProject(), devices: [ap] };
    const [item] = planItems3d(project, { ...plan(), placements: { [ap.id]: { x: 0, y: 0 } } });
    expect(item.elevation).toBeCloseTo(MOUNT_HEIGHT_M.ceiling * 50);
  });
});

describe("announced coverage area", () => {
  it("reaches the design level at the edge of the announced disc, without walls", () => {
    const ap = makeDevice("wifi", "AP");
    const project = { ...blankProject(), devices: [{ ...ap, wifiCoverageArea: 250, wifiPower: 30 }] };
    const floor = { ...plan(), placements: { [ap.id]: { x: 480, y: 280 } } };
    for (const band of ["2.4", "5", "6"] as const) {
      const [point] = planAccessPoints(project, floor, band);
      expect(point.radius).toBeCloseTo(areaRadiusMeters(250));
      const edge = { x: point.x + (point.radius ?? 0) * 50, y: point.y };
      expect(signalAt(point, edge, floor, band)).toBeCloseTo(ANNOUNCED_AREA_DBM, 5);
      // Further than the disc: weaker.
      expect(signalAt(point, { x: edge.x + 100, y: edge.y }, floor, band)).toBeLessThan(ANNOUNCED_AREA_DBM);
    }
  });

  it("follows the transmit power when no area is given", () => {
    const ap = { ...makeDevice("wifi", "AP"), wifiPower: 17 };
    const project = { ...blankProject(), devices: [ap] };
    const [point] = planAccessPoints(project, { ...plan(), placements: { [ap.id]: { x: 0, y: 0 } } }, "5");
    expect(point.power).toBe(17);
    expect(point.radius).toBeUndefined();
  });
});

describe("other mountings", () => {
  it("gives each mounting its usual height, unless a height is typed", () => {
    const desk = { ...makeDevice("wifi", "AP"), mounting: "desk" as const };
    expect(mountHeightM(desk)).toBe(MOUNT_HEIGHT_M.desk);
    expect(mountHeightM({ ...desk, mountHeight: 1.2 })).toBe(1.2);
  });

  it("keeps the false ceiling and the desk for access points", () => {
    expect(offeredMountings("wifi")).toContain("dropCeiling");
    expect(offeredMountings("camera")).toEqual(["ceiling", "wall", "mast"]);
  });

  it("weakens an access point hidden in a false ceiling", () => {
    const project = blankProject("p");
    const device = makeDevice("wifi", "AP");
    project.devices.push(device);
    const floor = plan();
    floor.placements[device.id] = { x: 100, y: 100 };
    project.plans.push(floor);
    const open = planAccessPoints(project, floor, "5")[0].power;
    device.mounting = "dropCeiling";
    expect(planAccessPoints(project, floor, "5")[0].power).toBe(open - DROP_CEILING_LOSS_DB);
  });
});
