import { describe, expect, it } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";
import { mountInRack } from "../../src/domain/racks";
import {
  projectRackPoint,
  EAR_MM,
  PANEL_WIDTH_MM,
  PLUG_DEPTH_MM,
  cableRoutes,
  cabinetDepthMm,
  clampPitch,
  faceplatePorts,
  portSizeMm,
  deviceDepthMm,
  rack3dLayout,
  rackDepthMm,
  RACK_UNIT_MM,
  CABINET_FRAME_MM,
} from "../../src/domain/rack3d";

function project(units: number) {
  let p = blankProject();
  const rack = makeDevice("rack", "Baie");
  rack.id = "baie";
  rack.rackUnits = units;
  const server = makeDevice("server", "Serveur");
  server.id = "srv";
  const patch = makeDevice("patch", "Brassage");
  patch.id = "patch";
  p.devices.push(rack, server, patch);
  p = mountInRack(p, "srv", "baie", 1);
  p = mountInRack(p, "patch", "baie", units);
  return p;
}

describe("3D rack layout", () => {
  it("sizes the cabinet from its capacity: wall cabinet up to 15U, floor rack beyond", () => {
    expect(rackDepthMm(12)).toBe(600);
    expect(rackDepthMm(42)).toBe(800);
    const layout = rack3dLayout(project(24), project(24).devices[0]);
    expect(layout.height).toBeCloseTo(24 * RACK_UNIT_MM + 2 * CABINET_FRAME_MM);
    expect(layout.depth).toBe(800);
  });

  it("lists the mounted devices from top to bottom with a depth that fits the cabinet", () => {
    const p = project(12);
    const layout = rack3dLayout(p, p.devices[0]);
    expect(layout.items.map((item) => item.device.id)).toEqual(["patch", "srv"]);
    for (const item of layout.items) expect(item.depth).toBeLessThan(layout.depth);
    expect(deviceDepthMm("server", 600)).toBe(540);
    expect(deviceDepthMm("patch", 800)).toBe(120);
  });

  it("keeps the camera tilt within a readable range", () => {
    expect(clampPitch(-90)).toBe(-45);
    expect(clampPitch(80)).toBe(30);
    expect(clampPitch(-10)).toBe(-10);
  });

  it("uses the depths set on the rack and on each device, kept inside the cabinet", () => {
    const p = project(24);
    p.devices[0].rackDepth = 1000;
    p.devices[1].rackDepth = 1200;
    p.devices[2].rackDepth = 80;
    expect(cabinetDepthMm(p.devices[0])).toBe(1000);
    const layout = rack3dLayout(p, p.devices[0]);
    expect(layout.depth).toBe(1000);
    expect(layout.items.map((item) => [item.device.id, item.depth])).toEqual([
      ["patch", 80],
      ["srv", 940],
    ]);
    expect(deviceDepthMm(p.devices[1], 600)).toBe(540);
  });

  it("draws ports at their real size and pitch, inside the faceplate", () => {
    const sw = makeDevice("switch", "Switch");
    sw.ports = Array.from({ length: 24 }, (_, index) => ({ ...sw.ports[0], id: `p${index}`, type: "RJ45" as const }));
    const { ports, labelAbove } = faceplatePorts(sw, 1);
    expect(ports).toHaveLength(24);
    expect(ports[0]).toMatchObject({ width: 11.7, height: 10.2 });
    // 11.7 mm jacks every 14.3 mm, as on a 24-port switch (about 34 cm of ports).
    expect(ports[1].x - ports[0].x).toBeCloseTo(14.3);
    expect(ports[23].x + ports[23].width).toBeLessThanOrEqual(PANEL_WIDTH_MM - EAR_MM);
    expect(labelAbove).toBe(true);
    expect(portSizeMm("SFP+")).toEqual({ width: 13.7, height: 8.6 });
  });

  it("fits 48 RJ45 + 4 SFP+ on one unit, in two rows", () => {
    const sw = makeDevice("switch", "Switch 48");
    sw.ports = [
      ...Array.from({ length: 48 }, (_, index) => ({ ...sw.ports[0], id: `r${index}`, type: "RJ45" as const })),
      ...Array.from({ length: 4 }, (_, index) => ({ ...sw.ports[0], id: `s${index}`, type: "SFP+" as const })),
    ];
    const { ports } = faceplatePorts(sw, 1);
    const rows = new Set(ports.map((port) => Math.round(port.y)));
    expect(rows.size).toBeGreaterThanOrEqual(2);
    for (const port of ports) {
      expect(port.x).toBeGreaterThanOrEqual(EAR_MM);
      expect(port.y + port.height).toBeLessThanOrEqual(44.45);
    }
  });

  it("routes patch cords in 3D: out of each plug, along the cable managers, out by the side to elsewhere", () => {
    const p = project(24);
    const sw = makeDevice("switch", "Switch");
    sw.id = "sw";
    sw.ports = Array.from({ length: 8 }, (_, index) => ({ ...p.devices[2].ports[0], id: `sw${index}`, type: "RJ45" as const }));
    p.devices.push(sw);
    p.rackPlacements.sw = { rackId: "baie", start: 10, height: 1 };
    const patch = p.devices.find((device) => device.id === "patch")!;
    p.physicalLinks = [
      { id: "a", sourceDeviceId: "patch", sourcePortId: patch.ports[0].id, targetDeviceId: "sw", targetPortId: "sw0", cableType: "RJ45 cuivre" },
      { id: "b", sourceDeviceId: "patch", sourcePortId: patch.ports[1].id, targetDeviceId: "sw", targetPortId: "sw1", cableType: "RJ45 cuivre" },
      { id: "c", sourceDeviceId: "sw", sourcePortId: "sw2", targetDeviceId: "elsewhere", targetPortId: "x", cableType: "RJ45 cuivre" },
    ] as typeof p.physicalLinks;
    const layout = rack3dLayout(p, p.devices[0]);
    const routes = cableRoutes(p, layout.items, layout.capacity);
    expect(routes.map((route) => route.linkId)).toEqual(["a", "b", "c"]);
    const [a, b, c] = routes;
    // Starts and ends at the back of the plugs, on the faceplate plane plus the plug depth.
    expect(a.points[0].z).toBe(PLUG_DEPTH_MM);
    expect(a.points.at(-1)!.z).toBe(PLUG_DEPTH_MM);
    expect(a.plugs).toHaveLength(2);
    // Far apart (U24 and U10): both run down a vertical cable manager, beside the 19" panel,
    // each in its own lane.
    const inManager = (points: { x: number }[]) => points.filter((point) => point.x < 0 || point.x > PANEL_WIDTH_MM);
    expect(inManager(a.points).length).toBeGreaterThan(0);
    expect(inManager(b.points).length).toBeGreaterThan(0);
    expect(inManager(a.points)[0].x).not.toBe(inManager(b.points)[0].x);
    // Every cord stays in front of the faceplates until it reaches its plug.
    expect(Math.min(...a.points.map((point) => point.z))).toBeGreaterThanOrEqual(PLUG_DEPTH_MM - 0.001);
    // A cord to a device outside the rack leaves past the side of the 19" panel.
    expect(c.plugs).toHaveLength(1);
    const out = c.points.at(-1)!;
    expect(out.x < 0 || out.x > PANEL_WIDTH_MM).toBe(true);
  });

  it("projects scene points like the CSS transform of the 3D rack", () => {
    const view = { yaw: 0, pitch: 0, lift: 0, perspective: 2000, centre: { x: 700, y: 450 }, origin: { x: 700, y: 342 } };
    // The scene origin lands on the stage centre; a point towards the viewer is enlarged.
    expect(projectRackPoint({ x: 0, y: 0, z: 0 }, view)).toMatchObject({ x: 700, y: 450, depth: 0, scale: 1 });
    const near = projectRackPoint({ x: 100, y: 0, z: 400 }, view);
    expect(near.scale).toBeCloseTo(2000 / 1600);
    expect(near.x).toBeCloseTo(700 + 100 * 1.25);
    // Turned a quarter, a point in front of the rack moves to the side, at depth 0.
    const turned = projectRackPoint({ x: 0, y: 0, z: 100 }, { ...view, yaw: 90 });
    expect(turned.x).toBeCloseTo(800);
    expect(turned.depth).toBeCloseTo(0);
  });

  it("keeps a short jumper between close ports: bowed forward, never below the lower port", () => {
    const p = project(24);
    const sw = makeDevice("switch", "Switch");
    sw.id = "sw";
    sw.ports = Array.from({ length: 24 }, (_, index) => ({ ...p.devices[2].ports[0], id: `s${index}`, type: "RJ45" as const }));
    p.devices.push(sw);
    p.rackPlacements.sw = { rackId: "baie", start: 22, height: 1 };
    const patch = p.devices.find((device) => device.id === "patch")!;
    p.physicalLinks = [
      { id: "a", sourceDeviceId: "patch", sourcePortId: patch.ports[0].id, targetDeviceId: "sw", targetPortId: "s0", cableType: "RJ45 cuivre" },
    ] as typeof p.physicalLinks;
    const layout = rack3dLayout(p, p.devices[0]);
    const [cord] = cableRoutes(p, layout.items, layout.capacity);
    expect(cord.points.every((point) => point.x >= 0 && point.x <= PANEL_WIDTH_MM)).toBe(true);
    // Between its two ports vertically: it never passes under the lower plug or over the upper one.
    const [top, bottom] = [Math.min(cord.points[0].y, cord.points.at(-1)!.y), Math.max(cord.points[0].y, cord.points.at(-1)!.y)];
    expect(cord.points.every((point) => point.y >= top - 0.01 && point.y <= bottom + 0.01)).toBe(true);
    // Bowed in front of the faceplates.
    expect(Math.max(...cord.points.map((point) => point.z))).toBeGreaterThan(PLUG_DEPTH_MM + 20);
  });

  it("leads a cord to a device outside the rack out by the roof or the floor, never into the void", () => {
    const p = project(24);
    const patch = p.devices.find((device) => device.id === "patch")!;
    const server = p.devices.find((device) => device.id === "srv")!;
    p.physicalLinks = [
      {
        id: "up",
        sourceDeviceId: "patch",
        sourcePortId: patch.ports[0].id,
        targetDeviceId: "elsewhere",
        targetPortId: "x",
        cableType: "RJ45 cuivre",
      },
      {
        id: "down",
        sourceDeviceId: "srv",
        sourcePortId: server.ports[0].id,
        targetDeviceId: "elsewhere",
        targetPortId: "y",
        cableType: "RJ45 cuivre",
      },
    ] as typeof p.physicalLinks;
    const layout = rack3dLayout(p, p.devices[0]);
    const [up, down] = cableRoutes(p, layout.items, layout.capacity);
    expect(up.exit).toMatchObject({ through: "top", deviceId: "elsewhere", portId: "x" });
    expect(down.exit).toMatchObject({ through: "bottom", deviceId: "elsewhere", portId: "y" });
    // The cord ends exactly at its exit, above the first unit or below the last.
    expect(up.points.at(-1)!.y).toBeLessThan(0);
    expect(down.points.at(-1)!.y).toBeGreaterThan(24 * 44.45);
  });

  it("draws nothing for a link to a port that a device of the rack no longer has", () => {
    const p = project(24);
    const patch = p.devices.find((device) => device.id === "patch")!;
    p.physicalLinks = [
      {
        id: "stale",
        sourceDeviceId: "patch",
        sourcePortId: "gone",
        targetDeviceId: "srv",
        targetPortId: patch.ports[0].id,
        cableType: "RJ45 cuivre",
      },
    ] as typeof p.physicalLinks;
    const layout = rack3dLayout(p, p.devices[0]);
    expect(cableRoutes(p, layout.items, layout.capacity)).toEqual([]);
  });
});
