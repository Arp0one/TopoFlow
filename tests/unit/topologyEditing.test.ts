import { describe, expect, it } from "vitest";
import { GRID_SIZE, proposeMove } from "../../src/domain/layout";
import { blankProject, makeDevice, ZONE_MIN_SIZE, type Project } from "../../src/domain/model";
import {
  addDevice,
  addZone,
  alignDevices,
  connectDevices,
  finishDrag,
  reconnectCable,
  toggleVirtualMachines,
  updateCable,
  updateDevice,
  updateZone,
  zoneSide,
} from "../../src/domain/topologyEditing";

function twoSwitches(): Project {
  const p = blankProject("schema");
  const a = makeDevice("switch", "SW-A");
  const b = makeDevice("switch", "SW-B");
  a.id = "a";
  b.id = "b";
  p.devices.push(a, b);
  p.view.positions = { a: { x: 0, y: 0 }, b: { x: 400, y: 200 } };
  return p;
}

describe("editing the topology", () => {
  it("adds a device on the grid", () => {
    const p = blankProject("schema");
    p.view.snap = true;
    const { project, device } = addDevice(p, "switch", "SW-1", { x: 50, y: 70 }, true);
    expect(project.devices).toContainEqual(device);
    const position = project.view.positions[device.id];
    expect(position).toEqual({ x: Math.round(50 / GRID_SIZE) * GRID_SIZE, y: Math.round(70 / GRID_SIZE) * GRID_SIZE });
  });

  it("puts a virtual machine dropped on a hypervisor inside it", () => {
    const p = blankProject("schema");
    const host = makeDevice("hypervisor", "HV-1");
    p.devices.push(host);
    p.view.positions[host.id] = { x: 0, y: 0 };
    const { project, device } = addDevice(p, "vm", "VM-1", { x: 20, y: 20 }, true);
    expect(project.devices.find((d) => d.id === device.id)!.hostId).toBe(host.id);
  });

  it("connects two devices once, never a device to itself", () => {
    const p = twoSwitches();
    expect(connectDevices(p, { source: "a", target: "a" })).toBeUndefined();
    const result = connectDevices(p, { source: "a", target: "b", sourceSide: "right", targetSide: "left" })!;
    expect(result.project.connections).toHaveLength(1);
    expect(result.project.connections[0]).toMatchObject({ id: result.id, source: "a", target: "b", sourceSide: "right" });
  });

  it("keeps the port of the unchanged end when a cable end moves", () => {
    const p = twoSwitches();
    const c = makeDevice("switch", "SW-C");
    c.id = "c";
    p.devices.push(c);
    p.view.positions.c = { x: 800, y: 0 };
    const { project, id } = connectDevices(p, { source: "a", target: "b" })!;
    project.connections[0] = { ...project.connections[0], sourcePort: "pa", targetPort: "pb" };
    const moved = reconnectCable(project, id, { source: "a", target: "c" }).connections[0];
    expect(moved).toMatchObject({ target: "c", sourcePort: "pa", targetPort: undefined });
  });

  it("aligns devices on their left edge", () => {
    const aligned = alignDevices(twoSwitches(), ["a", "b"], "left")!;
    expect(aligned.view.positions.b.x).toBe(0);
  });

  it("folds and unfolds the virtual machines of a hypervisor", () => {
    const p = blankProject("schema");
    const host = makeDevice("hypervisor", "HV-1");
    p.devices.push(host);
    const folded = toggleVirtualMachines(p, host.id);
    expect(folded.devices[0].vmCollapsed).toBe(!host.vmCollapsed);
  });
});

