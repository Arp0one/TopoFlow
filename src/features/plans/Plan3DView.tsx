import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { deviceTypeLabel } from "../../domain/catalog";
import { findEnclosedAreas } from "../../domain/floorPlanGeometry";
import type { FloorPlan, Project } from "../../domain/model";
import { LOW_WALL_HEIGHT_M, WALL_HEIGHT_M, planItems3d, projectPlanPoint, walls3d } from "../../domain/plan3d";
import type { WifiBand } from "../../domain/wifiCoverage";
import { t } from "../../i18n";
import { createImageObjectUrl } from "../../shared/lib/imageObjectUrl";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";
import { resolveIcon } from "../../shared/logos/defaultLogos";
import { CameraViewLayer } from "./CameraViewLayer";
import { FloorBox, Plan3DItem } from "./Plan3DItems";
import { Plan3DToolbar } from "./Plan3DToolbar";
import { OutletSymbol, outletCaption } from "./PlanOutletMark";
import { usePlan3DCamera } from "./usePlan3DCamera";

/** Height of a wall outlet above the floor, in metres. */
const OUTLET_HEIGHT_M = 0.3;
import { WifiCoverageLayer, WifiCoverageLegend } from "./WifiCoverageLayer";

/**
 * Presentation mode, Plans: the floor plan in 3D (CSS transforms, no WebGL). The background lies
 * on the floor, walls are raised to scale from their thickness, racks stand at their real size
 * and the other devices are signs that always face the viewer.
 */
