import { describe, expect, it } from "vitest";
import { blankProject, makeDevice, type Project } from "../../src/domain/model";
import { addRack, createRackDevice, describeMoved, rackUsedUnits, removeFromRack, updatePort } from "../../src/domain/rackEditing";
import { freeStarts, rackPlacement } from "../../src/domain/racks";

const withRack = (): { project: Project; rackId: string } => {
  const { project, rack } = addRack(blankProject("test"), "Baie 1");
  return { project, rackId: rack.id };
};

describe("rack editing", () => {
  it("adds a 24U rack, three per row", () => {
    let project = blankProject("test");
    for (const name of ["A", "B", "C", "D"]) project = addRack(project, name).project;
    const rack = project.devices[3];
    expect(rack.rackUnits).toBe(24);
    expect(project.view.positions[rack.id]).toEqual({ x: 100, y: 1280 });
  });

  it("mounts a new device with its ports, a 48-port patch panel on 2U", () => {
    const { project, rackId } = withRack();
    const draft = { type: "patch" as const, name: "Panneau", portGroups: [{ count: 48, type: "rj45-1g" as never }], inTopology: false };
    const { project: next, device } = createRackDevice(project, draft, rackId, false);
    expect(device.ports).toHaveLength(48);
    expect(rackPlacement(next, device.id)?.height).toBe(2);
    expect(rackUsedUnits(next, rackId)).toBe(2);
  });

  it("lists the free places of a rack from the top down, and mounts a new device where the person chose", () => {
    const { project, rackId } = withRack();
    const draft = { type: "switch" as const, name: "SW", portGroups: [], inTopology: false };
    expect(freeStarts(project, rackId, 1)).toEqual(Array.from({ length: 24 }, (_, index) => 24 - index));
    const { project: next, device } = createRackDevice(project, draft, rackId, false, 20);
    expect(rackPlacement(next, device.id)).toMatchObject({ start: 20, height: 1 });
    // U20 is taken: a 2U device can start at U21 (U21–U22) or at U18 (U18–U19), not at U19 or U20.
    const starts = freeStarts(next, rackId, 2);
    expect(starts.slice(0, 4)).toEqual([23, 22, 21, 18]);
    expect(starts).not.toContain(19);
    expect(() => createRackDevice(next, draft, rackId, false, 20)).toThrow();
  });

  it("takes a device out of its rack without deleting it", () => {
    const { project, rackId } = withRack();
    const draft = { type: "switch" as const, name: "SW", portGroups: [], inTopology: true };
    const { project: mounted, device } = createRackDevice(project, draft, rackId, false);
    const next = removeFromRack(mounted, device.id);
    expect(rackPlacement(next, device.id)).toBeUndefined();
    expect(next.devices.some((item) => item.id === device.id)).toBe(true);
    expect(removeFromRack(next, device.id)).toBe(next);
  });

  it("changes one port only", () => {
    const device = makeDevice("switch", "SW");
    const project = { ...blankProject("test"), devices: [device] };
    const [first, second] = device.ports;
    const next = updatePort(project, device.id, first.id, { poe: true });
    expect(next.devices[0].ports[0].poe).toBe(true);
    expect(next.devices[0].ports[1]).toEqual(second);
  });

  it("names where moved devices ended up", () => {
    const { project, rackId } = withRack();
    const { project: next, device } = createRackDevice(project, { type: "switch", name: "SW", portGroups: [], inTopology: true }, rackId, false);
    expect(describeMoved(next, [device.id])).toBe(`SW (U${next.rackPlacements[device.id].start})`);
  });
});