describe("properties panel changes", () => {
  it("keeps other fields and clears the site with an empty value", () => {
    const start = blankProject("Test");
    const { project, device } = addDevice(start, "switch", "SW", { x: 0, y: 0 }, false);
    const placed = updateDevice(project, device.id, { siteId: "site-1", notes: "n" });
    expect(placed.devices[0]).toMatchObject({ name: "SW", siteId: "site-1", notes: "n" });
    expect(updateDevice(placed, device.id, { notes: "m" }).devices[0].siteId).toBe("site-1");
    expect(updateDevice(placed, device.id, { siteId: "" }).devices[0].siteId).toBeUndefined();
  });

  it("returns the same project for an unknown device", () => {
    const start = blankProject("Test");
    expect(updateDevice(start, "absent", { notes: "n" })).toBe(start);
  });

  it("creates a zone on the grid and changes only that zone", () => {
    const start = blankProject("Test");
    const first = addZone(start, { x: 33, y: 95 }, "A");
    const second = addZone(first.project, { x: 0, y: 0 }, "B");
    const position = first.project.view.positions[first.id];
    expect(position.x % 32).toBe(0);
    expect(position.y % 32).toBe(0);
    const renamed = updateZone(second.project, second.id, { name: "C" });
    expect(renamed.containers.map((zone) => zone.name)).toEqual(["A", "C"]);
  });

  it("keeps a zone's sides on the grid and within bounds", () => {
    expect(zoneSide(0)).toBe(384);
    expect(zoneSide(10)).toBe(ZONE_MIN_SIZE);
    expect(zoneSide(500) % 32).toBe(0);
    expect(zoneSide(99999)).toBe(9984);
  });

  it("changes one cable only", () => {
    let project = blankProject("Test");
    const a = addDevice(project, "switch", "A", { x: 0, y: 0 }, false);
    const b = addDevice(a.project, "switch", "B", { x: 400, y: 0 }, false);
    const cable = connectDevices(b.project, { source: a.device.id, target: b.device.id })!;
    project = updateCable(cable.project, cable.id, { label: "Trunk" });
    expect(project.connections[0].label).toBe("Trunk");
    expect(updateCable(project, "absent", { label: "x" }).connections[0].label).toBe("Trunk");
  });
});

describe("finishDrag", () => {
  function hostAndVm(): Project {
    const p = blankProject("schema");
    const host = makeDevice("hypervisor", "ESXi");
    const vm = makeDevice("vm", "VM");
    host.id = "host";
    vm.id = "vm";
    p.devices.push(host, vm);
    p.view.positions = { host: { x: 0, y: 0 }, vm: { x: 900, y: 900 } };
    return p;
  }

  it("does nothing when no position changed", () => {
    const p = hostAndVm();
    expect(finishDrag(p, "vm", p.view.positions.vm, p.view.positions, p.view.positions)).toBeUndefined();
  });

  it("keeps the accepted positions of an ordinary move", () => {
    const p = hostAndVm();
    const accepted = { ...p.view.positions, host: { x: 64, y: 0 } };
    expect(finishDrag(p, "host", accepted.host, accepted, accepted)?.view.positions.host).toEqual({ x: 64, y: 0 });
  });

  it("puts a virtual machine dropped on a hypervisor inside it", () => {
    const p = hostAndVm();
    const accepted = { ...p.view.positions, vm: { x: 20, y: 80 } };
    const next = finishDrag(p, "vm", accepted.vm, accepted, accepted);
    expect(next?.devices.find((device) => device.id === "vm")?.hostId).toBe("host");
  });

  it("takes a virtual machine dropped elsewhere out of its host", () => {
    const p = hostAndVm();
    p.devices[1].hostId = "host";
    const accepted = { ...p.view.positions, vm: { x: 1200, y: 1200 } };
    const next = finishDrag(p, "vm", accepted.vm, accepted, accepted);
    expect(next?.devices.find((device) => device.id === "vm")?.hostId).toBeUndefined();
  });
});

describe("zones moving with their content", () => {
  function zoneWithDevice(moveContent: boolean): Project {
    const p = blankProject("schema");
    const inside = makeDevice("switch", "Inside");
    const outside = makeDevice("switch", "Outside");
    inside.id = "inside";
    outside.id = "outside";
    p.devices.push(inside, outside);
    p.containers.push({ id: "zone", name: "DMZ", color: "#5b879a", width: 576, height: 352, moveContent });
    p.view.positions = { zone: { x: 0, y: 0 }, inside: { x: 64, y: 64 }, outside: { x: 1200, y: 64 } };
    return p;
  }

  it("takes along the devices standing in the zone when asked", () => {
    const moved = proposeMove(zoneWithDevice(true), { zone: { x: 64, y: 32 } });
    expect(moved?.inside).toEqual({ x: 128, y: 96 });
    expect(moved?.outside).toEqual({ x: 1200, y: 64 });
  });

  it("leaves them in place by default", () => {
    expect(proposeMove(zoneWithDevice(false), { zone: { x: 64, y: 32 } })?.inside).toEqual({ x: 64, y: 64 });
  });
});
