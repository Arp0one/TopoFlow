import { describe, it, expect } from "vitest";
import { blankProject, makeDevice, parseProject, removeEntities, replaceDeviceType, duplicateDevices } from "../../src/domain/model";
import { mountInRack, dimensions } from "../../src/domain/racks";
import { normalizeLayout, proposeMove, hasCollisions } from "../../src/domain/layout";
import { routeConnections } from "../../src/domain/routing";
import { renderProjectSvg } from "../../src/features/topology/exportSvg";
import { portDisplayName } from "../../src/domain/ports";
function fixture() {
  const p = blankProject();
  for (const [type, id, x, y] of [
    ["rack", "Baie", 0, 0],
    ["switch", "Switch", 500, 0],
    ["server", "Serveur", 500, 200],
    ["router", "Routeur", 800, 0],
  ] as const) {
    const d = makeDevice(type, id);
    d.id = id;
    if (type === "rack") d.rackUnits = 12;
    p.devices.push(d);
    p.view.positions[id] = { x, y };
  }
  p.connections.push({
    id: "lien",
    source: "Switch",
    target: "Routeur",
    sourceSide: "right",
    targetSide: "left",
    type: "RJ45 cuivre",
    label: "LAN",
    width: 2,
    color: "#4b8293",
    dashed: false,
  });
  return p;
}
describe("rack containment", () => {
  it("places multi-U equipment precisely and rejects occupied units and overflow", () => {
    const p = mountInRack(fixture(), "Serveur", "Baie", 1, 2);
    expect(p.rackPlacements.Serveur).toEqual({ rackId: "Baie", start: 1, height: 2 });
    expect(dimensions(p.devices[2], p.rackPlacements.Serveur).height).toBe(124);
    expect(() => mountInRack(p, "Switch", "Baie", 2)).toThrow(/occupées/);
    expect(() => mountInRack(p, "Switch", "Baie", 12, 2)).toThrow(/capacité/);
    expect(() => mountInRack(p, "Switch", "Baie", 1, -1)).toThrow();
    const q = mountInRack(p, "Switch", "Baie");
    expect(q.rackPlacements.Switch.start).toBe(3);
    expect(hasCollisions(q)).toBe(false);
    expect(() => parseProject(q)).not.toThrow();
  });
  it("keeps racks out of the topology: moving a rack there changes nothing", () => {
    const p = mountInRack(fixture(), "Switch", "Baie", 12);
    const moved = proposeMove(p, { Baie: { x: -400, y: 40 } })!;
    expect(moved.Baie).toEqual(p.view.positions.Baie);
    expect(moved.Switch).toEqual(p.view.positions.Switch);
    expect(routeConnections(p).get("lien")).not.toBeNull();
    expect(() => renderProjectSvg(p)).not.toThrow();
  });
  it("preserves members and connections on deletion, duplication and replacement", () => {
    const p = mountInRack(fixture(), "Switch", "Baie", 12);
    const removed = normalizeLayout(removeEntities(p, ["Baie"]));
    expect(removed.devices.some((d) => d.id === "Switch")).toBe(true);
    expect(removed.rackPlacements.Switch).toBeUndefined();
    expect(removed.connections).toEqual(p.connections);
    expect(() => parseProject(replaceDeviceType(p, "Baie", "server"))).not.toThrow();
    const copy = duplicateDevices(p, ["Baie", "Switch"]).project;
    const switchCopy = copy.devices.find((d) => d.name === "Switch — copie")!;
    const rackCopy = copy.devices.find((d) => d.name === "Baie — copie")!;
    expect(copy.rackPlacements[switchCopy.id]?.rackId).toBe(rackCopy.id);
    expect(() => parseProject(copy)).not.toThrow();
  });
  it("refuses shrinking a rack under occupied units and overlapping imported assignments", () => {
    const p = mountInRack(fixture(), "Switch", "Baie", 12);
    expect(() =>
      normalizeLayout({
        ...p,
        devices: p.devices.map((d) => (d.id === "Baie" ? { ...d, rackUnits: 10 } : d)),
      }),
    ).toThrow(/capacité/);
    expect(() =>
      parseProject({
        ...p,
        rackPlacements: { ...p.rackPlacements, Serveur: { rackId: "Baie", start: 12, height: 1 } },
      }),
    ).toThrow(/occupées/);
  });
  it("renames generated names but preserves custom names", () => {
    const p = fixture();
    const d = makeDevice("router", "Routeur 2");
    p.devices.push(d);
    p.view.positions[d.id] = { x: 1000, y: 1000 };
    expect(replaceDeviceType(p, d.id, "firewall").devices.find((x) => x.id === d.id)?.name).toBe("Pare-feu");
    d.autoNamed = false;
    d.name = "Arrivée Orange Paris";
    expect(replaceDeviceType(p, d.id, "firewall").devices.find((x) => x.id === d.id)?.name).toBe(d.name);
  });
});

