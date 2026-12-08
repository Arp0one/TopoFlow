import { type Rect, deviceRects } from "../layout";
import type { Connection, Point, Project, Side } from "../model";
import { anchor, deviceSize, length, onGrid, opposite, segmentHits, simplify } from "./geometry";

/**
 * Cables with waypoints: the person chose their way, so nothing is searched and devices may be crossed.
 */

const pointRect = (point: Point): Rect => ({ ...point, width: 0, height: 0 });
/**
 * A route through points placed by hand, in right angles. The person chose it: it may cross
 * devices, and nothing else moves it.
 */
function manualRoute(start: Point, end: Point, startSide: Side, waypoints: Point[]) {
  const stops = [...waypoints, end];
  const route = [start];
  let horizontalFirst = startSide === "left" || startSide === "right";
  for (const stop of stops) {
    const from = route[route.length - 1];
    route.push(horizontalFirst ? { x: stop.x, y: from.y } : { x: from.x, y: stop.y }, stop);
    horizontalFirst = !horizontalFirst;
  }
  return simplify(route);
}
/**
 * Sides facing each other: a target below leaves by the bottom and enters by the top, one on
 * the right by the right and the left. When the devices are apart on both axes, the wider gap
 * decides (vertical on a tie); overlapping devices (a VM in its host) follow their centres.
 */
export function autoSides(a: Rect, b: Rect): [Side, Side] {
  const below = b.y - (a.y + a.height),
    above = a.y - (b.y + b.height),
    right = b.x - (a.x + a.width),
    left = a.x - (b.x + b.width);
  const vertical = Math.max(below, above),
    horizontalGap = Math.max(right, left);
  let side: Side;
  if (vertical > 0 || horizontalGap > 0) side = vertical >= horizontalGap ? (below >= above ? "bottom" : "top") : right >= left ? "right" : "left";
  else {
    const dx = b.x + b.width / 2 - (a.x + a.width / 2),
      dy = b.y + b.height / 2 - (a.y + a.height / 2);
    side = Math.abs(dy) >= Math.abs(dx) ? (dy >= 0 ? "bottom" : "top") : dx >= 0 ? "right" : "left";
  }
  return [side, opposite[side]];
}
/** The route of a cable with waypoints, from the sides of its ends facing its first and last points. */
export function handRoute(p: Project, c: Connection, positions: Project["view"]["positions"], byId: Map<string, Rect>) {
  if (!c.waypoints?.length || !byId.has(c.source) || !byId.has(c.target)) return undefined;
  // On the crossings of the grid, like the points placed today (older ones may sit between).
  const waypoints = c.waypoints.map((point) => ({ x: onGrid(point.x), y: onGrid(point.y) }));
  const first = c.sourceSideFixed ? c.sourceSide : autoSides(byId.get(c.source)!, pointRect(waypoints[0]))[0];
  const last = c.targetSideFixed ? c.targetSide : autoSides(byId.get(c.target)!, pointRect(waypoints[waypoints.length - 1]))[0];
  const points = manualRoute(
    anchor(positions[c.source], first, deviceSize(p, c.source)),
    anchor(positions[c.target], last, deviceSize(p, c.target)),
    first,
    waypoints,
  );
  return { points, sides: [first, last] as [Side, Side] };
}
/**
 * The devices a cable routed by hand passes under (its ends and their hosts aside), so that
 * the person can be told: cards are drawn over cables, and that part of it is hidden.
 */
export function devicesUnderHandRoute(p: Project, c: Connection, positions = p.view.positions): string[] {
  const rects = deviceRects(p, positions, true);
  const hand = handRoute(p, c, positions, new Map(rects.map((r) => [r.id!, r])));
  if (!hand) return [];
  const ends = new Set([c.source, c.target]);
  for (const id of [c.source, c.target]) {
    const host = p.devices.find((d) => d.id === id)?.hostId;
    if (host) ends.add(host);
  }
  return rects.filter((r) => !ends.has(r.id!) && hand.points.slice(1).some((b, i) => segmentHits(hand.points[i], b, r))).map((r) => r.id!);
}
/**
 * Where a new point goes among the points of a cable: after the waypoints that come earlier
 * along its route.
 */
export function insertWaypoint(waypoints: Point[], route: Point[], point: Point) {
  const along = (target: Point) => {
    let travelled = 0;
    let best = { distance: Infinity, at: 0 };
    for (let index = 1; index < route.length; index++) {
      const [a, b] = [route[index - 1], route[index]];
      const size = length(a, b) || 1;
      const part = Math.max(0, Math.min(1, ((target.x - a.x) * (b.x - a.x) + (target.y - a.y) * (b.y - a.y)) / size ** 2));
      const foot = { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
      const distance = length(foot, target);
      if (distance < best.distance) best = { distance, at: travelled + size * part };
      travelled += size;
    }
    return best.at;
  };
  const place = waypoints.filter((waypoint) => along(waypoint) <= along(point)).length;
  return [...waypoints.slice(0, place), point, ...waypoints.slice(place)];
}
