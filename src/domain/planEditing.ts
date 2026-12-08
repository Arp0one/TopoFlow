import { defaultFloorName, type PlanWall } from "./floorPlanGeometry";
import { uid, type FloorPlan, type Point } from "./model";

/**
 * Changes made to a floor plan's walls and settings. Each function takes the plan and returns the
 * new one (nothing is changed in place). Placing devices is in `planPlacement.ts`.
 */

export function newFloorPlan(existing: FloorPlan[]): FloorPlan {
  return {
    id: uid(),
    name: defaultFloorName(existing),
    building: "Bâtiment principal",
    width: 1200,
    height: 800,
    pixelsPerMeter: 50,
    showDimensions: true,
    backgroundType: "none",
    walls: [],
    placements: {},
  };
}

/** A wall from `start` to `end`; the thickness typed in centimetres is kept between 1 and 200. */
export function addWall(plan: FloorPlan, start: Point, end: Point, thicknessCm: number): FloorPlan {
  const thicknessMeters = Math.max(1, Math.min(200, thicknessCm || 12)) / 100;
  return { ...plan, walls: [...(plan.walls ?? []), { x1: start.x, y1: start.y, x2: end.x, y2: end.y, thicknessMeters }] };
}

export function moveWallEnd(plan: FloorPlan, index: number, end: "start" | "end", point: Point): FloorPlan {
  return {
    ...plan,
    walls: (plan.walls ?? []).map((wall, position) =>
      position !== index ? wall : end === "start" ? { ...wall, x1: point.x, y1: point.y } : { ...wall, x2: point.x, y2: point.y },
    ),
  };
}

export const removeLastWall = (plan: FloorPlan): FloorPlan => ({ ...plan, walls: (plan.walls ?? []).slice(0, -1) });

export const removeWalls = (plan: FloorPlan, indices: Set<number>): FloorPlan => ({
  ...plan,
  walls: (plan.walls ?? []).filter((_, index) => !indices.has(index)),
});

export const removeBackground = (plan: FloorPlan): FloorPlan => ({
  ...plan,
  backgroundType: "none",
  backgroundDataUrl: undefined,
  backgroundPreviewDataUrl: undefined,
});

/** Two wall ends at the same place share one handle: this is what identifies the place. */
export const wallEndKey = (point: Point) => `${point.x.toFixed(2)}:${point.y.toFixed(2)}`;

export const endsOfWall = (wall: PlanWall): [Point, Point] => [
  { x: wall.x1, y: wall.y1 },
  { x: wall.x2, y: wall.y2 },
];

/** Every distinct wall end of a plan. */
export function wallEnds(walls: PlanWall[]): Point[] {
  const unique = new Map<string, Point>();
  for (const wall of walls) for (const point of endsOfWall(wall)) unique.set(wallEndKey(point), point);
  return [...unique.values()];
}

/** The round length (1, 2 or 5 × a power of ten, in metres) drawing the closest to 110 px. */
export function scaleBarLength(pixelsPerMeter: number): number {
  const candidates = Array.from({ length: 11 }, (_, power) => 10 ** (power - 3)).flatMap((base) => [base, base * 2, base * 5]);
  return candidates.reduce((best, candidate) =>
    Math.abs(candidate * pixelsPerMeter - 110) < Math.abs(best * pixelsPerMeter - 110) ? candidate : best,
  );
}

/** How close a pointer must be to a wall end for it to catch the wall being drawn. */
export const wallSnapDistance = (pixelsPerMeter: number) => Math.max(8, pixelsPerMeter * 0.18);
