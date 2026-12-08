import { describe, expect, it } from "vitest";
import { addWall, moveWallEnd, newFloorPlan, removeLastWall, removeWalls, scaleBarLength, wallEnds } from "../../src/domain/planEditing";

const plan = () => addWall(addWall(newFloorPlan([]), { x: 0, y: 0 }, { x: 100, y: 0 }, 12), { x: 100, y: 0 }, { x: 100, y: 50 }, 20);

describe("plan editing", () => {
  it("stores the wall thickness in metres, within its limits", () => {
    expect(plan().walls?.map((wall) => wall.thicknessMeters)).toEqual([0.12, 0.2]);
    expect(addWall(newFloorPlan([]), { x: 0, y: 0 }, { x: 1, y: 0 }, 900).walls?.[0].thicknessMeters).toBe(2);
    expect(addWall(newFloorPlan([]), { x: 0, y: 0 }, { x: 1, y: 0 }, 0).walls?.[0].thicknessMeters).toBe(0.12);
  });

  it("moves one end of one wall", () => {
    const moved = moveWallEnd(plan(), 1, "end", { x: 7, y: 8 });
    expect(moved.walls?.[1]).toMatchObject({ x1: 100, y1: 0, x2: 7, y2: 8 });
    expect(moved.walls?.[0]).toEqual(plan().walls?.[0]);
  });

  it("removes the last wall, or the selected ones", () => {
    expect(removeLastWall(plan()).walls).toHaveLength(1);
    expect(removeWalls(plan(), new Set([0])).walls?.[0]).toMatchObject({ y2: 50 });
  });

  it("counts a shared wall end once", () => {
    expect(wallEnds(plan().walls ?? [])).toHaveLength(3);
  });

  it("chooses a round scale bar near 110 px", () => {
    expect(scaleBarLength(50)).toBe(2);
    expect(scaleBarLength(100)).toBe(1);
    expect(scaleBarLength(5)).toBe(20);
  });
});
