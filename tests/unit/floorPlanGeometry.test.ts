import { describe, expect, it } from "vitest";
import {
  wallEndFor,
  constrainWallEnd,
  defaultFloorName,
  findEnclosedAreas,
  planImageDimensions,
  segmentIntersectsRect,
  snapWallEnd,
  snapWallStart,
  wallAngleArc,
  type PlanWall,
} from "../../src/domain/floorPlanGeometry";
import type { FloorPlan } from "../../src/domain/model";

const wall = (x1: number, y1: number, x2: number, y2: number): PlanWall => ({
  x1,
  y1,
  x2,
  y2,
  thicknessMeters: 0.12,
});

describe("floor plan metric geometry", () => {
  it("supports free angles, common-angle snapping and exact metric lengths", () => {
    const walls = [wall(0, 0, 200, 0), wall(200, 0, 200, 100)];
    const snapped = constrainWallEnd({ x: 0, y: 0 }, { x: 100, y: 104 }, [], 100);
    expect(snapped.angleDegrees).toBe(45);
    expect(snapped.point.x).toBeCloseTo(snapped.point.y);
    const precise = constrainWallEnd({ x: 0, y: 0 }, { x: 100, y: 104 }, [], 100, 2, 30);
    expect(precise.angleDegrees).toBe(30);
    expect(Math.hypot(precise.point.x, precise.point.y)).toBeCloseTo(200);
    expect(snapWallStart({ x: 199, y: 4 }, walls, 100)).toEqual({ x: 200, y: 0 });
    const joined = constrainWallEnd({ x: 0, y: 0 }, { x: 199, y: 4 }, walls, 100);
    expect(joined.point).toEqual({ x: 200, y: 0 });
  });

  it("snaps a new wall between the interior points of two existing walls", () => {
    const walls = [wall(100, 0, 100, 200), wall(300, 0, 300, 200)];
    const start = snapWallStart({ x: 102, y: 60 }, walls, 100);
    const end = snapWallEnd({ x: 297, y: 140 }, walls, 100);
    expect(start).toEqual({ x: 100, y: 60 });
    expect(end).toEqual({ x: 300, y: 140 });
  });

  it("reuses exact endpoint coordinates for chained wall connections", () => {
    const walls = [wall(20, 40, 120, 40), wall(220, 40, 220, 140)];
    const start = snapWallStart({ x: 121, y: 41 }, walls, 100);
    const end = snapWallEnd({ x: 218, y: 141 }, walls, 100, start);
    expect(start).toEqual({ x: 120, y: 40 });
    expect(end).toEqual({ x: 220, y: 140 });
    const joined = wall(start.x, start.y, end!.x, end!.y);
    expect(joined.x1).toBe(walls[0].x2);
    expect(joined.y1).toBe(walls[0].y2);
    expect(joined.x2).toBe(walls[1].x2);
    expect(joined.y2).toBe(walls[1].y2);
  });

  it("does not snap a chained segment back onto its starting endpoint", () => {
    const walls = [wall(0, 0, 100, 0), wall(100, 0, 100, 100)];
    expect(snapWallEnd({ x: 101, y: 2 }, walls, 100, { x: 100, y: 0 })).toBeUndefined();
    expect(snapWallEnd({ x: 100, y: 99 }, walls, 100, { x: 100, y: 0 })).toEqual({ x: 100, y: 100 });
  });

  it("finds enclosed room surfaces and splits a shared wall at intersections", () => {
    const rectangle = [wall(0, 0, 400, 0), wall(400, 0, 400, 200), wall(400, 200, 0, 200), wall(0, 200, 0, 0)];
    expect(findEnclosedAreas(rectangle, 100).map((area) => area.areaSquareMeters)).toEqual([8]);

    const divided = [...rectangle, wall(200, 0, 200, 200)];
    expect(
      findEnclosedAreas(divided, 100)
        .map((area) => area.areaSquareMeters)
        .sort(),
    ).toEqual([4, 4]);

    const diagonalRoom = [wall(0, 0, 300, 0), wall(300, 0, 200, 200), wall(200, 200, 0, 200), wall(0, 200, 0, 0)];
    expect(findEnclosedAreas(diagonalRoom, 100).map((area) => area.areaSquareMeters)).toEqual([5]);

    const intersectingDiagonals = [wall(0, 0, 200, 200), wall(200, 200, 0, 200), wall(0, 200, 200, 0)];
    expect(findEnclosedAreas(intersectingDiagonals, 100).map((area) => area.areaSquareMeters)).toEqual([1]);
  });
});

describe("floor plan helpers", () => {
  it("ends a wall on a nearby wall end, otherwise at the typed length", () => {
    const walls = [{ x1: 0, y1: 0, x2: 100, y2: 0, thicknessMeters: 0.12 }];
    // Close to the end of the existing wall: the new wall ends exactly on it.
    expect(wallEndFor({ x: 100, y: 200 }, { x: 103, y: 2 }, walls, 50).point).toEqual({ x: 100, y: 0 });
    // Far from any wall end, 2 m typed at 50 px/m: 100 px long.
    const typed = wallEndFor({ x: 0, y: 300 }, { x: 400, y: 300 }, walls, 50, 2);
    expect(Math.hypot(typed.point.x, typed.point.y - 300)).toBeCloseTo(100);
  });
  it("detects segments crossing a selection rectangle", () => {
    expect(segmentIntersectsRect(0, 50, 200, 50, 80, 0, 120, 100)).toBe(true);
    expect(segmentIntersectsRect(0, 150, 200, 150, 80, 0, 120, 100)).toBe(false);
    expect(segmentIntersectsRect(100, -50, 100, 20, 80, 0, 120, 100)).toBe(true);
  });
  it("measures the angle to a connected wall", () => {
    const arc = wallAngleArc({ x: 0, y: 0 }, { x: 0, y: 100 }, [wall(0, 0, 200, 0)]);
    expect(Math.round(arc.degrees)).toBe(90);
    expect(arc.path.startsWith("M 28 0 A 28 28")).toBe(true);
  });
  it("names new levels after existing ones", () => {
    const plan = (name: string) => ({ name }) as FloorPlan;
    expect(defaultFloorName([])).toBe("Rez-de-chaussée");
    expect(defaultFloorName([plan("Rez-de-chaussée")])).toBe("1er étage");
    expect(defaultFloorName([plan("RDC"), plan("2e étage")])).toBe("3e étage");
  });
  it("fits background images within the stage limits", () => {
    expect(planImageDimensions(3200, 1600)).toEqual({ width: 1600, height: 800 });
    expect(planImageDimensions(100, 100)).toEqual({ width: 240, height: 240 });
    expect(() => planImageDimensions(0, 10)).toThrow();
  });
});
