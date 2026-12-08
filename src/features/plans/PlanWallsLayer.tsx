import type { Point } from "../../domain/model";
import type { EnclosedArea, PlanWall, WallEnd, wallAngleArc } from "../../domain/floorPlanGeometry";
import { t } from "../../i18n";
import type { PlanTool } from "./PlanToolbar";

/** One end of a wall being dragged with its grip, before it is stored. */
export type WallEndDrag = { index: number; endpoint: "start" | "end"; point: Point };

/** What is being drawn: the wall or the calibration line that follows the pointer. */
type WallDrawing = {
  /** First point of the wall being drawn. */
  start?: Point;
  /** Where the pointer is. */
  cursor?: Point;
  /** End of the wall being drawn once snapping and the typed length / angle are applied. */
  preview?: WallEnd;
  /** The angle shown at the start of the wall being drawn. */
  angleArc?: ReturnType<typeof wallAngleArc>;
  /** The existing wall end the pointer is approaching, and the one it snaps to. */
  approachingEnd?: Point;
  snappedEnd?: Point;
  /** First point of the calibration line. */
  calibrationStart?: Point;
};

/**
 * The walls of a floor plan, drawn in SVG over the background: rooms and their areas, walls and
 * their lengths, the grips of the selected wall, the wall ends a new wall can start from, and
 * what is being drawn. It holds no state: PlansWorkspace owns it and receives every action.
 */
