import { describe, expect, it } from "vitest";
import { blankProject, makeDevice, makePort, type Project } from "../../src/domain/model";
import {
  addPhysicalLink,
  cableTypesBetween,
  NEW_PORT,
  plugDevices,
  linkOnPort,
  removePhysicalLink,
  setPhysicalLinkType,
  supportsPhysicalCable,
} from "../../src/domain/physicalLinks";

/** Two switches with one RJ45 port and one SFP+ cage each. */
function switches(): Project {
  const p = blankProject("brassage");
  for (const id of ["a", "b"]) {
    const device = makeDevice("switch", `SW-${id}`);
    device.id = id;
    device.ports = [
      { ...makePort("1"), id: `${id}-rj45`, type: "RJ45" },
      { ...makePort("2"), id: `${id}-sfp`, type: "SFP+" },
    ];
    p.devices.push(device);
    p.view.positions[id] = { x: 0, y: 0 };
  }
  return p;
}

describe("patch cords between ports", () => {
  it("offers copper between RJ45 ports, fibre or DAC between SFP cages, nothing across", () => {
    const p = switches();
    const [rj45, sfp] = p.devices[0].ports;
    expect(cableTypesBetween(rj45, p.devices[1].ports[0])).toEqual(["RJ45 cuivre"]);
    expect(cableTypesBetween(sfp, p.devices[1].ports[1])).toEqual(["Fibre multimode", "Fibre monomode", "DAC / Twinax", "AOC"]);
    expect(cableTypesBetween(rj45, sfp)).toEqual([]);
  });

  it("plugs, finds, retypes and unplugs a cord", () => {
    const p = switches();
    const a = { deviceId: "a", portId: "a-sfp" };
    const b = { deviceId: "b", portId: "b-sfp" };
    const { project, id } = addPhysicalLink(p, a, b, "Fibre monomode")!;
    expect(linkOnPort(project, b)?.id).toBe(id);
    expect(setPhysicalLinkType(project, id, "DAC / Twinax")!.physicalLinks[0].cableType).toBe("DAC / Twinax");
    // Copper does not fit SFP cages: refused.
    expect(setPhysicalLinkType(project, id, "RJ45 cuivre")).toBeUndefined();
    expect(removePhysicalLink(project, id).physicalLinks).toEqual([]);
  });

  it("refuses a port that does not exist", () => {
    expect(addPhysicalLink(switches(), { deviceId: "a", portId: "missing" }, { deviceId: "b", portId: "b-sfp" }, "DAC / Twinax")).toBeUndefined();
  });
});

describe("cables and ports", () => {
  const port = (type: "RJ45" | "SFP+" | "Mini-SAS HD") => ({ ...makePort("p"), type });
  it("matches each cable to the ports it plugs into", () => {
    expect(supportsPhysicalCable(port("RJ45"), "RJ45 cuivre")).toBe(true);
    expect(supportsPhysicalCable(port("RJ45"), "Fibre multimode")).toBe(false);
    expect(supportsPhysicalCable(port("SFP+"), "AOC")).toBe(true);
    expect(supportsPhysicalCable(port("Mini-SAS HD"), "SAS cuivre")).toBe(true);
    expect(supportsPhysicalCable(port("SFP+"), "SAS cuivre")).toBe(false);
  });
});

describe("cables drawn on the diagram", () => {
  it("gives a port to a device that has none", () => {
    const p = blankProject("p");
    const sw = makeDevice("switch", "SW");
    const printer = makeDevice("printer", "Printer");
    sw.ports = [makePort("1")];
    printer.ports = [];
    p.devices.push(sw, printer);
    const result = plugDevices(p, { deviceId: sw.id, portId: sw.ports[0].id }, { deviceId: printer.id, portId: NEW_PORT }, "RJ45 cuivre");
    expect(result?.project.physicalLinks).toHaveLength(1);
    expect(result?.project.devices[1].ports[0].type).toBe("RJ45");
  });

  it("refuses a cable that does not fit a port", () => {
    const p = blankProject("p");
    const a = makeDevice("switch", "A");
    const b = makeDevice("switch", "B");
    a.ports = [makePort("1")];
    b.ports = [makePort("1")];
    p.devices.push(a, b);
    expect(plugDevices(p, { deviceId: a.id, portId: a.ports[0].id }, { deviceId: b.id, portId: b.ports[0].id }, "AOC")).toBeUndefined();
  });
});