describe("rack dimensions", () => {
  it("uses resized geometry for collision checks, routing and exports", () => {
    const p = fixture();
    p.devices = p.devices.filter((d) => d.type !== "rack");
    // A typed size (the properties panel turns the automatic height off).
    p.devices[0].width = 360;
    p.devices[0].height = 160;
    p.devices[0].autoHeight = undefined;
    const next = normalizeLayout(p);
    expect(dimensions(next.devices[0])).toEqual({ width: 360, height: 160 });
    expect(hasCollisions(next)).toBe(false);
    expect(routeConnections(next).get("lien")).not.toBeNull();
    // Uniform scale (text keeps its proportions); the outline covers the whole 360 × 160 card.
    expect(renderProjectSvg(next).svg).toContain("scale(1.5)");
    expect(renderProjectSvg(next).svg).toContain(`height="${160 / 1.5}"`);
  });
});

describe("rack port naming", () => {
  it("knows ports by their number; only names typed by the user are labels", () => {
    const sw = makeDevice("switch", "SW");
    expect(sw.ports[0].name).toBe("");
    expect(portDisplayName(sw, sw.ports[6].id)).toBe("7");
    sw.ports[6] = { ...sw.ports[6], name: "Gi1/0/7" };
    sw.ports[1] = { ...sw.ports[1], name: "eth1" };
    sw.ports[2] = { ...sw.ports[2], name: "Uplink" };
    expect(portDisplayName(sw, sw.ports[6].id)).toBe("7");
    expect(portDisplayName(sw, sw.ports[1].id)).toBe("2");
    expect(portDisplayName(sw, sw.ports[2].id)).toBe("3 · Uplink");
    expect(portDisplayName(sw, "missing")).toBe("?");
  });
});

describe("Hauteur minimale selon les ports", async () => {
  const { blankProject, makePort } = await import("../../src/domain/model");
  const { minRackUnits, mountInRack, fitRackHeights, portLayout } = await import("../../src/domain/racks");
  const { setPortGroups, portGroups } = await import("../../src/domain/ports");
  const ports = (...groups: [string, number][]) =>
    groups.flatMap(([type, count]) => Array.from({ length: count }, (_, i) => ({ ...makePort(`${type}-${i + 1}`), type: type as "RJ45" })));
  const setup = (ports: number) => {
    const p = blankProject("u");
    const rack = makeDevice("rack", "R");
    rack.rackUnits = 6;
    const sw = makeDevice("switch", "SW");
    sw.ports = Array.from({ length: ports }, (_, i) => makePort(`${i + 1}`));
    p.devices.push(rack, sw);
    p.view.positions[rack.id] = { x: 0, y: 0 };
    p.view.positions[sw.id] = { x: 400, y: 0 };
    return { p, rack, sw };
  };
  it("lays out up to 24 ports on one row, then odd ports on top and even ports below", () => {
    expect(portLayout(ports(["RJ45", 24]))).toMatchObject({ rows: 1, columns: 24 });
    const layout = portLayout(ports(["RJ45", 48]));
    expect(layout).toMatchObject({ rows: 2, columns: 24 });
    expect([0, 1, 2, 3, 46, 47].map((i) => layout.cells[i])).toEqual([
      { row: 1, column: 1 },
      { row: 2, column: 1 },
      { row: 1, column: 2 },
      { row: 2, column: 2 },
      { row: 1, column: 24 },
      { row: 2, column: 24 },
    ]);
    expect(portLayout(ports(["RJ45", 96])).rows).toBe(4);
    expect(minRackUnits(setup(48).sw)).toBe(1);
    expect(minRackUnits(setup(96).sw)).toBe(2);
  });
  it("keeps 48 RJ45 + 4 SFP+ uplinks in one unit, the uplinks after an empty column", () => {
    const layout = portLayout(ports(["RJ45", 48], ["SFP+", 4]));
    expect(layout).toMatchObject({ rows: 2, columns: 27 });
    expect(layout.cells[48]).toEqual({ row: 1, column: 26 });
    expect(layout.cells[51]).toEqual({ row: 2, column: 27 });
    expect(portLayout(ports(["RJ45", 8], ["SFP", 2])).cells[8]).toEqual({ row: 1, column: 10 });
  });
  it("resizes port groups at once, keeping cabled ports and refusing to drop them", () => {
    const { p, sw } = setup(8);
    const other = makeDevice("server", "SRV");
    p.devices.push(other);
    p.physicalLinks.push({
      id: "l",
      sourceDeviceId: sw.id,
      sourcePortId: sw.ports[5].id,
      targetDeviceId: other.id,
      targetPortId: other.ports[0].id,
      cableType: "RJ45 cuivre",
      label: "",
    });
    const next = setPortGroups(p, sw.id, [
      { type: "RJ45", count: 24 },
      { type: "SFP+", count: 4 },
    ]);
    const device = next.devices.find((d) => d.id === sw.id)!;
    expect(portGroups(device.ports)).toEqual([
      { type: "RJ45", count: 24 },
      { type: "SFP+", count: 4 },
    ]);
    expect(device.ports[5].id).toBe(sw.ports[5].id);
    expect(() => setPortGroups(p, sw.id, [{ type: "RJ45", count: 5 }])).toThrow(/raccordé/);
  });
  it("mounts at the minimum height and grows existing placements when ports are added", () => {
    const { p, rack, sw } = setup(96);
    expect(mountInRack(p, sw.id, rack.id, 1, 1).rackPlacements[sw.id].height).toBe(2);
    const legacy = { ...p, rackPlacements: { [sw.id]: { rackId: rack.id, start: 3, height: 1 } } };
    expect(fitRackHeights(legacy).rackPlacements[sw.id]).toEqual({ rackId: rack.id, start: 3, height: 2 });
  });
});

