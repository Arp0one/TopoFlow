import { describe, it, expect } from "vitest";
import { blankProject, makeDevice, parseProject, duplicateDevices, type Project, type Side } from "../../src/domain/model";
import { normalizeLayout, hasCollisions, proposeMove, deviceRects, intersects, DEVICE_GAP, DEVICE_WIDTH, type Rect } from "../../src/domain/layout";
import { devicesUnderHandRoute, insertWaypoint, routeConnections, segmentHits, type CableRoute } from "../../src/domain/routing";
import { renderProjectSvg } from "../../src/features/topology/exportSvg";
import { topologyProjection } from "../../src/domain/hypervisors";
import { physicalProjection } from "../../src/domain/physicalView";
import { readFileSync } from "node:fs";
function add(p: Project, id: string, x: number, y: number, locked = false) {
  const d = makeDevice("server", id);
  // The geometry below is written for the former 210 × 88 card (devices without a stored size).
  delete d.width;
  delete d.height;
  delete d.autoHeight;
  d.id = id;
  d.locked = locked;
  p.devices.push(d);
  p.view.positions[id] = { x, y };
  return d;
}
function connect(p: Project, source = "a", target = "b", sourceSide: Side = "bottom", targetSide: Side = "top") {
  const c = {
    id: `c${p.connections.length}`,
    source,
    target,
    sourceSide,
    targetSide,
    type: "RJ45 cuivre" as const,
    label: "Réseau · production",
    color: "#4b8293",
    width: 6,
    dashed: false,
  };
  p.connections.push(c);
  return c;
}
function assertSafe(route: CableRoute | null, rects: Rect[]) {
  expect(route).not.toBeNull();
  for (let i = 1; i < route!.points.length; i++) {
    const a = route!.points[i - 1],
      b = route!.points[i];
    expect(a.x === b.x || a.y === b.y).toBe(true);
    expect(rects.some((r) => segmentHits(a, b, r))).toBe(false);
  }
  if (route!.label) {
    const l = route!.label;
    expect(
      rects.some((r) =>
        intersects(
          {
            x: l.x - l.width / 2,
            y: l.y - l.height / 2,
            width: l.width,
            height: l.height,
          },
          r,
        ),
      ),
    ).toBe(false);
  }
}
describe("Protected placement", () => {
  it("separates imported devices and stays idempotent", () => {
    const p = blankProject();
    for (let i = 0; i < 12; i++) add(p, `d${i}`, 0, 0);
    const q = parseProject(p);
    expect(hasCollisions(q)).toBe(false);
    expect(normalizeLayout(q)).toBe(q);
    expect(q.devices).toHaveLength(12);
  });
  it("reste compatible avec les anciens JSON sans verrouillage", () => {
    const p = blankProject();
    add(p, "a", 0, 0);
    const old = JSON.parse(JSON.stringify(p));
    delete old.devices[0].locked;
    expect(parseProject(old).devices[0].locked).toBe(false);
  });
  it("never moves a locked device during an addition or alignment", () => {
    const p = blankProject();
    add(p, "a", 0, 0, true);
    add(p, "b", 400, 0);
    const proposed = structuredClone(p);
    proposed.view.positions.a = { x: 800, y: 800 };
    proposed.view.positions.b = { x: 0, y: 0 };
    const q = normalizeLayout(proposed, p);
    expect(q.view.positions.a).toEqual({ x: 0, y: 0 });
    expect(hasCollisions(q)).toBe(false);
    expect(proposeMove(p, { a: { x: 800, y: 800 } })!.a).toEqual({
      x: 0,
      y: 0,
    });
  });
  it("refuses a colliding move, even in multiple selection", () => {
    const p = blankProject();
    add(p, "a", 0, 0);
    add(p, "b", 400, 0);
    expect(proposeMove(p, { a: { x: 380, y: 0 } })).toBeNull();
    expect(proposeMove(p, { a: { x: 400, y: 0 }, b: { x: 400, y: 140 } })).not.toBeNull();
    expect(proposeMove(p, { a: { x: 400, y: 0 }, b: { x: 400, y: 50 } })).toBeNull();
  });
  it("treats zones as backgrounds: moving them neither moves nor blocks devices", () => {
    const p = blankProject();
    add(p, "a", 40, 60, true);
    add(p, "b", 340, 60);
    add(p, "c", 740, 60);
    p.containers = [{ id: "zone", name: "LAN", width: 650, height: 300, color: "#667788" }];
    p.view.positions.zone = { x: 0, y: 0 };
    const move = proposeMove(p, { zone: { x: 700, y: 180 } })!;
    expect(move.zone).toEqual({ x: 700, y: 180 });
    expect(move.a).toEqual({ x: 40, y: 60 });
    expect(move.b).toEqual({ x: 340, y: 60 });
    expect(move.c).toEqual({ x: 740, y: 60 });
  });
  it("places copies without overlap and unlocks them", () => {
    const p = blankProject();
    add(p, "a", 0, 0, true);
    const copy = duplicateDevices(p, ["a"]);
    const q = normalizeLayout(copy.project, p);
    expect(hasCollisions(q)).toBe(false);
    expect(q.devices[1].locked).toBe(false);
    expect(q.view.positions.a).toEqual({ x: 0, y: 0 });
  });
  it("refuses older files with two overlapping locked devices", () => {
    const p = blankProject();
    add(p, "a", 0, 0, true);
    add(p, "b", 0, 0, true);
    expect(() => parseProject(p)).toThrow("verrouillés");
  });
});
describe("Orthogonal routing around devices", () => {
  it("goes around a server in the way and computes the same path for exports", () => {
    const p = blankProject();
    add(p, "a", 0, 0);
    add(p, "b", 0, 500);
    add(p, "obstacle", 0, 240);
    const c = connect(p);
    const route = routeConnections(p).get(c.id) ?? null;
    assertSafe(route, deviceRects(p));
    expect(route!.points.some((pt) => pt.x < 0 || pt.x > DEVICE_WIDTH)).toBe(true);
    // The export draws exactly the diagram's route (automatic sides, shared with the editor).
    const shown = routeConnections(p).get(c.id)!;
    assertSafe(shown, deviceRects(p));
    expect(renderProjectSvg(p).svg).toContain(`d="${shown.path}"`);
  });
  it("does not cross the source and target devices either, for the 16 side combinations", () => {
    const sides: Side[] = ["top", "right", "bottom", "left"];
    for (const a of sides)
      for (const b of sides) {
        const p = blankProject();
        add(p, "a", 0, 0);
        add(p, "b", 600, 450);
        add(p, "obstacle", 280, 220);
        const c = connect(p, "a", "b", a, b);
        assertSafe(routeConnections(p).get(c.id) ?? null, deviceRects(p));
      }
  });
  it("respects a minimum 32 px lane and negative positions", () => {
    const p = blankProject();
    add(p, "a", -500, -300);
    add(p, "b", -228, -300);
    const c = connect(p, "a", "b", "right", "left");
    expect(hasCollisions(p)).toBe(false);
    expect(DEVICE_GAP).toBe(32);
    assertSafe(routeConnections(p).get(c.id) ?? null, deviceRects(p));
  });
  it("recalculates the detour with temporary drag positions", () => {
    const p = blankProject();
    add(p, "a", 0, 0);
    add(p, "b", 0, 600);
    add(p, "obstacle", 500, 260);
    const c = connect(p);
    const before = routeConnections(p).get(c.id)!;
    const positions = { ...p.view.positions, obstacle: { x: 0, y: 260 } };
    const after = routeConnections(p, positions).get(c.id) ?? null;
    assertSafe(after, deviceRects(p, positions));
    expect(after!.path).not.toBe(before.path);
  });
  it("emits no crossing line if the ends are badly placed", () => {
    const p = blankProject();
    add(p, "a", 0, 0);
    add(p, "b", 80, 0);
    const c = connect(p, "a", "b", "right", "left");
    // The diagram looks for other sides; whatever it draws stays clear of both devices.
    const shown = routeConnections(p).get(c.id);
    if (shown) assertSafe(shown, deviceRects(p));
  });
  it("ignores zones and hosted VMs as obstacles", () => {
    const p = blankProject();
    const a = add(p, "a", 0, 0);
    a.type = "hypervisor";
    a.vmCollapsed = true;
    // Centred under the collapsed host (256 wide, middle at 128).
    add(p, "b", 128 - DEVICE_WIDTH / 2, 600);
    const vm = add(p, "vm", 0, 260);
    vm.hostId = "a";
    p.containers.push({
      id: "zone",
      name: "LAN",
      color: "#667788",
      width: 800,
      height: 600,
    });
    p.view.positions.zone = { x: -100, y: 160 };
    const c = connect(p);
    const r = routeConnections(topologyProjection(p)).get(c.id)!;
    expect(r.points.every((pt) => pt.x === 128)).toBe(true);
  });
  it("handles an infrastructure of 100 devices and several detours", () => {
    const p = blankProject();
    for (let row = 0; row < 10; row++) for (let col = 0; col < 10; col++) add(p, `d${row * 10 + col}`, col * 300, row * 160);
    for (let i = 0; i < 20; i++) connect(p, `d${i}`, `d${99 - i}`, i % 2 ? "right" : "bottom", i % 2 ? "left" : "top");
    const routes = routeConnections(p);
    expect(routes.size).toBe(20);
    for (const route of routes.values()) assertSafe(route, deviceRects(p));
  });
  it("keeps labels outside devices and inside the exported dimensions", () => {
    const p = blankProject();
    add(p, "a", 0, 0);
    add(p, "b", 500, 400);
    add(p, "other", 260, 140);
    const c = connect(p);
    const route = routeConnections(p).get(c.id)!;
    assertSafe(route, deviceRects(p));
    const { svg } = renderProjectSvg(p);
    const viewBox = svg
      .match(/viewBox="([^"]+)"/)![1]
      .split(" ")
      .map(Number);
    for (const pt of route.points) {
      expect(pt.x).toBeGreaterThan(viewBox[0]);
      expect(pt.x).toBeLessThan(viewBox[0] + viewBox[2]);
      expect(pt.y).toBeGreaterThan(viewBox[1]);
      expect(pt.y).toBeLessThan(viewBox[1] + viewBox[3]);
    }
  });
});

