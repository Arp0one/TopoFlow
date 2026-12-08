import { type Rect, deviceRects } from "../layout";
import type { Connection, Point, Project, Side } from "../model";
import type { Translate } from "../physicalView";
import {
  EPS,
  GRID_CLEARANCE,
  ROUTE_CLEARANCE,
  anchor,
  centre,
  clear,
  deviceSize,
  gapBetween,
  inflate,
  length,
  normal,
  opposite,
  pathLength,
  segmentHits,
  simplify,
} from "./geometry";
import { autoSides, handRoute } from "./handRoute";
import { type CableRoute, toRoute, zoneTitleRect } from "./labels";
import { separateLanes } from "./lanes";
import { UsedSegments, routeBetween } from "./pathSearch";

export { anchor, segmentHits } from "./geometry";
export { devicesUnderHandRoute, insertWaypoint } from "./handRoute";
export { endLabelPoints, zoneTitleRect, type CableRoute } from "./labels";

/**
 * The route of every cable of the diagram, shared by the editor and the exports. Read this file first:
 * `routeConnections` at the end gives the order of the steps, each one in a file of this folder.
 */

/** Space kept between a cable and a zone's name. */
const CLOSE_MARGIN = 4;
/** How much longer than the distance between two devices' centres a route may be before other ways are tried. */
const DETOUR_SLACK = 320;
const sideList: Side[] = ["top", "right", "bottom", "left"];
/**
 * Points of one cable between two attach points, or null when no safe route exists:
 * short escape segments out of both devices, then a route around the obstacles
 * inflated by `clearance`, certified against every device body.
 */
function routePoints(
  a: Point,
  b: Point,
  sides: [Side, Side],
  ends: [string, string],
  rects: Rect[],
  clearance: number,
  used?: UsedSegments,
  /** Obstacles only kept clear of by a few units: zone names, not devices. */
  close: Rect[] = [],
): Point[] | null {
  // Two points facing each other on one line: the straight line between them, when it is free.
  const facing =
    sides[1] === opposite[sides[0]] &&
    (normal[sides[0]].x
      ? Math.abs(a.y - b.y) < EPS && (b.x - a.x) * normal[sides[0]].x > 0
      : Math.abs(a.x - b.x) < EPS && (b.y - a.y) * normal[sides[0]].y > 0);
  if (facing && clear([a, b], [...rects.filter((r) => r.id !== ends[0] && r.id !== ends[1]), ...close])) return [a, b];
  // At least `clearance` out of the device, on the next line of the grid.
  const out = (value: number, direction: number) =>
    direction > 0
      ? Math.ceil((value + clearance) / GRID_CLEARANCE - EPS) * GRID_CLEARANCE
      : direction < 0
        ? Math.floor((value - clearance) / GRID_CLEARANCE + EPS) * GRID_CLEARANCE
        : value;
  const sa = { x: out(a.x, normal[sides[0]].x), y: out(a.y, normal[sides[0]].y) },
    tb = { x: out(b.x, normal[sides[1]].x), y: out(b.y, normal[sides[1]].y) };
  // Endpoint escape segments may cross their own padding, never another device.
  if (
    [...rects, ...close].some(
      (r) => (r.id !== ends[0] && segmentHits(a, sa, inflate(r, 4))) || (r.id !== ends[1] && segmentHits(tb, b, inflate(r, 4))),
    )
  )
    return null;
  const middle = routeBetween(
    sa,
    tb,
    [...rects.map((r) => inflate(r, clearance)), ...close.map((r) => inflate(r, CLOSE_MARGIN))],
    used?.forCable([a, b]),
  );
  if (!middle) return null;
  const points = simplify([a, ...middle, b]);
  return clear(points, [...rects, ...close]) ? points : null;
}
/**
 * Every visible cable of the diagram, routed together: automatic facing sides, from the four
 * connection points (side middles), shortest cables first while avoiding the segments already
 * taken and crossings, then parallel lanes for the runs still shared. Shared by the editor and
 * exports.
 */
