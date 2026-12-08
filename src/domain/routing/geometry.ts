import type { Rect } from "../layout";
import type { Point, Project, Side } from "../model";
import { dimensions } from "../racks";

/**
 * Points, segments and connection points: the vocabulary of the other files of this folder.
 */

// More than the corner radius + half the maximum stroke width: rounded corners
// cannot enter physical equipment, even while selected or in a PDF export.
export const ROUTE_CLEARANCE = 16;
/** Tried first: one grid square, so runs around devices placed on the grid follow grid lines. */
export const GRID_CLEARANCE = 32;
export const EPS = 0.001;
const CORNER_RADIUS = 6;
export const normal: Record<Side, Point> = {
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
export const opposite: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };
/** Room kept between a connection point and the corners of its side. */
const CORNER_ROOM = 8;
/**
 * The grid line nearest to a side's middle, within the side (away from its corners): cables then
 * run on the lines of the grid. A side too short for any line keeps its middle.
 */
function onSideGrid(from: number, length: number) {
  const middle = from + length / 2;
  const nearest = Math.round(middle / GRID_CLEARANCE) * GRID_CLEARANCE;
  if (nearest >= from + CORNER_ROOM && nearest <= from + length - CORNER_ROOM) return nearest;
  const first = Math.ceil((from + CORNER_ROOM) / GRID_CLEARANCE) * GRID_CLEARANCE;
  return first <= from + length - CORNER_ROOM ? first : middle;
}
/** Connection point of a side: its middle, brought onto the nearest line of the grid. */
export function anchor(p: Point, side: Side, size = { width: 210, height: 88 }): Point {
  return {
    x: side === "left" ? p.x : side === "right" ? p.x + size.width : onSideGrid(p.x, size.width),
    y: side === "top" ? p.y : side === "bottom" ? p.y + size.height : onSideGrid(p.y, size.height),
  };
}
export const inflate = (r: Rect, n: number): Rect => ({
  ...r,
  x: r.x - n,
  y: r.y - n,
  width: r.width + n * 2,
  height: r.height + n * 2,
});
const equal = (a: Point, b: Point) => Math.abs(a.x - b.x) < EPS && Math.abs(a.y - b.y) < EPS;
export const length = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** How far apart two devices stand: the wider of their horizontal and vertical gaps (0 when they overlap). */
export const gapBetween = (a: Rect, b: Rect) =>
  Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width), b.y - (a.y + a.height), a.y - (b.y + b.height));
export const pathLength = (points: Point[]) => points.slice(1).reduce((sum, point, index) => sum + length(points[index], point), 0);
export const centre = (r: Rect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
/** Boundary travel is allowed on inflated obstacles; their physical body stays clear. */
export function segmentHits(a: Point, b: Point, r: Rect): boolean {
  if (Math.abs(a.x - b.x) < EPS)
    return a.x > r.x + EPS && a.x < r.x + r.width - EPS && Math.max(a.y, b.y) > r.y + EPS && Math.min(a.y, b.y) < r.y + r.height - EPS;
  if (Math.abs(a.y - b.y) < EPS)
    return a.y > r.y + EPS && a.y < r.y + r.height - EPS && Math.max(a.x, b.x) > r.x + EPS && Math.min(a.x, b.x) < r.x + r.width - EPS;
  return true;
}
export const clear = (points: Point[], obstacles: Rect[]) => points.slice(1).every((b, i) => !obstacles.some((r) => segmentHits(points[i], b, r)));
export function simplify(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const p of points) {
    if (result.length && equal(result.at(-1)!, p)) continue;
    while (result.length > 1) {
      const a = result.at(-2)!,
        b = result.at(-1)!;
      if (
        (Math.abs(a.x - b.x) < EPS && Math.abs(b.x - p.x) < EPS && (b.y - a.y) * (p.y - b.y) >= 0) ||
        (Math.abs(a.y - b.y) < EPS && Math.abs(b.y - p.y) < EPS && (b.x - a.x) * (p.x - b.x) >= 0)
      )
        result.pop();
      else break;
    }
    result.push(p);
  }
  return result;
}
export function roundedPath(points: Point[]): string {
  if (!points.length) return "";
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    const ab = length(a, b),
      bc = length(b, c),
      radius = Math.min(CORNER_RADIUS, ab / 2, bc / 2);
    const enter = {
        x: b.x + ((a.x - b.x) / ab) * radius,
        y: b.y + ((a.y - b.y) / ab) * radius,
      },
      leave = {
        x: b.x + ((c.x - b.x) / bc) * radius,
        y: b.y + ((c.y - b.y) / bc) * radius,
      };
    path += ` L ${enter.x} ${enter.y} Q ${b.x} ${b.y} ${leave.x} ${leave.y}`;
  }
  const end = points.at(-1)!;
  return path + ` L ${end.x} ${end.y}`;
}
export const horizontal = (a: Point, b: Point) => Math.abs(a.y - b.y) < EPS && Math.abs(a.x - b.x) >= EPS;
export const lineKey = (a: Point, b: Point) =>
  horizontal(a, b)
    ? `h${Math.round(a.y * 1000)}`
    : Math.abs(a.x - b.x) < EPS && Math.abs(a.y - b.y) >= EPS
      ? `v${Math.round(a.x * 1000)}`
      : undefined;
export const onGrid = (value: number) => Math.round(value / GRID_CLEARANCE) * GRID_CLEARANCE;
/** The size a device is drawn at, its virtual machines included. */
export const deviceSize = (p: Project, id: string) => {
  const device = p.devices.find((d) => d.id === id)!;
  return dimensions(device, undefined, p.devices.filter((vm) => vm.hostId === device.id).length, !!device.hostId);
};
