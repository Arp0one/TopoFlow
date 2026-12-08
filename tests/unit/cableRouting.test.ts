import { describe, expect, it } from "vitest";
import { blankProject, makeDevice, type DeviceType, type Point, type Project } from "../../src/domain/model";
import { routeConnections, segmentHits, type CableRoute } from "../../src/domain/routing";
import { deviceRects, GRID_SIZE } from "../../src/domain/layout";
import { topologyProjection } from "../../src/domain/hypervisors";
import { demoProject } from "../fixtures/demo";

type Segment = [Point, Point];
const segments = (route: CableRoute): Segment[] => route.points.slice(1).map((b, i) => [route.points[i], b]);
const isHorizontal = ([a, b]: Segment) => a.y === b.y;
/** Length two orthogonal segments run together (same line, overlapping span). */
function shared(s: Segment, t: Segment) {
  if (isHorizontal(s) !== isHorizontal(t)) return 0;
  const axis = isHorizontal(s) ? "y" : "x",
    along = isHorizontal(s) ? "x" : "y";
  if (Math.abs(s[0][axis] - t[0][axis]) > 0.001) return 0;
  const from = Math.max(Math.min(s[0][along], s[1][along]), Math.min(t[0][along], t[1][along]));
  const to = Math.min(Math.max(s[0][along], s[1][along]), Math.max(t[0][along], t[1][along]));
  return Math.max(0, to - from);
}
function crosses(s: Segment, t: Segment) {
  if (isHorizontal(s) === isHorizontal(t)) return false;
  const [h, v] = isHorizontal(s) ? [s, t] : [t, s];
  const x = v[0].x,
    y = h[0].y;
  return x > Math.min(h[0].x, h[1].x) && x < Math.max(h[0].x, h[1].x) && y > Math.min(v[0].y, v[1].y) && y < Math.max(v[0].y, v[1].y);
}
const samePoint = (a: Point, b: Point) => Math.abs(a.x - b.x) < 0.001 && Math.abs(a.y - b.y) < 0.001;
/** End segments of two cables that leave the same connection point form one trunk: allowed. */
function trunk(r: CableRoute, s: Segment, q: CableRoute, t: Segment) {
  const ends = (route: CableRoute, segment: Segment) =>
    [route.points[0], route.points.at(-1)!].filter((end) => samePoint(segment[0], end) || samePoint(segment[1], end));
  return ends(r, s).some((end) => ends(q, t).some((other) => samePoint(end, other)));
}
function stats(routes: CableRoute[]) {
  let overlap = 0,
    crossings = 0;
  routes.forEach((r, i) =>
    routes.slice(i + 1).forEach((q) =>
      segments(r).forEach((s) =>
        segments(q).forEach((t) => {
          if (!trunk(r, s, q, t)) overlap += shared(s, t);
          if (crosses(s, t)) crossings++;
        }),
      ),
    ),
  );
  return { overlap, crossings };
}

/** The diagram of the reported screenshot: Internet above the firewall, a router and a NAS below. */
function screenshotCase() {
  const p = blankProject("cas");
  const place: [string, DeviceType, number, number][] = [
    ["internet", "cloud", 288, 0],
    ["fw", "firewall", 288, 224],
    ["router", "router", 0, 480],
    ["nas", "nas", 576, 480],
  ];
  for (const [id, type, x, y] of place) {
    const d = makeDevice(type, id);
    d.id = id;
    p.devices.push(d);
    p.view.positions[id] = { x, y };
  }
  const pairs = [
    ["internet", "fw"],
    ["fw", "router"],
    ["fw", "nas"],
    ["router", "nas"],
    ["internet", "router"],
    ["internet", "nas"],
  ];
  // Stored sides are the awkward ones of the screenshot (left / right): they are no longer imposed.
  pairs.forEach(([source, target], i) =>
    p.connections.push({
      id: `c${i}`,
      source,
      target,
      sourceSide: "left",
      targetSide: "right",
      type: "RJ45 cuivre",
      label: "",
      color: "#0ea5e9",
      width: 2,
      dashed: false,
    }),
  );
  return p;
}
const routed = (p: Project) => {
  const routes = routeConnections(p);
  expect([...routes.values()].every(Boolean)).toBe(true);
  return routes as Map<string, CableRoute>;
};