export function routeConnections(
  p: Project,
  positions = p.view.positions,
  /** In the physical view, patch panels and rack-only equipment stand on the diagram too. */
  physical = false,
  /** The generated words of cable labels ("Fibre", "VPN site-à-site") in the interface language. */
  translate: Translate = (text) => text,
): Map<string, CableRoute | null> {
  const rects = deviceRects(p, positions, true, physical),
    byId = new Map(rects.map((r) => [r.id!, r]));
  // Cables and their labels keep off the zones' names, so that every name stays readable.
  const titles = p.containers.flatMap((zone) => (positions[zone.id] ? [zoneTitleRect(zone, positions[zone.id])] : []));
  const connections = p.connections.filter((c) => byId.has(c.source) && byId.has(c.target));
  // Facing sides, except an end the person dropped on a chosen connection point.
  const sides = new Map(
    connections.map((c) => {
      const auto = autoSides(byId.get(c.source)!, byId.get(c.target)!);
      return [c.id, [c.sourceSideFixed ? c.sourceSide : auto[0], c.targetSideFixed ? c.targetSide : auto[1]] as [Side, Side]];
    }),
  );
  const distance = (c: Connection) => length(centre(byId.get(c.source)!), centre(byId.get(c.target)!));
  const used = new UsedSegments();
  const points = new Map<string, Point[]>();
  const chosen = new Map<string, [Side, Side]>();
  const failed = new Set<string>();
  // Cables routed by hand keep their exact path: lanes are only separated between the others.
  const manual = new Map<string, Point[]>();
  for (const c of connections) {
    const hand = handRoute(p, c, positions, byId);
    if (!hand) continue;
    manual.set(c.id, hand.points);
    used.add(hand.points);
    chosen.set(c.id, hand.sides);
  }
  for (const c of [...connections].filter((item) => !manual.has(item.id)).sort((s, t) => distance(s) - distance(t) || s.id.localeCompare(t.id))) {
    const source = p.devices.find((d) => d.id === c.source)!,
      target = p.devices.find((d) => d.id === c.target)!;
    const endpointHosts = new Set([source.hostId, target.hostId].filter(Boolean));
    const obstacles = rects.filter((rect) => !endpointHosts.has(rect.id));
    const ends: [string, string] = [c.source, c.target];
    // Each device has four connection points, the middles of its sides; several cables may
    // share one.
    const at = (side: Side, end: "source" | "target") => anchor(positions[c[end]], side, deviceSize(p, c[end]));
    const auto = sides.get(c.id)!;
    // Automatic sides, on the grid then closer; then, for cramped layouts, the stored sides
    // and every other pair.
    // The points the person chose come first; when no route leaves from them (a neighbour too
    // close on that side), the cable takes another side rather than disappear.
    const kept = ([a, b]: [Side, Side, number]) => (!c.sourceSideFixed || a === c.sourceSide) && (!c.targetSideFixed || b === c.targetSide);
    const every: [Side, Side, number][] = [
      [auto[0], auto[1], GRID_CLEARANCE],
      [auto[0], auto[1], ROUTE_CLEARANCE],
      [c.sourceSide, c.targetSide, ROUTE_CLEARANCE],
      ...sideList.flatMap((a) => sideList.map((b): [Side, Side, number] => [a, b, ROUTE_CLEARANCE])),
    ];
    const attempts = [...every.filter(kept), ...(c.sourceSideFixed || c.targetSideFixed ? every.filter((attempt) => !kept(attempt)) : [])];
    // The first route found is kept unless it goes the long way round between close devices:
    // their margins leave no room, and it finds its way around them. A tighter margin or other
    // sides are tried then, and the shortest route found is kept. Devices further apart keep
    // their first route: a long one there goes round other devices, which no attempt avoids.
    let route: Point[] | null = null;
    const direct = length(centre(byId.get(c.source)!), centre(byId.get(c.target)!));
    const close = gapBetween(byId.get(c.source)!, byId.get(c.target)!) < GRID_CLEARANCE * 2;
    for (const [index, [a, b, clearance]] of attempts.entries()) {
      // A route from the chosen points is never traded for one from other sides.
      if (route && !kept([a, b, clearance])) break;
      // A cramped diagram may leave no way around a zone name: the later attempts cross it.
      const found = routePoints(at(a, "source"), at(b, "target"), [a, b], ends, obstacles, clearance, used, index < 2 ? titles : []);
      if (!found || (route && pathLength(found) >= pathLength(route))) continue;
      route = found;
      chosen.set(c.id, [a, b]);
      if (!close || pathLength(found) <= direct + DETOUR_SLACK) break;
    }
    if (!route) {
      failed.add(c.id);
      continue;
    }
    used.add(route);
    points.set(c.id, route);
  }
  separateLanes(points, [...rects, ...titles]);
  for (const [id, route] of manual) points.set(id, route);
  // Labels avoid devices and the labels already placed.
  const labelObstacles = [...rects, ...titles];
  return new Map(
    connections.map((c) => {
      const route = points.get(c.id);
      if (!route || failed.has(c.id)) return [c.id, null];
      const result = toRoute(p, route, c, chosen.get(c.id)!, labelObstacles, translate);
      if (result.label)
        labelObstacles.push({
          x: result.label.x - result.label.width / 2,
          y: result.label.y - result.label.height / 2,
          width: result.label.width,
          height: result.label.height,
        });
      return [c.id, result];
    }),
  );
}