describe("Reducing a rack", async () => {
  const { blankProject } = await import("../../src/domain/model");
  const { resizeRack } = await import("../../src/domain/racks");
  const setup = (placements: [string, number, number][]) => {
    const p = blankProject("r");
    const rack = makeDevice("rack", "R");
    rack.rackUnits = 12;
    p.devices.push(rack);
    for (const [name, start, height] of placements) {
      const d = makeDevice("server", name);
      p.devices.push(d);
      p.rackPlacements[d.id] = { rackId: rack.id, start, height };
    }
    const at = (q: typeof p, name: string) => q.rackPlacements[q.devices.find((d) => d.name === name)!.id];
    return { p, rack, at };
  };
  it("slides overflowing equipment down to the nearest free units, keeping the order", () => {
    const { p, rack, at } = setup([
      ["A", 12, 1],
      ["B", 10, 2],
      ["C", 7, 1],
      ["D", 2, 1],
    ]);
    const { project, moved } = resizeRack(p, rack.id, 8);
    expect([at(project, "A").start, at(project, "B").start, at(project, "C").start, at(project, "D").start]).toEqual([8, 6, 5, 2]);
    expect(moved).toHaveLength(3);
    expect(project.devices.find((d) => d.id === rack.id)!.rackUnits).toBe(8);
  });
  it("refuses only when the equipment does not fit, or a locked device would move", () => {
    const { p, rack, at } = setup([
      ["A", 11, 2],
      ["B", 5, 4],
    ]);
    const fitted = resizeRack(p, rack.id, 6).project;
    expect([at(fitted, "A").start, at(fitted, "B").start]).toEqual([5, 1]);
    expect(() => resizeRack(p, rack.id, 5)).toThrow(/occupent 6U/);
    p.devices.find((d) => d.name === "A")!.locked = true;
    expect(() => resizeRack(p, rack.id, 8)).toThrow(/verrouillé/);
  });
});

