import { type Rect, intersects } from "../layout";
import type { Point } from "../model";
import { EPS, GRID_CLEARANCE, clear, horizontal, length, lineKey, onGrid, segmentHits, simplify } from "./geometry";

/**
 * The search for one cable's path around the obstacles: A* on the lines of the grid, where turning,
 * running along another cable or crossing it costs extra length.
 */

const BEND_COST = 24;
/** Per unit of length run along an earlier cable, and per crossing of one. */
const OVERLAP_COST = 3;
const CROSSING_COST = 60;
/** Costs of running along, or across, the cables already routed. */
interface Penalties {
  overlap(a: Point, b: Point): number;
  crossings(a: Point, b: Point): number;
}
type Span = { from: number; to: number; anchor?: string };
const pointKey = (q: Point) => `${Math.round(q.x * 1000)},${Math.round(q.y * 1000)}`;
/** Orthogonal segments of the cables already routed, indexed by their line. */
export class UsedSegments implements Penalties {
  private lines = new Map<string, Span[]>();
  private segments: [Point, Point][] = [];
  add(points: Point[]) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      this.segments.push([a, b]);
      const key = lineKey(a, b);
      if (!key) continue;
      const span = horizontal(a, b) ? [a.x, b.x] : [a.y, b.y];
      // End segments remember their connection point: other cables may join them there.
      const anchor = i === 1 ? pointKey(points[0]) : i === points.length - 1 ? pointKey(points.at(-1)!) : undefined;
      this.lines.set(key, [...(this.lines.get(key) ?? []), { from: Math.min(...span), to: Math.max(...span), anchor }]);
    }
  }
  /** Length of a–b run along earlier cables (same line, overlapping span). */
  overlap(a: Point, b: Point, shared?: Set<string>) {
    const key = lineKey(a, b);
    const spans = key ? this.lines.get(key) : undefined;
    if (!spans) return 0;
    const [from, to] = horizontal(a, b) ? [Math.min(a.x, b.x), Math.max(a.x, b.x)] : [Math.min(a.y, b.y), Math.max(a.y, b.y)];
    return spans.reduce(
      (sum, span) => (span.anchor && shared?.has(span.anchor) ? sum : sum + Math.max(0, Math.min(to, span.to) - Math.max(from, span.from))),
      0,
    );
  }
  /** Earlier cables crossed (strictly) by a–b. */
  crossings(a: Point, b: Point) {
    let count = 0;
    for (const [c, d] of this.segments) {
      const [h1, h2, v1, v2] = horizontal(a, b) ? [a, b, c, d] : [c, d, a, b];
      if (!horizontal(h1, h2) || horizontal(v1, v2) || Math.abs(v1.x - v2.x) > EPS) continue;
      const x = v1.x,
        y = h1.y;
      if (x > Math.min(h1.x, h2.x) + EPS && x < Math.max(h1.x, h2.x) - EPS && y > Math.min(v1.y, v2.y) + EPS && y < Math.max(v1.y, v2.y) - EPS)
        count++;
    }
    return count;
  }
  /**
   * Penalties for one cable: several cables may share a connection point, so joining another
   * cable's end segment at one of this cable's own points is free (they form one trunk).
   */
  forCable(anchors: Point[]): Penalties {
    const shared = new Set(anchors.map(pointKey));
    return { overlap: (a, b) => this.overlap(a, b, shared), crossings: (a, b) => this.crossings(a, b) };
  }
}
interface State {
  key: number;
  cost: number;
  score: number;
  node: number;
  dir: number;
}
class MinHeap {
  items: State[] = [];
  push(s: State) {
    let i = this.items.length;
    this.items.push(s);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.items[parent].score <= s.score) break;
      this.items[i] = this.items[parent];
      i = parent;
    }
    this.items[i] = s;
  }
  pop() {
    const first = this.items[0],
      last = this.items.pop()!;
    if (this.items.length) {
      let i = 0;
      while (i * 2 + 1 < this.items.length) {
        let child = i * 2 + 1;
        if (child + 1 < this.items.length && this.items[child + 1].score < this.items[child].score) child++;
        if (this.items[child].score >= last.score) break;
        this.items[i] = this.items[child];
        i = child;
      }
      this.items[i] = last;
    }
    return first;
  }
}
/** A rectangle's edges brought out onto the lines of the grid around it. */
const gridEdges = (from: number, size: number) => [
  Math.floor(from / GRID_CLEARANCE + EPS) * GRID_CLEARANCE,
  Math.ceil((from + size) / GRID_CLEARANCE - EPS) * GRID_CLEARANCE,
];
/**
 * Rectilinear visibility grid with A*: coordinates occur only at the ends and around the
 * obstacles, on the grid lines just outside them, so cables run on the grid and large empty
 * spaces cost no extra cells.
 */
