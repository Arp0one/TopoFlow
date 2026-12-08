import { useRef, useState, type PointerEvent, type RefObject } from "react";
import { segmentIntersectsRect, type PlanWall } from "../../domain/floorPlanGeometry";
import type { Point } from "../../domain/model";

type Gesture =
  | { type: "pan"; x: number; y: number; scrollLeft: number; scrollTop: number }
  | { type: "select"; x: number; y: number; clientX: number; clientY: number; additive: boolean; base: Set<number>; moved: boolean };

/** Pointer gestures on the plan surface: moving it with the hand, and framing walls with a rectangle. */
export function usePlanStageGestures({
  walls,
  selectedWalls,
  scrollRef,
  stagePoint,
  onSelectWalls,
}: {
  walls: PlanWall[];
  selectedWalls: Set<number>;
  scrollRef: RefObject<HTMLDivElement | null>;
  stagePoint: (clientX: number, clientY: number) => Point | undefined;
  onSelectWalls: (indices: Set<number>) => void;
}) {
  const gesture = useRef<Gesture | undefined>(undefined);
  const skipNextClick = useRef(false);
  const [selectionRect, setSelectionRect] = useState<{ x: number; y: number; width: number; height: number }>();
  return {
    selectionRect,
    startPan(event: PointerEvent<HTMLDivElement>) {
      const scroll = scrollRef.current;
      if (!scroll) return;
      gesture.current = { type: "pan", x: event.clientX, y: event.clientY, scrollLeft: scroll.scrollLeft, scrollTop: scroll.scrollTop };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.preventDefault();
    },
    startFrame(event: PointerEvent<HTMLDivElement>) {
      const point = stagePoint(event.clientX, event.clientY);
      if (!point) return;
      const additive = event.ctrlKey || event.metaKey;
      gesture.current = {
        type: "select",
        x: point.x,
        y: point.y,
        clientX: event.clientX,
        clientY: event.clientY,
        additive,
        base: additive ? new Set(selectedWalls) : new Set(),
        moved: false,
      };
      setSelectionRect({ x: point.x, y: point.y, width: 0, height: 0 });
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    /** Follows the pointer; says whether a gesture was under way. */
    move(event: PointerEvent<HTMLDivElement>): boolean {
      const current = gesture.current;
      if (current?.type === "pan") {
        const scroll = scrollRef.current;
        if (scroll) {
          scroll.scrollLeft = current.scrollLeft - (event.clientX - current.x);
          scroll.scrollTop = current.scrollTop - (event.clientY - current.y);
        }
        return true;
      }
      if (current?.type === "select") {
        const point = stagePoint(event.clientX, event.clientY);
        if (!point) return true;
        current.moved ||= Math.hypot(event.clientX - current.clientX, event.clientY - current.clientY) > 3;
        setSelectionRect({
          x: Math.min(current.x, point.x),
          y: Math.min(current.y, point.y),
          width: Math.abs(point.x - current.x),
          height: Math.abs(point.y - current.y),
        });
        return true;
      }
      return false;
    },
    finish(event: PointerEvent<HTMLDivElement>) {
      const current = gesture.current;
      gesture.current = undefined;
      setSelectionRect(undefined);
      if (current?.type !== "select") return;
      const end = stagePoint(event.clientX, event.clientY) ?? { x: current.x, y: current.y };
      const left = Math.min(current.x, end.x),
        right = Math.max(current.x, end.x);
      const top = Math.min(current.y, end.y),
        bottom = Math.max(current.y, end.y);
      if (!current.moved || (right - left <= 3 && bottom - top <= 3)) return;
      const selected = current.additive ? new Set(current.base) : new Set<number>();
      walls.forEach((wall, index) => {
        if (segmentIntersectsRect(wall.x1, wall.y1, wall.x2, wall.y2, left, top, right, bottom)) selected.add(index);
      });
      onSelectWalls(selected);
      skipNextClick.current = true;
    },
    /** The click ending a framing is not a click on the plan: says so once. */
    consumeClick() {
      const skip = skipNextClick.current;
      skipNextClick.current = false;
      return skip;
    },
  };
}