describe("Height of an installed device", async () => {
  const { blankProject } = await import("../../src/domain/model");
  const { resizeDevice } = await import("../../src/domain/racks");
  const setup = (capacity: number, placements: [string, number, number][]) => {
    const p = blankProject("h");
    const rack = makeDevice("rack", "R");
    rack.rackUnits = capacity;
    p.devices.push(rack);
    for (const [name, start, height] of placements) {
      const d = makeDevice("switch", name);
      p.devices.push(d);
      p.rackPlacements[d.id] = { rackId: rack.id, start, height };
    }
    const id = (name: string) => p.devices.find((d) => d.name === name)!.id;
    const starts = (q: typeof p) =>
      Object.fromEntries(p.devices.slice(1).map((d) => [d.name, `${q.rackPlacements[d.id].start}/${q.rackPlacements[d.id].height}`]));
    return { p, id, starts };
  };
  it("grows upwards and pushes the equipment above, keeping the order", () => {
    const { p, id, starts } = setup(12, [
      ["SW", 5, 1],
      ["A", 6, 1],
      ["B", 8, 1],
      ["C", 11, 1],
    ]);
    const { project, moved } = resizeDevice(p, id("SW"), 3);
    expect(starts(project)).toEqual({ SW: "5/3", A: "8/1", B: "9/1", C: "11/1" });
    expect(moved).toHaveLength(2);
  });
  it("slides down and pushes the equipment below when the rack top is reached", () => {
    const { p, id, starts } = setup(8, [
      ["LOW", 4, 1],
      ["SW", 7, 1],
      ["TOP", 8, 1],
    ]);
    expect(starts(resizeDevice(p, id("SW"), 3).project)).toEqual({ LOW: "4/1", SW: "5/3", TOP: "8/1" });
    expect(starts(resizeDevice(p, id("SW"), 6).project)).toEqual({ LOW: "1/1", SW: "2/6", TOP: "8/1" });
  });
  it("refuses when the rack lacks room or a locked device would move", () => {
    const { p, id } = setup(4, [
      ["SW", 1, 1],
      ["A", 2, 1],
      ["B", 3, 1],
    ]);
    expect(() => resizeDevice(p, id("SW"), 3)).toThrow(/Place insuffisante/);
    p.devices.find((d) => d.name === "A")!.locked = true;
    expect(() => resizeDevice(p, id("SW"), 2)).toThrow(/verrouillé/);
  });
});

describe("Équipement de baie hors topologie", async () => {
  const { blankProject, parseProject } = await import("../../src/domain/model");
  const { topologyProjection } = await import("../../src/domain/hypervisors");
  it("stays in the shared inventory and JSON roundtrip, but is not drawn on the diagram", () => {
    const p = blankProject("hors");
    const shown = makeDevice("switch", "SW-SCHEMA");
    const hidden = makeDevice("switch", "SW-BAIE");
    hidden.inTopology = false;
    p.devices.push(shown, hidden);
    p.view.positions[shown.id] = { x: 0, y: 0 };
    p.view.positions[hidden.id] = { x: 0, y: 0 };
    const loaded = parseProject(JSON.parse(JSON.stringify(p)));
    expect(loaded.devices.map((d) => d.name)).toEqual(["SW-SCHEMA", "SW-BAIE"]);
    expect(topologyProjection(loaded).devices.map((d) => d.name)).toEqual(["SW-SCHEMA"]);
  });
});

describe("Ports per device type", async () => {
  const { blankProject } = await import("../../src/domain/model");
  const { setPortGroups } = await import("../../src/domain/ports");
  const { portPresets } = await import("../../src/domain/portPresets");
  it("gives new equipment a realistic default port count", () => {
    const counts = Object.fromEntries(
      (["switch", "firewall", "router", "wifi", "server", "nas", "san", "vm", "computer", "phone", "ups", "mobile"] as const).map((type) => [
        type,
        makeDevice(type, type).ports.length,
      ]),
    );
    expect(counts).toEqual({
      switch: 24,
      firewall: 8,
      router: 4,
      wifi: 1,
      server: 4,
      nas: 2,
      san: 4,
      vm: 1,
      computer: 1,
      phone: 2,
      ups: 1,
      mobile: 0,
    });
    expect(portPresets.router.options).toEqual([2, 4, 8]);
  });
  it("refuses more ports than the type allows", () => {
    const p = blankProject("max");
    const router = makeDevice("router", "R1");
    p.devices.push(router);
    expect(() => setPortGroups(p, router.id, [{ type: "RJ45", count: 20 }])).toThrow(/au plus 16 ports/);
    expect(() => setPortGroups(p, router.id, [{ type: "RJ45", count: 16 }])).not.toThrow();
  });
  it("installs a locked device not yet mounted in a rack, but does not move a mounted locked device", async () => {
    const { mountInRack } = await import("../../src/domain/racks");
    const p = blankProject();
    const rack = makeDevice("rack", "Baie");
    const sw = { ...makeDevice("switch", "SW"), locked: true };
    p.devices.push(rack, sw);
    p.view.positions[rack.id] = { x: 0, y: 0 };
    p.view.positions[sw.id] = { x: 400, y: 0 };
    const mounted = mountInRack(p, sw.id, rack.id, 1);
    expect(mounted.rackPlacements[sw.id]).toMatchObject({ rackId: rack.id, start: 1 });
    expect(() => mountInRack(mounted, sw.id, rack.id, 5)).toThrow("Déverrouillez");
  });
});