describe("Cables on the grid", () => {
  it("run on the lines of the grid, in both views of the demo, attach points included", () => {
    const demo = parseProject(JSON.parse(readFileSync("examples/demo-fr.json", "utf8")));
    for (const [view, physical] of [
      [topologyProjection(demo), false],
      [physicalProjection(demo), true],
    ] as const) {
      for (const route of routeConnections(view, view.view.positions, physical).values()) {
        expect(route).not.toBeNull();
        for (let i = 1; i < route!.points.length; i++) {
          const [a, b] = [route!.points[i - 1], route!.points[i]];
          expect(Math.abs((a.x === b.x ? a.x : a.y) % 32)).toBe(0);
        }
      }
    }
  });
});

describe("Ends kept on a chosen point", () => {
  it("leave from that point, and from another side when a neighbour leaves no room there", () => {
    const p = blankProject();
    add(p, "a", 0, 0);
    add(p, "b", 0, 320);
    add(p, "c", 210 + 32, 320);
    const c = connect(p, "a", "b");
    p.connections[0] = { ...p.connections[0], targetSide: "right", targetSideFixed: true };
    // "c" stands one square to the right of "b": no line of the grid between them.
    const blocked = routeConnections(p).get(c.id);
    expect(blocked).not.toBeNull();
    p.view.positions.c = { x: 210 + 128, y: 320 };
    const free = routeConnections(p).get(c.id)!;
    expect(free.sides[1]).toBe("right");
    expect(free.points.at(-1)!.x).toBe(210);
  });
});