export function PlanWallsLayer({
  width,
  height,
  walls,
  pixelsPerMeter,
  showDimensions,
  rooms,
  tool,
  readOnly,
  selectedWall,
  selectedWalls,
  draggedEnd,
  wallEnds,
  drawing,
  onWallClick,
  onWallHover,
  onGrabEnd,
  onMoveEnd,
  onReleaseEnd,
  onWallEnd,
}: {
  width: number;
  height: number;
  walls: PlanWall[];
  pixelsPerMeter: number;
  showDimensions: boolean;
  rooms: EnclosedArea[];
  tool: PlanTool;
  readOnly: boolean;
  /** The wall whose grips are shown (the last one selected). */
  selectedWall?: number;
  selectedWalls: Set<number>;
  draggedEnd?: WallEndDrag;
  /** The wall ends shown as targets (those of the selected or hovered walls, all while drawing). */
  wallEnds: Point[];
  drawing: WallDrawing;
  /** A wall is clicked (or chosen with Entrée); `additive` with Ctrl / ⌘. */
  onWallClick: (index: number, additive: boolean) => void;
  /** The pointer enters (`true`) or leaves a wall. */
  onWallHover: (index: number, hovered: boolean) => void;
  onGrabEnd: (drag: WallEndDrag, event: React.PointerEvent<SVGCircleElement>) => void;
  onMoveEnd: (index: number, endpoint: "start" | "end", event: React.PointerEvent<SVGCircleElement>) => void;
  onReleaseEnd: (event: React.PointerEvent<SVGCircleElement>) => void;
  /** A wall end is clicked while drawing: a new wall starts there, or the current one ends there. */
  onWallEnd: (point: Point) => void;
}) {
  const metres = (wall: PlanWall) => Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) / pixelsPerMeter;
  const samePoint = (a: Point | undefined, b: Point) => a?.x === b.x && a.y === b.y;
  const snapRadius = Math.max(8, pixelsPerMeter * 0.18);

  /** A round grip on one end of the selected wall, dragged to move that end. */
  const grip = (index: number, endpoint: "start" | "end", x: number, y: number) => (
    <g key={`grip-${endpoint}`} className="plan-wall-grip">
      <circle
        className="plan-wall-grip-hit"
        cx={x}
        cy={y}
        r="10"
        onPointerDown={(event) => {
          event.stopPropagation();
          if (!readOnly) onGrabEnd({ index, endpoint, point: { x, y } }, event);
        }}
        onPointerMove={(event) => onMoveEnd(index, endpoint, event)}
        onPointerUp={onReleaseEnd}
        onPointerCancel={onReleaseEnd}
        onClick={(event) => event.stopPropagation()}
      />
      <circle className="plan-wall-grip-center" cx={x} cy={y} r="4" pointerEvents="none" />
    </g>
  );

  /** The length of a wall, written beside its middle. */
  const dimension = (wall: PlanWall) => {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const length = metres(wall);
    const offset = Math.max(10, (wall.thicknessMeters * pixelsPerMeter) / 2 + 9);
    const normal = Math.hypot(dx, dy) || 1;
    return (
      <text
        className="plan-wall-dimension"
        x={(wall.x1 + wall.x2) / 2 - (dy / normal) * offset}
        y={(wall.y1 + wall.y2) / 2 + (dx / normal) * offset}
        textAnchor="middle"
      >
        {length < 10 ? `${length.toFixed(2)} m` : `${length.toFixed(1)} m`}
      </text>
    );
  };

  const { start, cursor, preview, angleArc, calibrationStart } = drawing;
  const drawingWall = tool === "wall" && start && cursor;
  const previewEnd = preview?.point ?? cursor;
  return (
    <svg
      className="plan-walls"
      viewBox={`0 0 ${width} ${height}`}
      aria-label={t("Murs du plan")}
      style={{ pointerEvents: tool === "select" || (tool === "wall" && !readOnly) ? "auto" : "none" }}
    >
      {showDimensions &&
        rooms.map((room, index) => (
          <polygon key={`room-${index}`} className="plan-room-area" points={room.points.map((point) => `${point.x},${point.y}`).join(" ")} />
        ))}

      {walls.map((storedWall, index) => {
        // While one of its ends is dragged, the wall follows the grip.
        const wall =
          draggedEnd?.index === index
            ? draggedEnd.endpoint === "start"
              ? { ...storedWall, x1: draggedEnd.point.x, y1: draggedEnd.point.y }
              : { ...storedWall, x2: draggedEnd.point.x, y2: draggedEnd.point.y }
            : storedWall;
        const selectable = tool === "select";
        return (
          <g key={index}>
            {/* A wide invisible line, easier to click than the wall itself. */}
            <line
              className="plan-wall-hit-area"
              x1={wall.x1}
              y1={wall.y1}
              x2={wall.x2}
              y2={wall.y2}
              pointerEvents={selectable ? "stroke" : "none"}
              role={selectable ? "button" : undefined}
              tabIndex={selectable ? 0 : -1}
              aria-label={selectable ? `${t("Mur")} ${index + 1} · ${metres(wall).toFixed(2)} m` : undefined}
              onKeyDown={(event) => {
                if (!selectable || (event.key !== "Enter" && event.key !== " ")) return;
                event.preventDefault();
                onWallClick(index, event.ctrlKey || event.metaKey);
              }}
              onClick={(event) => {
                // The stylesheet keeps this line clickable in every tool: outside selection, the
                // click goes on to the plan (an outlet put on the wall, a calibration point).
                if (!selectable) return;
                event.stopPropagation();
                onWallClick(index, event.ctrlKey || event.metaKey);
              }}
              onPointerEnter={() => onWallHover(index, true)}
              onPointerLeave={() => onWallHover(index, false)}
            />
            <line
              className={`plan-wall${selectedWalls.has(index) ? " plan-wall-selected" : ""}`}
              x1={wall.x1}
              y1={wall.y1}
              x2={wall.x2}
              y2={wall.y2}
              style={{ strokeWidth: Math.max(2, wall.thicknessMeters * pixelsPerMeter) }}
              pointerEvents="none"
            >
              <title>{`${metres(wall).toFixed(2)} m · ${Math.round(wall.thicknessMeters * 100)} cm`}</title>
            </line>
            {showDimensions && dimension(wall)}
            {selectedWall === index && selectable && !readOnly && (
              <>
                {grip(index, "start", wall.x1, wall.y1)}
                {grip(index, "end", wall.x2, wall.y2)}
              </>
            )}
          </g>
        );
      })}

      {wallEnds.map((point) => {
        const snapped = !!preview && Math.hypot(preview.point.x - point.x, preview.point.y - point.y) <= snapRadius;
        const usable = tool === "wall" && !readOnly;
        return (
          <g
            key={`endpoint-${point.x.toFixed(2)}-${point.y.toFixed(2)}`}
            className={`plan-wall-endpoint-target ${usable ? "interactive" : ""} ${snapped ? "snapped" : ""}`}
            role={tool === "wall" ? "button" : undefined}
            tabIndex={usable ? 0 : -1}
            aria-label={tool === "wall" ? t("Démarrer ou raccorder un mur à cette extrémité") : undefined}
            onClick={(event) => {
              if (!usable) return;
              event.preventDefault();
              event.stopPropagation();
              onWallEnd(point);
            }}
            onKeyDown={(event) => {
              if (!usable || (event.key !== "Enter" && event.key !== " ")) return;
              event.preventDefault();
              onWallEnd(point);
            }}
          >
            {samePoint(drawing.approachingEnd, point) && (
              <circle
                className={`plan-wall-snap-ring ${samePoint(drawing.snappedEnd, point) ? "active" : "approaching"}`}
                cx={point.x}
                cy={point.y}
                r="9"
                pointerEvents="none"
              />
            )}
            <circle className="plan-wall-endpoint-hit" cx={point.x} cy={point.y} r="12" />
            <circle className={`plan-wall-endpoint ${snapped ? "snapped" : ""}`} cx={point.x} cy={point.y} r="3.5" pointerEvents="none" />
          </g>
        );
      })}

      {drawingWall && previewEnd && (
        <>
          <line className="plan-wall-preview" x1={start.x} y1={start.y} x2={Math.min(width, previewEnd.x)} y2={Math.min(height, previewEnd.y)} />
          <g className="plan-angle-indicator" aria-label={`${angleArc?.degrees.toFixed(1) ?? "0.0"}°`}>
            {angleArc && <path d={angleArc.path} />}
            {angleArc && (
              <text x={angleArc.label.x} y={angleArc.label.y} textAnchor="middle" dominantBaseline="central">
                {`${angleArc.degrees.toFixed(0)}°`}
              </text>
            )}
          </g>
          <circle className="plan-active-wall-anchor" cx={start.x} cy={start.y} r="4.5" />
        </>
      )}
      {tool === "calibrate" && calibrationStart && cursor && (
        <line className="plan-wall-preview plan-calibration-preview" x1={calibrationStart.x} y1={calibrationStart.y} x2={cursor.x} y2={cursor.y} />
      )}
      {calibrationStart && <circle className="plan-calibration-point" cx={calibrationStart.x} cy={calibrationStart.y} r="5" />}

      {showDimensions &&
        rooms.map((room, index) => (
          <text key={`area-${index}`} className="plan-area-label" x={room.center.x} y={room.center.y} textAnchor="middle">
            {room.areaSquareMeters.toFixed(2)} m²
          </text>
        ))}
    </svg>
  );
}
