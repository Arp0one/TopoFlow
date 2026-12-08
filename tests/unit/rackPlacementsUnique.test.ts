import { describe, expect, it } from "vitest";
import { blankProject, duplicateRackPlacementIds, makeDevice, parseProject } from "../../src/domain/model";
import { MAX_RACK_UNITS, mountInRack, resizeDevice, resizeRack } from "../../src/domain/racks";

const setup = () => {
  const p = blankProject("unique");
  const a = makeDevice("rack", "A");
  const b = makeDevice("rack", "B");
  a.rackUnits = 12;
  b.rackUnits = 12;
  const sw = makeDevice("switch", "SW");
  p.devices.push(a, b, sw);
  [a, b, sw].forEach((d, i) => (p.view.positions[d.id] = { x: i * 300, y: 0 }));
  return { p: mountInRack(p, sw.id, a.id, 3), a, b, sw };
};

describe("one rack per device", () => {
  it("moving a device to another rack replaces its placement", () => {
    const { p, b, sw } = setup();
    const next = mountInRack(p, sw.id, b.id, 5);
    expect(Object.keys(next.rackPlacements)).toEqual([sw.id]);
    expect(next.rackPlacements[sw.id]).toMatchObject({ rackId: b.id, start: 5 });
  });

  it("finds a device listed twice under rackPlacements in raw JSON", () => {
    const { p, a, b, sw } = setup();
    const json = JSON.stringify(p).replace(`"rackPlacements":{`, `"rackPlacements":{"${sw.id}":{"rackId":"${b.id}","start":1,"height":1},`);
    expect(duplicateRackPlacementIds(json)).toEqual([sw.id]);
    // JSON keeps the last entry: the device ends up in a single rack.
    expect(parseProject(JSON.parse(json)).rackPlacements[sw.id].rackId).toBe(a.id);
    expect(duplicateRackPlacementIds(JSON.stringify(p))).toEqual([]);
    expect(duplicateRackPlacementIds('{"name":"x \\"rackPlacements\\""}')).toEqual([]);
  });

  it(`racks and devices stop at ${MAX_RACK_UNITS}U, also on import`, () => {
    const { p, a, sw } = setup();
    expect(() => resizeRack(p, a.id, 53)).toThrow("1 à 52");
    expect(resizeRack(p, a.id, 52).project.devices.find((d) => d.id === a.id)?.rackUnits).toBe(52);
    expect(() => resizeDevice(resizeRack(p, a.id, 52).project, sw.id, 53)).toThrow();
    const tooTall = { ...p, devices: p.devices.map((d) => (d.id === a.id ? { ...d, rackUnits: 60 } : d)) };
    expect(() => parseProject(JSON.parse(JSON.stringify(tooTall)))).toThrow();
  });
});