describe("Close devices", () => {
  it("are joined by a short route, not the long way round their margins", () => {
    for (const [gapX, gapY] of [
      [16, 48],
      [32, 32],
      [48, 16],
    ]) {
      const p = blankProject();
      add(p, "b", 400, 0);
      add(p, "a", 400 - 210 - gapX, 88 + gapY);
      const c = connect(p, "a", "b");
      const route = routeConnections(p).get(c.id)!;
      const length = route.points.slice(1).reduce((sum, to, i) => sum + Math.abs(to.x - route.points[i].x) + Math.abs(to.y - route.points[i].y), 0);
      expect(length).toBeLessThan(500);
      for (const rect of deviceRects(p))
        for (let i = 1; i < route.points.length; i++) expect(segmentHits(route.points[i - 1], route.points[i], rect)).toBe(false);
    }
  });
});

describe("Waypoints placed by hand", () => {
  it("passes through them in right angles", () => {
    const p = blankProject();
    add(p, "a", 0, 0);
    add(p, "b", 800, 0);
    const c = connect(p);
    p.connections[0].waypoints = [{ x: 400, y: 320 }];
    const route = routeConnections(p).get(c.id)!;
    const onRoute = route.points.slice(1).some((to, i) => {
      const from = route.points[i];
      return Math.min(from.x, to.x) <= 400 && Math.max(from.x, to.x) >= 400 && Math.min(from.y, to.y) <= 320 && Math.max(from.y, to.y) >= 320;
    });
    expect(onRoute).toBe(true);
    for (let i = 1; i < route.points.length; i++) {
      const [from, to] = [route.points[i - 1], route.points[i]];
      expect(from.x === to.x || from.y === to.y).toBe(true);
    }
  });

  it("names the devices a route drawn by hand passes under, and none for an automatic one", () => {
    const p = blankProject();
    add(p, "a", 0, 0);
    add(p, "b", 800, 0);
    add(p, "c", 400, 260);
    connect(p);
    expect(devicesUnderHandRoute(p, p.connections[0])).toEqual([]);
    // Through the middle of "c": its card hides part of the cable.
    p.connections[0].waypoints = [{ x: 500, y: 300 }];
    expect(devicesUnderHandRoute(p, p.connections[0])).toEqual(["c"]);
    p.connections[0].waypoints = [{ x: 400, y: 600 }];
    expect(devicesUnderHandRoute(p, p.connections[0])).toEqual([]);
  });

  it("puts a new point in order along the route", () => {
    const route = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ];
    expect(insertWaypoint([{ x: 80, y: 0 }], route, { x: 20, y: 0 })).toEqual([
      { x: 20, y: 0 },
      { x: 80, y: 0 },
    ]);
  });
});