function search(start: Point, end: Point, rects: Rect[], used?: Penalties): Point[] | null {
  const xs = [...new Set([start.x, end.x, ...rects.flatMap((r) => gridEdges(r.x, r.width))])].sort((a, b) => a - b);
  const ys = [...new Set([start.y, end.y, ...rects.flatMap((r) => gridEdges(r.y, r.height))])].sort((a, b) => a - b);
  const width = xs.length,
    startNode = ys.indexOf(start.y) * width + xs.indexOf(start.x),
    endNode = ys.indexOf(end.y) * width + xs.indexOf(end.x);
  const point = (node: number) => ({
    x: xs[node % width],
    y: ys[Math.floor(node / width)],
  });
  const heap = new MinHeap(),
    dist = new Map<number, number>(),
    parents = new Map<number, number>();
  const key = startNode * 3 + 2;
  heap.push({
    key,
    node: startNode,
    dir: 2,
    cost: 0,
    score: length(start, end),
  });
  dist.set(key, 0);
  // Cache obstacle sets by row/column instead of scanning every obstacle for every step.
  const rows = new Map<number, Rect[]>(),
    cols = new Map<number, Rect[]>();
  const blocked = (a: Point, b: Point) => {
    const vertical = a.x === b.x,
      cache = vertical ? cols : rows,
      coord = vertical ? a.x : a.y;
    let relevant = cache.get(coord);
    if (!relevant) {
      relevant = rects.filter((r) =>
        vertical ? coord > r.x + EPS && coord < r.x + r.width - EPS : coord > r.y + EPS && coord < r.y + r.height - EPS,
      );
      cache.set(coord, relevant);
    }
    return relevant.some((r) => segmentHits(a, b, r));
  };
  let visits = 0;
  while (heap.items.length && visits++ < 80000) {
    const state = heap.pop();
    if (state.cost !== dist.get(state.key)) continue;
    if (state.node === endNode) {
      const path: Point[] = [];
      let k: number | undefined = state.key;
      while (k !== undefined) {
        path.push(point(Math.floor(k / 3)));
        k = parents.get(k);
      }
      return simplify(path.reverse());
    }
    const ix = state.node % width,
      iy = Math.floor(state.node / width),
      a = point(state.node);
    for (const [dx, dy, dir] of [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 1],
      [0, -1, 1],
    ]) {
      const nx = ix + dx,
        ny = iy + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= ys.length) continue;
      const node = ny * width + nx,
        b = point(node);
      if (blocked(a, b)) continue;
      const nextKey = node * 3 + dir,
        cost = state.cost + length(a, b) + (state.dir !== 2 && state.dir !== dir ? BEND_COST : 0) + (used ? used.overlap(a, b) * OVERLAP_COST : 0);
      if (cost >= (dist.get(nextKey) ?? Infinity)) continue;
      dist.set(nextKey, cost);
      parents.set(nextKey, state.key);
      heap.push({
        key: nextKey,
        node,
        dir,
        cost,
        score: cost + length(b, end),
      });
    }
  }
  return null; // Never fall back to an unsafe straight line.
}
/** Length, bends and, when other cables are known, length shared with them and crossings. */
function routeScore(points: Point[], used?: Penalties) {
  let score = 0;
  for (let i = 1; i < points.length; i++) {
    score += length(points[i - 1], points[i]);
    if (i > 1) score += BEND_COST;
    if (used) score += used.overlap(points[i - 1], points[i]) * OVERLAP_COST + used.crossings(points[i - 1], points[i]) * CROSSING_COST;
  }
  return score;
}
export function routeBetween(start: Point, end: Point, obstacles: Rect[], used?: Penalties): Point[] | null {
  const mx = (start.x + end.x) / 2,
    my = (start.y + end.y) / 2;
  // Simple shapes first (one or two bends). The middle run is tried on a grid line, then
  // one or two squares aside (so a second cable can run alongside the first instead of
  // crossing it).
  const runs = (middle: number) => [0, -1, 1, -2, 2].map((step) => onGrid(middle) + step * GRID_CLEARANCE);
  const candidates = [
    ...runs(my).map((y) => [start, { x: start.x, y }, { x: end.x, y }, end]),
    ...runs(mx).map((x) => [start, { x, y: start.y }, { x, y: end.y }, end]),
    [start, { x: start.x, y: end.y }, end],
    [start, { x: end.x, y: start.y }, end],
  ]
    .map(simplify)
    .filter((p) => clear(p, obstacles));
  let best: Point[] | null = null,
    bestScore = Infinity;
  for (const candidate of candidates) {
    const score = routeScore(candidate, used);
    if (score < bestScore - EPS) {
      best = candidate;
      bestScore = score;
    }
  }
  // A simple shape that shares nothing with other cables needs no search.
  if (best && (!used || bestScore <= routeScore(best))) return best;
  // Begin with nearby obstacles. If a detour hits a previously distant one, add
  // it and search again. Every successful result is certified against ALL nodes.
  const box = {
    x: Math.min(start.x, end.x) - 48,
    y: Math.min(start.y, end.y) - 48,
    width: Math.abs(start.x - end.x) + 96,
    height: Math.abs(start.y - end.y) + 96,
  };
  const active = new Set(obstacles.filter((r) => intersects(r, box)));
  let found: Point[] | null = null,
    impossible = false;
  for (let attempt = 0; attempt < 12 && !found; attempt++) {
    const path = search(start, end, [...active], used);
    // No way around the nearby obstacles: there is none around all of them either.
    if (!path) {
      impossible = true;
      break;
    }
    const blockers = obstacles.filter((r) => !active.has(r) && path.slice(1).some((b, i) => segmentHits(path[i], b, r)));
    if (!blockers.length) found = path;
    blockers.forEach((r) => active.add(r));
  }
  if (!found && !impossible) found = search(start, end, obstacles, used);
  if (found && routeScore(found, used) < bestScore - EPS) return found;
  return best;
}