export function Plan3DView({
  project,
  plans,
  initialPlanId,
  selectedDeviceId,
  onSelectDevice,
}: {
  project: Project;
  plans: FloorPlan[];
  initialPlanId: string;
  selectedDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
}) {
  const [planId, setPlanId] = useState(initialPlanId);
  const plan = plans.find((item) => item.id === planId) ?? plans[0];
  const { angle, zoom, pan, dragging, moved, animateTo, reset, zoomIn, zoomOut, stageHandlers, wheel } = usePlan3DCamera();
  const stageRef = useRef<HTMLDivElement>(null);
  // Wheel and trackpad gestures: a listener of our own, not passive, so the page does not move with them.
  const wheelRef = useRef(wheel);
  wheelRef.current = wheel;
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => wheelRef.current(event);
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, []);
  const [lowWalls, setLowWalls] = useState(false);
  const [coverageBand, setCoverageBand] = useState<WifiBand | "">("");
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [background, setBackground] = useState<string>();
  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  const source = plan?.backgroundType === "pdf" ? plan.backgroundPreviewDataUrl : plan?.backgroundDataUrl;
  useEffect(() => {
    const url = createImageObjectUrl(source);
    setBackground(url);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [source]);
  const areas = useMemo(() => (plan?.showDimensions ? findEnclosedAreas(plan.walls ?? [], plan.pixelsPerMeter ?? 50) : []), [plan]);
  if (!plan) return null;
  const index = plans.indexOf(plan);
  const ppm = plan.pixelsPerMeter ?? 50;
  const walls = walls3d(plan);
  const items = planItems3d(project, plan);
  const wallHeight = (lowWalls ? LOW_WALL_HEIGHT_M : WALL_HEIGHT_M) * ppm;
  // Plan pixels to screen pixels: the floor fills most of the screen.
  const k = Math.min((viewport.width * 0.82) / plan.width, (viewport.height * 0.72) / plan.height) * zoom;
  const switchPlan = (step: number) => {
    setPlanId(plans[(index + step + plans.length) % plans.length].id);
    reset();
    onSelectDevice("");
  };
  // Signs are drawn flat over the scene at the projected device positions, always readable.
  const perspective = Math.max(plan.width, plan.height) * k * 2;
  const project3d = (x: number, y: number, z: number) =>
    projectPlanPoint(
      { x, y, z },
      {
        planWidth: plan.width,
        planHeight: plan.height,
        k,
        ...angle,
        pan,
        perspective,
        center: { x: viewport.width / 2, y: viewport.height / 2 },
      },
    );
  const select = (id: string) => {
    if (!moved.current) onSelectDevice(id === selectedDeviceId ? "" : id);
  };
  return (
    // A 3D view operated with the mouse and the keyboard (role="application", keys handled below).
    <div
      ref={stageRef}
      className={`plan3d-stage ${dragging ? "is-dragging" : ""}`}
      role="application"
      aria-roledescription={t("Vue du plan en 3D")}
      aria-label={`${plan.name} · ${t("Faites glisser pour tourner le plan ; Maj + glisser ou deux doigts pour le déplacer ; molette ou pincement pour zoomer")}`}
      tabIndex={0}
      style={{ perspective: `${perspective}px` }}
      onContextMenu={(event) => event.preventDefault()}
      {...stageHandlers}
    >
      <div className="rack3d-title">
        <strong>{plan.name}</strong>
        <span>
          {[plan.building, `${(plan.width / ppm).toFixed(1)} × ${(plan.height / ppm).toFixed(1)} m`, `${items.length} ${t("équipement(s)")}`]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </div>
      <div className="plan3d-anchor" style={{ transform: `translate(${pan.x}px, ${pan.y}px)` }}>
        <div
          className="plan3d-floor"
          style={
            {
              width: plan.width,
              height: plan.height,
              marginLeft: -plan.width / 2,
              marginTop: -plan.height / 2,
              transform: `rotateX(${angle.tilt}deg) rotateZ(${angle.yaw}deg) scale3d(${k}, ${k}, ${k})`,
              "--plan-k": k,
            } as CSSProperties
          }
        >
          {background && <img className="plan3d-background" src={background} alt="" draggable={false} />}
          {coverageBand && <WifiCoverageLayer project={project} plan={plan} band={coverageBand} />}
          <CameraViewLayer project={project} plan={plan} />
          {areas.length > 0 && (
            <svg className="plan3d-areas" viewBox={`0 0 ${plan.width} ${plan.height}`} aria-hidden="true">
              {areas.map((area, areaIndex) => (
                <g key={areaIndex}>
                  <polygon points={area.points.map((point) => `${point.x},${point.y}`).join(" ")} />
                  <text x={area.center.x} y={area.center.y} style={{ fontSize: 13 / k }}>
                    {area.areaSquareMeters.toFixed(2)} m²
                  </text>
                </g>
              ))}
            </svg>
          )}
          {walls.map((wall, wallIndex) => (
            <FloorBox
              key={wallIndex}
              className="plan3d-wall"
              x={wall.x}
              y={wall.y}
              w={wall.length}
              d={wall.thickness}
              h={wallHeight}
              rotation={wall.angle}
            />
          ))}
          {items.map((item) => (
            <Plan3DItem key={item.device.id} project={project} item={item} selected={item.device.id === selectedDeviceId} pixelsPerMeter={ppm} />
          ))}
        </div>
      </div>
      <div className="plan3d-signs">
        {/* Wall outlets, at the usual height of a socket, with their label. */}
        {(plan.outlets ?? []).map((outlet) => {
          const at = project3d(outlet.x, outlet.y, OUTLET_HEIGHT_M * ppm);
          return (
            <span
              key={outlet.id}
              className={`plan3d-outlet plan-outlet is-${outlet.kind} ${outlet.ups ? "is-ups" : ""}`}
              style={{ left: at.x, top: at.y }}
              aria-label={`${outlet.kind === "power" ? t(outlet.ups ? "Prise électrique ondulée" : "Prise électrique") : t("Prise réseau")} ${outletCaption(outlet)}`}
              role="img"
            >
              <OutletSymbol kind={outlet.kind} />
              {outletCaption(outlet) && <span>{outletCaption(outlet)}</span>}
            </span>
          );
        })}
        {items
          .map((item) => ({ item, at: project3d(item.x, item.y, item.height || item.elevation) }))
          .sort((a, b) => a.at.depth - b.at.depth)
          .map(({ item: { device }, at }) => {
            const selected = device.id === selectedDeviceId;
            const logo = resolveIcon(project, device.iconId);
            const label = deviceTypeLabel(device, t);
            return (
              <button
                key={device.id}
                type="button"
                className={`plan3d-sign ${selected ? "is-selected" : ""}`}
                style={{ left: at.x, top: at.y }}
                aria-label={`${device.name} · ${label}`}
                aria-pressed={selected}
                onClick={() => select(device.id)}
              >
                <NetworkSymbol type={device.type} className="plan3d-sign-symbol" />
                <span>
                  <strong>{device.name}</strong>
                  <small>{label}</small>
                </span>
                {logo && <img src={logo.dataUrl} alt="" />}
              </button>
            );
          })}
      </div>
      {coverageBand && (
        <WifiCoverageLegend band={coverageBand} announced={items.some((item) => item.device.type === "wifi" && !!item.device.wifiCoverageArea)} />
      )}
      {walls.length === 0 && items.length === 0 && !background && <p className="rack3d-empty">{t("Plan vide")}</p>}
      <Plan3DToolbar
        plans={plans}
        index={index}
        onSwitchPlan={switchPlan}
        angle={angle}
        onView={animateTo}
        lowWalls={lowWalls}
        onToggleLowWalls={() => setLowWalls((value) => !value)}
        hasAccessPoints={items.some((item) => item.device.type === "wifi")}
        coverageBand={coverageBand}
        onCoverageBand={setCoverageBand}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
      />
    </div>
  );
}