describe("Cable routing on the diagram", () => {
  it("reported case: separate cables, no crossing, on consistent sides", () => {
    const p = screenshotCase();
    const routes = routed(p);
    expect(routes.get("c0")!.sides).toEqual(["bottom", "top"]); // Internet → pare-feu en dessous
    expect(routes.get("c1")!.sides).toEqual(["bottom", "top"]); // pare-feu → routeur en dessous
    expect(routes.get("c3")!.sides).toEqual(["right", "left"]); // router → NAS on the right
    expect(stats([...routes.values()])).toEqual({ overlap: 0, crossings: 0 });
    const rects = deviceRects(p);
    for (const route of routes.values())
      for (const [a, b] of segments(route)) {
        expect(rects.some((r) => segmentHits(a, b, r))).toBe(false);
        // Devices of the default size placed on the grid: every segment follows a grid line.
        expect([a.x % GRID_SIZE, a.y % GRID_SIZE, b.x % GRID_SIZE, b.y % GRID_SIZE]).toEqual([0, 0, 0, 0]);
      }
  });
  it("plugs several cables into one point and keeps a margin around objects", () => {
    const p = screenshotCase();
    const routes = routed(p);
    // Four connection points per device, the side middles: three cables share Internet's bottom one.
    const starts = ["c4", "c0", "c5"].map((id) => routes.get(id)!.points[0]);
    expect(starts).toEqual([
      { x: 416, y: 128 },
      { x: 416, y: 128 },
      { x: 416, y: 128 },
    ]);
    // Apart from the end segments, cables stay at least one grid square away from every device.
    const rects = deviceRects(p).map((r) => ({ ...r, x: r.x - 31, y: r.y - 31, width: r.width + 62, height: r.height + 62 }));
    for (const route of routes.values())
      for (const [a, b] of segments(route).slice(1, -1)) expect(rects.some((r) => segmentHits(a, b, r))).toBe(false);
  });
  it("recalcule quand un objet bouge", () => {
    const p = screenshotCase();
    const before = routed(p).get("c3")!.path;
    const moved = { ...p.view.positions, nas: { x: 576, y: 768 } };
    const after = routeConnections(p, moved).get("c3")!;
    expect(after.path).not.toBe(before);
    const rects = deviceRects(p, moved);
    for (const [a, b] of segments(after)) expect(rects.some((r) => segmentHits(a, b, r))).toBe(false);
  });
  it("makes no two cables of the demo project share a segment", () => {
    const p = topologyProjection(demoProject());
    const routes = [...routeConnections(p).values()].filter(Boolean) as CableRoute[];
    expect(routes.length).toBe(demoProject().connections.length);
    expect(stats(routes).overlap).toBe(0);
  });
  it("offsets in parallel two cables forced through the same corridor", () => {
    const p = blankProject("couloir");
    const place: [string, number, number, number?][] = [
      ["a1", 0, -160],
      ["a2", 0, 32],
      ["b1", 1024, -160],
      ["b2", 1024, 32],
      // Two tall devices leave a single 64-unit corridor around y = 0.
      ["w1", 512, -632, 600],
      ["w2", 512, 32, 600],
    ];
    for (const [id, x, y, height] of place) {
      const d = makeDevice("server", id);
      d.id = id;
      if (height) d.height = height;
      p.devices.push(d);
      p.view.positions[id] = { x, y };
    }
    p.connections.push(
      {
        id: "top",
        source: "a1",
        target: "b2",
        sourceSide: "right",
        targetSide: "left",
        type: "RJ45 cuivre",
        label: "",
        color: "#0ea5e9",
        width: 2,
        dashed: false,
      },
      {
        id: "bottom",
        source: "a2",
        target: "b1",
        sourceSide: "right",
        targetSide: "left",
        type: "RJ45 cuivre",
        label: "",
        color: "#0ea5e9",
        width: 2,
        dashed: false,
      },
    );
    const routes = routed(p);
    const inCorridor = (route: CableRoute) =>
      segments(route).find(([a, b]) => isHorizontal([a, b]) && Math.min(a.x, b.x) <= 512 && Math.max(a.x, b.x) >= 768);
    const runs = [...routes.values()].map(inCorridor);
    expect(runs.every(Boolean)).toBe(true);
    // Both go through the corridor, on two distinct parallel lanes that stay clear of the walls.
    expect(Math.abs(runs[0]![0].y - runs[1]![0].y)).toBeGreaterThanOrEqual(6);
    expect(stats([...routes.values()]).overlap).toBe(0);
    const rects = deviceRects(p);
    for (const route of routes.values()) for (const [a, b] of segments(route)) expect(rects.some((r) => segmentHits(a, b, r))).toBe(false);
  });
  it("draws a double link between two devices in parallel, with no crossing", () => {
    const p = screenshotCase();
    p.connections.push({ ...p.connections[1], id: "c1bis" }); // second pare-feu → routeur link
    const routes = routed(p);
    expect(stats([routes.get("c1")!, routes.get("c1bis")!])).toEqual({ overlap: 0, crossings: 0 });
    expect(stats([...routes.values()]).overlap).toBe(0);
  });
});
