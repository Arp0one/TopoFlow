import { useRef } from "react";
import type { EnclosedArea, PlanWall } from "../../domain/floorPlanGeometry";
import type { Device, FloorPlan, Point, Project } from "../../domain/model";
import { planMarkerSize } from "../../domain/plan3d";
import { scaleBarLength } from "../../domain/planEditing";
import { addOutlet, moveOutlet } from "../../domain/planOutlets";
import { placeOnPlan, turnCamera } from "../../domain/planPlacement";
import type { WifiBand } from "../../domain/wifiCoverage";
import { t } from "../../i18n";
import { CameraViewLayer } from "./CameraViewLayer";
import { PlanBackground } from "./PlanBackground";
import { PlanDeviceMarker } from "./PlanDeviceMarker";
import { PlanOutletMark } from "./PlanOutletMark";
import { PlanWallsLayer } from "./PlanWallsLayer";
import type { usePlanDrawing } from "./usePlanDrawing";
import { usePlanStageGestures } from "./usePlanStageGestures";
import { WifiCoverageLayer } from "./WifiCoverageLayer";

/** The drawn plan: background, coverage, walls, placed devices, and everything done on them with the pointer. */
export function PlanStage({
  project,
  plan: active,
  walls,
  placements,
  pixelsPerMeter,
  enclosedAreas,
  devices: projectDevices,
  placeable,
  drawing,
  coverageBand,
  cameraFields,
  settingsId,
  setSettingsId,
  outletId,
  setOutletId,
  removeFromPlan,
  leaveTool,
  commit,
  say,
  readOnly,
}: {
  project: Project;
  plan: FloorPlan;
  walls: PlanWall[];
  placements: Record<string, Point>;
  pixelsPerMeter: number;
  enclosedAreas: EnclosedArea[];
  /** Devices that can appear on the plan. */
  devices: Device[];
  /** Devices that can be dropped on the plan. */
  placeable: Device[];
  drawing: ReturnType<typeof usePlanDrawing>;
  coverageBand: WifiBand | "";
  cameraFields: boolean;
  settingsId: string;
  setSettingsId: (id: string) => void;
  /** The outlet whose settings are open. */
  outletId: string;
  setOutletId: (id: string) => void;
  removeFromPlan: (id: string) => void;
  leaveTool: () => void;
  commit: (fn: (p: Project) => Project) => void;
  /** Shows a message above the plan. */
  say: (message: string) => void;
  readOnly: boolean;
}) {
  const { tool } = drawing;
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scaleBarMeters = scaleBarLength(pixelsPerMeter);

  const stagePoint = (clientX: number, clientY: number): Point | undefined => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!active || !rect) return;
    return {
      x: Math.max(0, Math.min(active.width - 1, ((clientX - rect.left) * active.width) / rect.width)),
      y: Math.max(0, Math.min(active.height - 1, ((clientY - rect.top) * active.height) / rect.height)),
    };
  };

  const gestures = usePlanStageGestures({
    walls,
    selectedWalls: drawing.selectedWalls,
    scrollRef,
    stagePoint,
    onSelectWalls: drawing.selectMany,
  });

  /** Where the pointer grabbed the dragged item, in plan units (from its top-left corner). */
  const grabOffsetRef = useRef<Point | undefined>(undefined);

  /** Places a device freely where it is dropped: no grid, the grabbed point stays under the pointer. */
  const placeDevice = (id: string, point: Point) => {
    if (readOnly || !active) return;
    const device = placeable.find((item) => item.id === id);
    if (!device) return;
    const size = planMarkerSize(device, pixelsPerMeter);
    // Items dragged from the inventory have no grab point yet: centre them on the pointer.
    const offset = grabOffsetRef.current ?? { x: size.width / 2, y: size.height / 2 };
    grabOffsetRef.current = undefined;
    const planId = active.id;
    commit((p) => placeOnPlan(p, planId, device, { x: point.x - offset.x, y: point.y - offset.y }));
  };

  const onStageClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (gestures.consumeClick()) return;
    if (readOnly || !active || (event.target as HTMLElement).closest(".plan-device")) return;
    if (tool === "pan") return;
    if (tool === "select") {
      drawing.selectOnly(undefined);
      setSettingsId("");
      setOutletId("");
      return;
    }
    const point = stagePoint(event.clientX, event.clientY);
    if (!point) return;
    if (tool === "outlet-power" || tool === "outlet-network") {
      // Put against the nearest wall and numbered; its settings open for its label and sockets.
      const kind = tool === "outlet-power" ? "power" : "network";
      const added = addOutlet(project, active.id, kind, point);
      if (!added) {
        say(t("Tracez d’abord les murs : une prise se pose sur un mur."));
        return;
      }
      commit(() => added.project);
      setSettingsId("");
      setOutletId(added.id);
      return;
    }
    if (tool === "calibrate") drawing.calibrateAt(point);
    else drawing.drawWallAt(point);
  };

  return (
    <div className="plan-scroll" ref={scrollRef}>
      {/* The drawing surface: walls and scale are drawn with the pointer; the toolbar
                  fields (angle, length) and the side list offer the keyboard alternative. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div
        ref={stageRef}
        data-export-id={`plan:${active.id}`}
        className={`plan-stage ${tool === "wall" || tool === "calibrate" || tool.startsWith("outlet") ? "drawing-wall" : ""} ${tool === "pan" ? "pan-tool" : ""} ${gestures.selectionRect ? "selecting-area" : ""}`}
        style={{
          width: active.width,
          height: active.height,
          ...(active.backgroundType === "none"
            ? { backgroundSize: `${Math.max(8, pixelsPerMeter / 2)}px ${Math.max(8, pixelsPerMeter / 2)}px` }
            : {}),
        }}
        onPointerDown={(event) => {
          if (tool === "pan") gestures.startPan(event);
          else if (
            tool === "select" &&
            !readOnly &&
            !(event.target as Element).closest(".plan-device, .plan-outlet, .plan-wall-hit-area, .plan-wall-grip-hit, .plan-wall-endpoint-target")
          )
            gestures.startFrame(event);
        }}
        onClick={onStageClick}
        onContextMenu={(event) => {
          if (tool !== "wall" && tool !== "calibrate") return;
          event.preventDefault();
          leaveTool();
        }}
        onDoubleClick={() => {
          if (tool !== "wall") return;
          drawing.setTool("select");
          drawing.dropDrawing();
        }}
        onPointerMove={(event) => {
          if (gestures.move(event)) return;
          const point = stagePoint(event.clientX, event.clientY);
          if (point) drawing.follow(point);
        }}
        onPointerUp={gestures.finish}
        onPointerCancel={gestures.finish}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          if (readOnly) return;
          event.preventDefault();
          const id = event.dataTransfer.getData("application/topoflow-device");
          const outlet = event.dataTransfer.getData("application/topoflow-outlet");
          const point = stagePoint(event.clientX, event.clientY);
          if (outlet && point) commit((p) => moveOutlet(p, active.id, outlet, point));
          else if (id && point) placeDevice(id, point);
        }}
      >
        {gestures.selectionRect && tool === "select" && (
          <div
            className="plan-selection-rectangle"
            style={{
              left: gestures.selectionRect.x,
              top: gestures.selectionRect.y,
              width: gestures.selectionRect.width,
              height: gestures.selectionRect.height,
            }}
            aria-hidden="true"
          />
        )}
        <PlanBackground plan={active} />
        {coverageBand && <WifiCoverageLayer project={project} plan={active} band={coverageBand} />}
        {cameraFields && <CameraViewLayer project={project} plan={active} />}
        <PlanWallsLayer
          width={active.width}
          height={active.height}
          walls={walls}
          pixelsPerMeter={pixelsPerMeter}
          showDimensions={active.showDimensions}
          rooms={enclosedAreas}
          tool={tool}
          readOnly={readOnly}
          selectedWall={drawing.selectedWall}
          selectedWalls={drawing.selectedWalls}
          draggedEnd={drawing.draggedEnd}
          wallEnds={drawing.shownEnds}
          drawing={{
            start: drawing.wallStart,
            cursor: drawing.cursor,
            preview: drawing.preview,
            angleArc: drawing.angleArc,
            approachingEnd: drawing.approachingEnd,
            snappedEnd: drawing.snappedEnd,
            calibrationStart: drawing.calibrationStart,
          }}
          onWallClick={drawing.clickWall}
          onWallHover={drawing.hoverWall}
          onGrabEnd={(drag, event) => {
            drawing.grabEnd(drag);
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onMoveEnd={(index, endpoint, event) => {
            const dragged = drawing.draggedEnd;
            if (!dragged || dragged.index !== index || dragged.endpoint !== endpoint) return;
            const point = stagePoint(event.clientX, event.clientY);
            if (point) drawing.dragEndTo(point);
          }}
          onReleaseEnd={(event) => {
            if (drawing.releaseEnd()) event.stopPropagation();
          }}
          onWallEnd={drawing.startOrEndWallAt}
        />
        {Object.entries(placements).map(([id, point]) => {
          const device = projectDevices.find((item) => item.id === id);
          if (!device) return null;
          return (
            <PlanDeviceMarker
              key={id}
              project={project}
              device={device}
              point={point}
              pixelsPerMeter={pixelsPerMeter}
              readOnly={readOnly}
              onGrab={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                const stage = stageRef.current?.getBoundingClientRect();
                const scale = stage ? active.width / stage.width : 1;
                grabOffsetRef.current = { x: (event.clientX - box.left) * scale, y: (event.clientY - box.top) * scale };
              }}
              onRelease={() => {
                grabOffsetRef.current = undefined;
              }}
              onDropOn={(event) => {
                const draggedId = event.dataTransfer.getData("application/topoflow-device");
                const target = stagePoint(event.clientX, event.clientY);
                if (draggedId && target) placeDevice(draggedId, target);
              }}
              onTurnCamera={(step) => {
                if (!readOnly) commit((p) => turnCamera(p, id, step));
              }}
              onRemove={() => removeFromPlan(id)}
              selected={settingsId === id}
              onSelect={device.type === "wifi" || device.type === "camera" ? () => setSettingsId(id) : undefined}
            />
          );
        })}
        {(active.outlets ?? []).map((outlet) => (
          <PlanOutletMark
            key={outlet.id}
            outlet={outlet}
            selected={outletId === outlet.id}
            readOnly={readOnly}
            onSelect={() => {
              setSettingsId("");
              setOutletId(outlet.id);
            }}
          />
        ))}
        <div className="plan-scale-bar" aria-label={t("Échelle graphique")}>
          <i style={{ width: scaleBarMeters * pixelsPerMeter }} />
          <span>{scaleBarMeters < 1 ? `${(scaleBarMeters * 100).toFixed(0)} cm` : `${scaleBarMeters} m`}</span>
        </div>
      </div>
    </div>
  );
}
