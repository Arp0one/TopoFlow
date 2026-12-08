import type { FloorPlan, Point } from "./model";

export type PlanWall = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thicknessMeters: number;
};

export type EnclosedArea = {
  points: Point[];
  areaSquareMeters: number;
  center: Point;
};

const pointKey = (point: Point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`;

export function snapWallStart(point: Point, walls: PlanWall[], pixelsPerMeter: number): Point {
  const tolerance = Math.max(8, pixelsPerMeter * 0.18);
  let nearestEndpoint: Point | undefined;
  let nearestEndpointDistance = tolerance;
  for (const wall of walls) {
    for (const endpoint of [
      { x: wall.x1, y: wall.y1 },
      { x: wall.x2, y: wall.y2 },
    ]) {
      const distance = Math.hypot(point.x - endpoint.x, point.y - endpoint.y);
      if (distance < nearestEndpointDistance) {
        nearestEndpoint = endpoint;
        nearestEndpointDistance = distance;
      }
    }
  }
  if (nearestEndpoint) return { ...nearestEndpoint };
  let nearest: Point | undefined;
  let nearestDistance = tolerance;
  for (const wall of walls) {
    const dx = wall.x2 - wall.x1,
      dy = wall.y2 - wall.y1;
    const lengthSquared = dx * dx + dy * dy;
    if (!lengthSquared) continue;
    const ratio = Math.max(0, Math.min(1, ((point.x - wall.x1) * dx + (point.y - wall.y1) * dy) / lengthSquared));
    const projected = { x: wall.x1 + ratio * dx, y: wall.y1 + ratio * dy };
    const distance = Math.hypot(point.x - projected.x, point.y - projected.y);
    if (distance < nearestDistance) {
      nearest = projected;
      nearestDistance = distance;
    }
  }
  if (nearest) return nearest;
  const grid = Math.max(2, Math.round(pixelsPerMeter / 10));
  return { x: Math.round(point.x / grid) * grid, y: Math.round(point.y / grid) * grid };
}

/** Snap a raw pointer location to an existing wall (or its endpoint) before
 * angle/length constraints are applied, so a connection is not lost by rounding. */
export function snapWallEnd(point: Point, walls: PlanWall[], pixelsPerMeter: number, origin?: Point): Point | undefined {
  const tolerance = Math.max(8, pixelsPerMeter * 0.18);
  const minimumFromOrigin = origin ? Math.max(3, tolerance * 0.5) : 0;
  let nearestEndpoint: Point | undefined;
  let nearestEndpointDistance = tolerance;
  for (const wall of walls) {
    for (const endpoint of [
      { x: wall.x1, y: wall.y1 },
      { x: wall.x2, y: wall.y2 },
    ]) {
      if (origin && Math.hypot(endpoint.x - origin.x, endpoint.y - origin.y) < minimumFromOrigin) continue;
      const distance = Math.hypot(point.x - endpoint.x, point.y - endpoint.y);
      if (distance < nearestEndpointDistance) {
        nearestEndpoint = endpoint;
        nearestEndpointDistance = distance;
      }
    }
  }
  if (nearestEndpoint) return { ...nearestEndpoint };

  let nearest: Point | undefined;
  let nearestDistance = tolerance;
  for (const wall of walls) {
    const dx = wall.x2 - wall.x1,
      dy = wall.y2 - wall.y1;
    const lengthSquared = dx * dx + dy * dy;
    if (!lengthSquared) continue;
    const ratio = Math.max(0, Math.min(1, ((point.x - wall.x1) * dx + (point.y - wall.y1) * dy) / lengthSquared));
    const projected = { x: wall.x1 + ratio * dx, y: wall.y1 + ratio * dy };
    if (origin && Math.hypot(projected.x - origin.x, projected.y - origin.y) < minimumFromOrigin) continue;
    const distance = Math.hypot(point.x - projected.x, point.y - projected.y);
    if (distance < nearestDistance) {
      nearest = projected;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export type WallEnd = { point: Point; angleDegrees: number };

const normalizeAngle = (degrees: number) => ((degrees % 360) + 360) % 360;
const angleDifference = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

export function constrainWallEnd(
  start: Point,
  cursor: Point,
  walls: PlanWall[],
  pixelsPerMeter: number,
  exactLengthMeters?: number,
  preciseAngleDegrees?: number,
): WallEnd {
  const dx = cursor.x - start.x,
    dy = cursor.y - start.y;
  const cursorLength = Math.hypot(dx, dy);
  const pointerAngle = normalizeAngle((Math.atan2(dy, dx) * 180) / Math.PI);
  if (cursorLength < 1 && exactLengthMeters === undefined) return { point: { ...start }, angleDegrees: pointerAngle };
  let angle = pointerAngle;
  const precise = preciseAngleDegrees !== undefined && Number.isFinite(preciseAngleDegrees) ? normalizeAngle(preciseAngleDegrees) : undefined;
  const commonAngles = Array.from({ length: 24 }, (_, index) => index * 15);
  const nearestAngle = commonAngles.reduce((best, candidate) =>
    angleDifference(pointerAngle, candidate) < angleDifference(pointerAngle, best) ? candidate : best,
  );
  if (precise !== undefined) angle = precise;
  else if (angleDifference(pointerAngle, nearestAngle) <= 4) angle = nearestAngle;

  const tolerance = Math.max(8, pixelsPerMeter * 0.18);
  const grid = Math.max(2, pixelsPerMeter / 10);
  const length =
    exactLengthMeters !== undefined && exactLengthMeters > 0
      ? exactLengthMeters * pixelsPerMeter
      : Math.max(grid, Math.round(cursorLength / grid) * grid);
  const radians = (angle * Math.PI) / 180;
  let end = { x: start.x + length * Math.cos(radians), y: start.y + length * Math.sin(radians) };
  if (exactLengthMeters === undefined) {
    let nearestEndpoint: Point | undefined;
    let nearestEndpointDistance = tolerance;
    for (const wall of walls) {
      for (const endpoint of [
        { x: wall.x1, y: wall.y1 },
        { x: wall.x2, y: wall.y2 },
      ]) {
        const distance = Math.hypot(end.x - endpoint.x, end.y - endpoint.y);
        if (distance < nearestEndpointDistance) {
          nearestEndpoint = endpoint;
          nearestEndpointDistance = distance;
        }
      }
    }
    if (nearestEndpoint) end = { ...nearestEndpoint };
    let nearestPoint: Point | undefined;
    let nearestDistance = tolerance;
    for (const wall of nearestEndpoint ? [] : walls) {
      const wallDx = wall.x2 - wall.x1,
        wallDy = wall.y2 - wall.y1;
      const wallLength2 = wallDx * wallDx + wallDy * wallDy;
      if (!wallLength2) continue;
      const ratio = Math.max(0, Math.min(1, ((end.x - wall.x1) * wallDx + (end.y - wall.y1) * wallDy) / wallLength2));
      const projected = { x: wall.x1 + ratio * wallDx, y: wall.y1 + ratio * wallDy };
      const distance = Math.hypot(end.x - projected.x, end.y - projected.y);
      if (distance < nearestDistance) {
        nearestPoint = projected;
        nearestDistance = distance;
      }
    }
    if (nearestPoint) end = nearestPoint;
  }
  const point = {
    x: Math.max(0, Math.min(10000, end.x)),
    y: Math.max(0, Math.min(10000, end.y)),
  };
  return {
    point,
    angleDegrees:
      Math.hypot(point.x - start.x, point.y - start.y) > 0
        ? normalizeAngle((Math.atan2(point.y - start.y, point.x - start.x) * 180) / Math.PI)
        : angle,
  };
}

/**
 * Where a wall drawn from `start` ends for a pointer at `cursor`: on an existing wall end when
 * the pointer is close to one, otherwise at the typed length / angle or the nearest usual angle.
 */
export function wallEndFor(
  start: Point,
  cursor: Point,
  walls: PlanWall[],
  pixelsPerMeter: number,
  typedLengthMeters?: number,
  typedAngleDegrees?: number,
): WallEnd {
  const snapped = snapWallEnd(cursor, walls, pixelsPerMeter, start);
  if (snapped) return { point: snapped, angleDegrees: normalizeAngle((Math.atan2(snapped.y - start.y, snapped.x - start.x) * 180) / Math.PI) };
  return constrainWallEnd(start, cursor, walls, pixelsPerMeter, typedLengthMeters, typedAngleDegrees);
}

/** Splits segment intersections and walks bounded faces in the wall graph. */
export function findEnclosedAreas(walls: PlanWall[], pixelsPerMeter: number): EnclosedArea[] {
  const cuts = new Map<PlanWall, number[]>();
  for (const wall of walls) {
    cuts.set(wall, [0, 1]);
  }
  for (let i = 0; i < walls.length; i++) {
    const a = walls[i],
      ar = { x: a.x2 - a.x1, y: a.y2 - a.y1 };
    for (let j = i + 1; j < walls.length; j++) {
      const b = walls[j],
        br = { x: b.x2 - b.x1, y: b.y2 - b.y1 };
      const qmp = { x: b.x1 - a.x1, y: b.y1 - a.y1 };
      const cross = (u: Point, v: Point) => u.x * v.y - u.y * v.x;
      const denominator = cross(ar, br);
      if (Math.abs(denominator) > 0.001) {
        const t = cross(qmp, br) / denominator;
        const u = cross(qmp, ar) / denominator;
        if (t >= -0.0001 && t <= 1.0001 && u >= -0.0001 && u <= 1.0001) {
          cuts.get(a)!.push(Math.max(0, Math.min(1, t)));
          cuts.get(b)!.push(Math.max(0, Math.min(1, u)));
        }
      } else if (Math.abs(cross(qmp, ar)) <= 0.01) {
        const addProjection = (wall: PlanWall, point: Point, direction: Point) => {
          const length2 = direction.x * direction.x + direction.y * direction.y;
          if (!length2) return;
          const ratio = ((point.x - wall.x1) * direction.x + (point.y - wall.y1) * direction.y) / length2;
          if (ratio > 0.0001 && ratio < 0.9999) cuts.get(wall)!.push(ratio);
        };
        addProjection(a, { x: b.x1, y: b.y1 }, ar);
        addProjection(a, { x: b.x2, y: b.y2 }, ar);
        addProjection(b, { x: a.x1, y: a.y1 }, br);
        addProjection(b, { x: a.x2, y: a.y2 }, br);
      }
    }
  }

  const graph = new Map<string, Map<string, Point>>();
  const addEdge = (a: Point, b: Point) => {
    const ka = pointKey(a),
      kb = pointKey(b);
    if (ka === kb) return;
    if (!graph.has(ka)) graph.set(ka, new Map());
    if (!graph.has(kb)) graph.set(kb, new Map());
    graph.get(ka)!.set(kb, b);
    graph.get(kb)!.set(ka, a);
  };
  for (const wall of walls) {
    const values = [...new Set(cuts.get(wall)!.map((value) => Number(value.toFixed(6))))].sort((a, b) => a - b);
    const pointAt = (ratio: number): Point => ({
      x: wall.x1 + ratio * (wall.x2 - wall.x1),
      y: wall.y1 + ratio * (wall.y2 - wall.y1),
    });
    for (let index = 1; index < values.length; index++) addEdge(pointAt(values[index - 1]), pointAt(values[index]));
  }

  const visited = new Set<string>();
  const areas: EnclosedArea[] = [];
  const directed = (a: string, b: string) => `${a}>${b}`;
  for (const [from, neighbors] of graph) {
    for (const to of neighbors.keys()) {
      if (visited.has(directed(from, to))) continue;
      const polygon: Point[] = [];
      let a = from,
        b = to,
        closed = false,
        guard = 0;
      while (guard++ < 10000) {
        visited.add(directed(a, b));
        polygon.push(graph.get(a)!.get(b)!);
        const origin = graph.get(b)!.get(a)!;
        const choices = [...graph.get(b)!.entries()].sort(
          (left, right) => Math.atan2(left[1].y - origin.y, left[1].x - origin.x) - Math.atan2(right[1].y - origin.y, right[1].x - origin.x),
        );
        const reverse = choices.findIndex(([key]) => key === a);
        if (reverse < 0 || !choices.length) break;
        const next = choices[(reverse - 1 + choices.length) % choices.length][0];
        a = b;
        b = next;
        if (a === from && b === to) {
          closed = true;
          break;
        }
      }
      if (!closed || polygon.length < 3) continue;
      const signedArea =
        polygon.reduce((sum, point, index) => {
          const next = polygon[(index + 1) % polygon.length];
          return sum + point.x * next.y - next.x * point.y;
        }, 0) / 2;
      if (signedArea <= 1) continue; // The reverse, negative cycle is the unbounded exterior.
      let centroidX = 0,
        centroidY = 0;
      for (let index = 0; index < polygon.length; index++) {
        const point = polygon[index],
          next = polygon[(index + 1) % polygon.length];
        const cross = point.x * next.y - next.x * point.y;
        centroidX += (point.x + next.x) * cross;
        centroidY += (point.y + next.y) * cross;
      }
      const center = { x: centroidX / (6 * signedArea), y: centroidY / (6 * signedArea) };
      const signature = [...new Set(polygon.map(pointKey))].sort().join("|");
      if (areas.some((area) => [...new Set(area.points.map(pointKey))].sort().join("|") === signature)) continue;
      areas.push({ points: polygon, areaSquareMeters: signedArea / pixelsPerMeter ** 2, center });
    }
  }
  return areas;
}

/** Fits an image into the canvas limits without changing its aspect ratio. */
export function planImageDimensions(width: number, height: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) throw Error("Les dimensions de l’image sont invalides.");
  let scale = Math.min(1, 1600 / Math.max(width, height));
  scale = Math.max(scale, 240 / width, 160 / height);
  if (Math.max(width, height) * scale > 10000) throw Error("Le ratio de cette image ne permet pas de l’adapter au plan.");
  return {
    width: Math.max(240, Math.round(width * scale)),
    height: Math.max(160, Math.round(height * scale)),
  };
}

export function segmentIntersectsRect(x1: number, y1: number, x2: number, y2: number, left: number, top: number, right: number, bottom: number) {
  let low = 0,
    high = 1;
  const dx = x2 - x1,
    dy = y2 - y1;
  for (const [p, q] of [
    [-dx, x1 - left],
    [dx, right - x1],
    [-dy, y1 - top],
    [dy, bottom - y1],
  ]) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const ratio = q / p;
    if (p < 0) low = Math.max(low, ratio);
    else high = Math.min(high, ratio);
    if (low > high) return false;
  }
  return true;
}

export function wallAngleArc(start: Point, end: Point, walls: PlanWall[]) {
  const cursorAngle = Math.atan2(end.y - start.y, end.x - start.x);
  const connected = walls.find(
    (wall) => Math.hypot(wall.x1 - start.x, wall.y1 - start.y) < 2 || Math.hypot(wall.x2 - start.x, wall.y2 - start.y) < 2,
  );
  let referenceAngle = 0;
  if (connected) {
    const fromStart = Math.hypot(connected.x1 - start.x, connected.y1 - start.y) < 2;
    const other = fromStart ? { x: connected.x2 - start.x, y: connected.y2 - start.y } : { x: connected.x1 - start.x, y: connected.y1 - start.y };
    referenceAngle = Math.atan2(other.y, other.x);
  }
  let delta = ((cursorAngle - referenceAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  if (!Number.isFinite(delta)) delta = 0;
  const degrees = (Math.abs(delta) * 180) / Math.PI;
  const radius = 28;
  const startPoint = { x: start.x + radius * Math.cos(referenceAngle), y: start.y + radius * Math.sin(referenceAngle) };
  const endPoint = { x: start.x + radius * Math.cos(referenceAngle + delta), y: start.y + radius * Math.sin(referenceAngle + delta) };
  const labelRadius = radius + 13;
  const middleAngle = referenceAngle + delta / 2;
  return {
    degrees,
    path: `M ${startPoint.x} ${startPoint.y} A ${radius} ${radius} 0 0 ${delta >= 0 ? 1 : 0} ${endPoint.x} ${endPoint.y}`,
    label: { x: start.x + labelRadius * Math.cos(middleAngle), y: start.y + labelRadius * Math.sin(middleAngle) },
  };
}

export function defaultFloorName(plans: FloorPlan[]) {
  if (!plans.length) return "Rez-de-chaussée";
  let level = Math.max(1, plans.length);
  let name = level === 1 ? "1er étage" : `${level}e étage`;
  while (plans.some((plan) => plan.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
    level++;
    name = level === 1 ? "1er étage" : `${level}e étage`;
  }
  return name;
}
