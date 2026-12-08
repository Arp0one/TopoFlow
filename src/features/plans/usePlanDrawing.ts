import { useMemo, useState } from "react";
import { snapWallEnd, snapWallStart, wallAngleArc, wallEndFor, type PlanWall } from "../../domain/floorPlanGeometry";
import { PLAN_WALLS_MAX, type FloorPlan, type Point } from "../../domain/model";
import { addWall, endsOfWall, moveWallEnd, removeLastWall, removeWalls, wallEndKey, wallEnds, wallSnapDistance } from "../../domain/planEditing";
import { t } from "../../i18n";
import type { PlanTool } from "./PlanToolbar";
import type { WallEndDrag } from "./PlanWallsLayer";

/**
 * The drawing tools of a plan: the wall being drawn and its preview, the two points of a
 * calibration, and the selected walls and the wall end being dragged.
 */
export function usePlanDrawing({
  plan,
  walls,
  pixelsPerMeter,
  readOnly,
  updatePlan,
  say,
}: {
  plan?: FloorPlan;
  walls: PlanWall[];
  pixelsPerMeter: number;
  readOnly: boolean;
  updatePlan: (id: string, update: (plan: FloorPlan) => FloorPlan) => void;
  say: (message: string) => void;
}) {
  const [tool, setTool] = useState<PlanTool>("select");
  const [wallStart, setWallStart] = useState<Point>();
  const [calibrationStart, setCalibrationStart] = useState<Point>();
  const [cursor, setCursor] = useState<Point>();
  const [selectedWall, setSelectedWall] = useState<number>();
  const [selectedWalls, setSelectedWalls] = useState<Set<number>>(() => new Set());
  const [hoveredWall, setHoveredWall] = useState<number>();
  const [draggedEnd, setDraggedEnd] = useState<WallEndDrag>();
  const [typedLengthDraft, setTypedLength] = useState("");
  const [typedAngleDraft, setTypedAngle] = useState("");
  const [wallThicknessCm, setWallThicknessCm] = useState("12");
  const [calibrationLength, setCalibrationLength] = useState("5");

  const allEnds = useMemo(() => wallEnds(walls), [walls]);
  /** Wall ends show on the walls being worked on: while drawing, selected or hovered. */
  const shownEnds = useMemo(() => {
    const shownWalls = new Set(selectedWalls);
    if (tool === "wall") walls.forEach((_, index) => shownWalls.add(index));
    if (hoveredWall !== undefined) shownWalls.add(hoveredWall);
    const keys = new Set(walls.flatMap((wall, index) => (shownWalls.has(index) ? endsOfWall(wall).map(wallEndKey) : [])));
    return allEnds.filter((point) => keys.has(wallEndKey(point)));
  }, [walls, allEnds, tool, selectedWalls, hoveredWall]);

  const snappedEnd = cursor ? snapWallEnd(cursor, walls, pixelsPerMeter, wallStart) : undefined;
  const snappedPoint = snappedEnd ? allEnds.find((point) => point.x === snappedEnd.x && point.y === snappedEnd.y) : undefined;
  const reach = wallSnapDistance(pixelsPerMeter);
  /** The nearby wall end the pointer is coming to, announced before it catches. */
  const approachingEnd =
    tool === "wall" && cursor
      ? (snappedPoint ??
        allEnds
          .filter((point) => !wallStart || Math.hypot(point.x - wallStart.x, point.y - wallStart.y) >= Math.max(3, reach * 0.5))
          .map((point) => ({ point, distance: Math.hypot(point.x - cursor.x, point.y - cursor.y) }))
          .filter(({ distance }) => distance <= reach * 1.75)
          .sort((a, b) => a.distance - b.distance)[0]?.point)
      : undefined;
  /** The wall length and angle typed in the toolbar, when they are valid. */
  const typedLength = typedLengthDraft.trim() && Number(typedLengthDraft) > 0 ? Number(typedLengthDraft) : undefined;
  const typedAngle = typedAngleDraft.trim() && Number(typedAngleDraft) >= 0 && Number(typedAngleDraft) < 360 ? Number(typedAngleDraft) : undefined;
  const preview =
    plan && tool === "wall" && wallStart && cursor ? wallEndFor(wallStart, cursor, walls, pixelsPerMeter, typedLength, typedAngle) : undefined;
  const angleArc = preview && wallStart ? wallAngleArc(wallStart, preview.point, walls) : undefined;

  const selectOnly = (index?: number) => {
    setSelectedWall(index);
    setSelectedWalls(index === undefined ? new Set() : new Set([index]));
  };
  /** Selects several walls at once; the last one is the one the toolbar speaks about. */
  const selectMany = (indices: Set<number>) => {
    setSelectedWalls(indices);
    setSelectedWall(indices.size ? Array.from(indices)[indices.size - 1] : undefined);
  };
  /** Forgets a wall or a calibration in progress. */
  const dropDrawing = () => {
    setWallStart(undefined);
    setCalibrationStart(undefined);
    setCursor(undefined);
  };
  /** Changes tool, dropping any wall or calibration in progress; drawing and calibrating start with no wall selected. */
  const switchTool = (next: PlanTool) => {
    setTool(next);
    dropDrawing();
    setDraggedEnd(undefined);
    if (next !== "select" && next !== "pan") selectOnly(undefined);
  };

  const finishWallAt = (end: Point) => {
    if (!plan || !wallStart || readOnly || Math.hypot(end.x - wallStart.x, end.y - wallStart.y) < 1) return;
    // The stored format accepts 2 000 walls per plan: past that the project could not be reloaded.
    if ((plan.walls ?? []).length >= PLAN_WALLS_MAX) {
      say(t("Limite de 2 000 murs atteinte sur ce plan."));
      return;
    }
    const start = wallStart;
    updatePlan(plan.id, (current) => addWall(current, start, end, Number(wallThicknessCm)));
    setWallStart(end);
    setCursor(undefined);
  };

  /** Two clicks on the plan and the distance typed give the scale. */
  const calibrateAt = (point: Point) => {
    if (!plan) return;
    if (!calibrationStart) {
      setCalibrationStart(point);
      setCursor(point);
      return;
    }
    const knownMeters = Number(calibrationLength);
    const pixels = Math.hypot(point.x - calibrationStart.x, point.y - calibrationStart.y);
    const scale = pixels / knownMeters;
    if (!Number.isFinite(scale) || knownMeters <= 0 || pixels < 1 || scale < 1 || scale > 5000) {
      say(t("Distance invalide. Choisissez deux points distincts et une échelle comprise entre 1 et 5 000 px/m."));
      return;
    }
    updatePlan(plan.id, (current) => ({ ...current, pixelsPerMeter: scale }));
    setTool("select");
    setCalibrationStart(undefined);
    setCursor(undefined);
    say("");
  };

  const drawWallAt = (point: Point) => {
    if (!plan) return;
    if (!wallStart) {
      const start = snapWallStart(point, walls, pixelsPerMeter);
      setWallStart(start);
      setCursor(start);
      return;
    }
    const raw = wallEndFor(wallStart, point, walls, pixelsPerMeter, typedLength, typedAngle).point;
    finishWallAt({ x: Math.max(0, Math.min(plan.width, raw.x)), y: Math.max(0, Math.min(plan.height, raw.y)) });
  };

  return {
    tool,
    setTool,
    switchTool,
    dropDrawing,
    wallStart,
    calibrationStart,
    cursor,
    preview,
    angleArc,
    approachingEnd,
    snappedEnd: snappedPoint,
    shownEnds,
    selectedWall,
    selectedWalls,
    draggedEnd,
    selectOnly,
    selectMany,
    typedLength: typedLengthDraft,
    setTypedLength,
    typedAngle: typedAngleDraft,
    setTypedAngle,
    wallThicknessCm,
    setWallThicknessCm,
    calibrationLength,
    setCalibrationLength,
    calibrateAt,
    drawWallAt,

    /** The pointer follows a wall or a calibration in progress. */
    follow(point: Point) {
      if ((tool === "wall" && wallStart) || (tool === "calibrate" && calibrationStart)) setCursor(point);
    },
    hoverWall(index: number, hovered: boolean) {
      setHoveredWall((current) => (hovered ? index : current === index ? undefined : current));
    },
    /** A click on a wall selects only it; with Ctrl / ⌘ it is added to or removed from the selection. */
    clickWall(index: number, additive: boolean) {
      if (!additive) {
        selectOnly(index);
        return;
      }
      const next = new Set(selectedWalls);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      setSelectedWalls(next);
      setSelectedWall(next.has(index) ? index : next.size ? Array.from(next)[next.size - 1] : undefined);
    },
    /** While drawing, a click on a wall end starts a new wall there, or ends the current one there. */
    startOrEndWallAt(point: Point) {
      if (!wallStart) {
        setWallStart({ x: point.x, y: point.y });
        setCursor({ x: point.x, y: point.y });
        return;
      }
      const end = snapWallEnd(point, walls, pixelsPerMeter, wallStart) ?? point;
      if (Math.hypot(end.x - wallStart.x, end.y - wallStart.y) >= 1) finishWallAt(end);
    },
    undoWall() {
      if (!plan) return;
      setWallStart(undefined);
      setCursor(undefined);
      selectOnly(undefined);
      updatePlan(plan.id, removeLastWall);
    },
    deleteSelectedWalls() {
      if (!plan || !selectedWalls.size) return;
      updatePlan(plan.id, (current) => removeWalls(current, selectedWalls));
      selectOnly(undefined);
    },
    grabEnd(drag: WallEndDrag) {
      setDraggedEnd(drag);
      selectOnly(drag.index);
    },
    dragEndTo(point: Point) {
      setDraggedEnd((drag) => drag && { ...drag, point });
    },
    /** Drops the dragged wall end, which catches on the other walls. Says whether one was dragged. */
    releaseEnd(): boolean {
      const drag = draggedEnd;
      setDraggedEnd(undefined);
      if (!drag || !plan || readOnly) return false;
      const point = snapWallStart(
        drag.point,
        walls.filter((_, index) => index !== drag.index),
        pixelsPerMeter,
      );
      updatePlan(plan.id, (current) => moveWallEnd(current, drag.index, drag.endpoint, point));
      return true;
    },
  };
}
