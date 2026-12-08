import type { Rect } from "../layout";
import type { Point } from "../model";
import { EPS, GRID_CLEARANCE, clear, inflate, lineKey } from "./geometry";

/**
 * The last touch: cables that still share a stretch are set side by side.
 */

/**
 * Spreads cables that share a line over the same span into parallel lanes, so two cables
 * never share a segment. The end segments (out of a device) are not moved: attach points are
 * already distinct. A cable whose lanes would come too close to a device keeps its route.
 */
export function separateLanes(routes: Map<string, Point[]>, rects: Rect[]) {
  type Entry = { id: string; index: number; from: number; to: number; turn: number };
  const groups = new Map<string, Entry[]>();
  for (const [id, points] of routes)
    for (let index = 1; index < points.length - 2; index++) {
      const a = points[index],
        b = points[index + 1],
        key = lineKey(a, b);
      if (!key) continue;
      const isHorizontal = key.startsWith("h"),
        axis = (q: Point) => (isHorizontal ? q.y : q.x),
        along = (q: Point) => (isHorizontal ? q.x : q.y);
      // Where the cable comes from and goes to on either side of the run: it decides the lane order.
      const turn = axis(points[index - 1]) - axis(a) + (axis(points[index + 2]) - axis(a));
      groups.set(key, [...(groups.get(key) ?? []), { id, index, from: Math.min(along(a), along(b)), to: Math.max(along(a), along(b)), turn }]);
    }
  const moved = new Map<string, Point[]>();
  const shift = (entry: Entry, key: string, offset: number) => {
    const points = moved.get(entry.id) ?? routes.get(entry.id)!.map((q) => ({ ...q }));
    for (const i of [entry.index, entry.index + 1])
      if (key.startsWith("h")) points[i].y += offset;
      else points[i].x += offset;
    moved.set(entry.id, points);
  };
  for (const [key, entries] of groups) {
    entries.sort((s, t) => s.from - t.from);
    // Clusters of runs overlapping one another.
    let cluster: Entry[] = [],
      reach = -Infinity;
    const flush = () => {
      const cables = [...new Set(cluster.map((entry) => entry.id))];
      if (cables.length > 1) {
        const order = cables.sort(
          (s, t) =>
            Math.min(...cluster.filter((e) => e.id === s).map((e) => e.turn)) - Math.min(...cluster.filter((e) => e.id === t).map((e) => e.turn)) ||
            s.localeCompare(t),
        );
        // A whole square apart, around the line they shared: they stay on the grid.
        order.forEach((id, lane) => {
          const offset = (lane - Math.floor((order.length - 1) / 2)) * GRID_CLEARANCE;
          if (offset) cluster.filter((e) => e.id === id).forEach((e) => shift(e, key, offset));
        });
      }
      cluster = [];
    };
    for (const entry of entries) {
      if (entry.from >= reach - EPS) flush();
      cluster.push(entry);
      reach = Math.max(reach, entry.to);
    }
    flush();
  }
  const bodies = rects.map((r) => inflate(r, 2));
  // The end segments touch their own device by design: only the moved middle is held to the margin.
  for (const [id, points] of moved) if (clear(points, rects) && clear(points.slice(1, -1), bodies)) routes.set(id, points);
}
