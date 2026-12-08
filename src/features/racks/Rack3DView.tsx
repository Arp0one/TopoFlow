import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import type { Device, Project } from "../../domain/model";
import { deviceTypeLabel } from "../../domain/catalog";
import { rackCategory } from "../../domain/racks";
import { portKinds, type PortKind } from "../../domain/ports";
import {
  CABINET_FRAME_MM,
  EAR_MM,
  faceplatePorts,
  PANEL_WIDTH_MM,
  RACK_UNIT_MM,
  clampPitch,
  rack3dLayout,
  rackViews,
  type RackView,
} from "../../domain/rack3d";
import { NetworkSymbol } from "../../shared/ui/NetworkSymbol";
import { RackCableCanvas } from "./RackCableCanvas";
import { resolveIcon } from "../../shared/logos/defaultLogos";
import { t } from "../../i18n";

/** Width of the equipment bodies between the rails (the 19" panel includes the mounting ears). */
const BODY_WIDTH_MM = 440;
/** Gap between the front of the cabinet and the front rails, where the device faces are screwed. */
const FRONT_RECESS_MM = 40;
const POST_MM = 20;
/** Thickness of the 19" faceplate (with its mounting ears) in front of the body. */
const FACEPLATE_MM = 4;

/**
 * Rear of a device, by family: fans and redundant power supplies for servers and storage, a power
 * inlet and a console port for network gear, sockets for a UPS, the punch-down side of a patch panel.
 */
function DeviceBack({ device, faceHeight }: { device: Device; faceHeight: number }) {
  const category = rackCategory(device.type);
  const tall = faceHeight >= 70;
  if (device.type === "patch") return <span className="rack3d-back is-patch" />;
  if (device.type === "ups")
    return (
      <span className="rack3d-back">
        <span className="rack3d-sockets">
          {Array.from({ length: 8 }, (_, index) => (
            <i key={index} />
          ))}
        </span>
        <span className="rack3d-fan" />
        <span className="rack3d-inlet" />
      </span>
    );
  if (category === "server")
    return (
      <span className="rack3d-back">
        <span className="rack3d-fans">
          {Array.from({ length: tall ? 3 : 2 }, (_, index) => (
            <span key={index} className="rack3d-fan" />
          ))}
        </span>
        <span className="rack3d-rear-ports">
          {Array.from({ length: 4 }, (_, index) => (
            <i key={index} />
          ))}
        </span>
        <span className="rack3d-psus">
          <span className="rack3d-psu" />
          <span className="rack3d-psu" />
        </span>
      </span>
    );
  return (
    <span className="rack3d-back">
      <span className="rack3d-console" />
      <span className="rack3d-fan" />
      <span className="rack3d-inlet" />
    </span>
  );
}

type Face = "front" | "back" | "left" | "right" | "top" | "bottom";

/**
 * A CSS box of `w × h × d` px centred on (x, y, z), y pointing down and z towards the viewer.
 * Faces without content are still drawn (plain), unless listed in `skip`.
 */
function Box({
  w,
  h,
  d,
  x = 0,
  y = 0,
  z = 0,
  className = "",
  faces = {},
  skip = [],
  style,
}: {
  w: number;
  h: number;
  d: number;
  x?: number;
  y?: number;
  z?: number;
  className?: string;
  faces?: Partial<Record<Face, ReactNode>>;
  skip?: Face[];
  style?: CSSProperties;
}) {
  const face = (name: Face, width: number, height: number, transform: string) =>
    skip.includes(name) ? null : (
      <div
        key={name}
        className={`rack3d-face rack3d-face-${name}`}
        style={{ width, height, marginLeft: -width / 2, marginTop: -height / 2, transform }}
      >
        {faces[name]}
      </div>
    );
  return (
    <div className={`rack3d-box ${className}`} style={{ ...style, transform: `translate3d(${x}px, ${y}px, ${z}px)` }}>
      {face("front", w, h, `translateZ(${d / 2}px)`)}
      {face("back", w, h, `rotateY(180deg) translateZ(${d / 2}px)`)}
      {face("right", d, h, `rotateY(90deg) translateZ(${w / 2}px)`)}
      {face("left", d, h, `rotateY(-90deg) translateZ(${w / 2}px)`)}
      {face("top", w, d, `rotateX(90deg) translateZ(${h / 2}px)`)}
      {face("bottom", w, d, `rotateX(-90deg) translateZ(${h / 2}px)`)}
    </div>
  );
}

/** Front panel of a mounted device: category band, pictogram, name, logo and port lights. */
/** Families whose front carries drive bays, and the room kept for the name block (mm). */
const WITH_DRIVE_BAYS = new Set(["server", "hypervisor", "nas", "san"]);
const IDENTITY_MAX_MM = 175;

/**
 * Front panel of a mounted device, laid out like real equipment, left to right: the category
 * band, the brand logo (or the type pictogram) with the name and model, then the device's own
 * features (drive bays for servers and storage, the display of a UPS), and the ports at the
 * right. Every part has its own zone in millimetres, so nothing ever overlaps the ports.
 */
function DeviceFront({ project, device, heightUnits, k }: { project: Project; device: Device; heightUnits: number; k: number }) {
  const linked = new Set<string>();
  for (const link of project.physicalLinks) {
    if (link.sourceDeviceId === device.id && !link.sourceRear) linked.add(link.sourcePortId);
    if (link.targetDeviceId === device.id && !link.targetRear) linked.add(link.targetPortId);
  }
  const { ports, left, labelAbove } = faceplatePorts(device, heightUnits);
  const logo = resolveIcon(project, device.iconId);
  const label = deviceTypeLabel(device, t);
  const faceMm = heightUnits * RACK_UNIT_MM;
  const faceHeight = faceMm * k;
  const portsLeft = ports.length ? left : PANEL_WIDTH_MM - EAR_MM;
  const withBays = WITH_DRIVE_BAYS.has(device.type) && !labelAbove;
  // Name block: all the room left of the ports (8 mm clear), or 175 mm when drive bays follow.
  const identityEnd = labelAbove ? EAR_MM : withBays ? Math.min(EAR_MM + IDENTITY_MAX_MM, portsLeft - 8) : portsLeft - 8;
  // Drive bays between the name and the ports: 3.5" sleds standing up, 17 mm apart.
  const bayStart = identityEnd + 6;
  const bayEnd = portsLeft - 10;
  const bays = withBays ? Math.max(0, Math.floor((bayEnd - bayStart) / 17)) : 0;
  const bayHeight = Math.min(faceMm - 8, 2 * RACK_UNIT_MM - 10);
  return (
    <div className="rack3d-front">
      <span className="rack3d-front-band" aria-hidden="true" />
      <span
        className={`rack3d-front-identity ${labelAbove ? "is-above" : ""}`}
        style={labelAbove ? { right: 6 * k } : { width: Math.max(0, (identityEnd - EAR_MM - 2) * k) }}
      >
        {logo ? (
          <span className="rack3d-front-brand">
            <img src={logo.dataUrl} alt="" />
          </span>
        ) : (
          <NetworkSymbol type={device.type} className="rack3d-front-symbol" />
        )}
        <span>
          <strong>{device.name}</strong>
          {faceHeight >= 40 && <small>{[device.name.startsWith(label) ? "" : label, device.model].filter(Boolean).join(" · ")}</small>}
        </span>
      </span>
      {bays > 0 &&
        Array.from({ length: bays }, (_, index) => (
          <i
            key={index}
            aria-hidden="true"
            className="rack3d-bay"
            style={{
              ...blinkPace(`${device.id}:${index}`, 2.4),
              left: (bayStart + index * 17 - EAR_MM) * k,
              top: ((faceMm - bayHeight) / 2) * k,
              width: 15 * k,
              height: bayHeight * k,
            }}
          />
        ))}
      {device.type === "ups" && (
        <span
          className="rack3d-ups-panel"
          aria-hidden="true"
          style={{ left: (PANEL_WIDTH_MM - EAR_MM - 96 - EAR_MM) * k, top: ((faceMm - 16) / 2) * k, height: 16 * k }}
        >
          <i className="rack3d-ups-lcd" style={{ width: 46 * k }} />
          <i className="rack3d-ups-button" style={{ width: 9 * k, height: 9 * k }} />
          <i className="rack3d-ups-button is-power" style={{ width: 11 * k, height: 11 * k }} />
        </span>
      )}
      {/* Ports at their real size and place, in millimetres from the faceplate corner, each with
          its link light: above the port on a top row, below it on a bottom row. */}
      {ports.map((port) => {
        const lower = port.y + port.height / 2 > faceMm / 2 && faceMm - (port.y + port.height) > 2.4;
        return (
          <Fragment key={port.portId}>
            <i
              aria-hidden="true"
              className={`rack3d-port is-${portFamily(port.type)} ${linked.has(port.portId) ? "is-linked" : ""}`}
              style={{ left: (port.x - EAR_MM) * k, top: port.y * k, width: port.width * k, height: port.height * k }}
            />
            {device.type !== "patch" && portFamily(port.type) !== "virtual" && (
              <i
                aria-hidden="true"
                className={`rack3d-led ${linked.has(port.portId) ? "is-on" : ""}`}
                style={{
                  left: (port.x + port.width * 0.12 - EAR_MM) * k,
                  top: (lower ? port.y + port.height + 0.7 : port.y - 2.3) * k,
                  width: 1.6 * k,
                  height: 1.6 * k,
                  // Each port flickers at its own pace, so the lights never blink in step.
                  ...blinkPace(port.portId),
                }}
              />
            )}
          </Fragment>
        );
      })}
    </div>
  );
}

/** A steady pseudo-random blinking pace for a light (CSS variables), from its id: no storage, no state. */
function blinkPace(id: string, slowness = 1): CSSProperties {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  const unit = (Math.abs(hash) % 1000) / 1000;
  return { "--blink-duration": `${((0.7 + unit * 1.3) * slowness).toFixed(2)}s`, "--blink-delay": `${(-unit * 3).toFixed(2)}s` } as CSSProperties;
}

const portFamily = (type: PortKind) => portKinds[type].family;

/**
 * The cabinet, its devices and cords. Memoized: turning the camera only changes the scene's
 * transform, so this (thousands of 3D elements with many cords) is not rebuilt on every move.
 */
const RackScene = memo(function RackScene({
  project,
  rack,
  k,
  selectedDeviceId,
  onDeviceClick,
}: {
  project: Project;
  rack: Device;
  k: number;
  selectedDeviceId: string;
  onDeviceClick: (deviceId: string) => void;
}) {
  const layout = rack3dLayout(project, rack);
  const W = layout.width * k;
  const H = layout.height * k;
  const D = layout.depth * k;
  const U = RACK_UNIT_MM * k;
  const frame = CABINET_FRAME_MM * k;
  const body = BODY_WIDTH_MM * k;
  const post = POST_MM * k;
  const postX = (PANEL_WIDTH_MM / 2) * k - post / 2;
  return (
    <>
      {/* Soft shadow on the floor. */}
      <div
        className="rack3d-shadow"
        style={{ width: W * 1.8, height: D * 1.8, marginLeft: -W * 0.9, marginTop: -D * 0.9, transform: `translateY(${H / 2 + 1}px) rotateX(90deg)` }}
      />
      {/* Cabinet: roof, plinth, translucent perforated side and rear panels, open front. */}
      <Box
        className="rack3d-frame"
        w={W}
        h={frame}
        d={D}
        y={-H / 2 + frame / 2}
        faces={{ front: <span className="rack3d-frame-name">{rack.name}</span> }}
      />
      <Box className="rack3d-frame" w={W} h={frame} d={D} y={H / 2 - frame / 2} />
      <Box className="rack3d-panel" w={W} h={H - frame * 2} d={D} skip={["front", "top", "bottom"]} />
      {/* Vertical cable managers beside the front rails, where long cords run. */}
      {[-1, 1].map((side) => (
        <Box
          key={`manager${side}`}
          className="rack3d-manager"
          w={32 * k}
          h={H - frame * 2}
          d={34 * k}
          x={side * (PANEL_WIDTH_MM / 2 + 26) * k}
          z={D / 2 - FRONT_RECESS_MM * k + post + 8 * k}
          skip={["front"]}
        />
      ))}
      {/* Four vertical rails; the front ones carry the unit numbers. */}
      {[-1, 1].flatMap((side) =>
        [1, -1].map((front) => (
          <Box
            key={`${side}${front}`}
            className="rack3d-post"
            w={post}
            h={H - frame * 2}
            d={post}
            x={side * postX}
            z={front * (D / 2 - FRONT_RECESS_MM * k + post / 2)}
            faces={
              front === 1 && side === -1 && U >= 12
                ? {
                    front: (
                      <span className="rack3d-units" style={{ gridTemplateRows: `repeat(${layout.capacity}, 1fr)` }}>
                        {Array.from({ length: layout.capacity }, (_, unit) => (
                          <span key={unit}>{layout.capacity - unit}</span>
                        ))}
                      </span>
                    ),
                  }
                : {}
            }
          />
        )),
      )}
      {layout.items.map(({ device, start, height, depth }) => {
        const h = height * U - Math.max(1, k * 1.5);
        const d = depth * k;
        const y = H / 2 - frame - (start - 1 + height / 2) * U;
        const selected = device.id === selectedDeviceId;
        const category = rackCategory(device.type);
        // The faceplate is screwed on the front of the rails; the body goes back by its depth.
        const front = D / 2 - FRONT_RECESS_MM * k + post;
        const plate = FACEPLATE_MM * k;
        const label = `${device.name} · U${start} · ${height}U · ${depth} mm`;
        return (
          <div
            key={device.id}
            className={`rack3d-device category-${category} ${selected ? "is-selected" : ""} ${device.type === "patch" ? "is-patch" : ""}`}
            style={{ transform: `translate3d(0, ${y}px, ${front}px)` }}
          >
            <Box
              className="rack3d-body"
              w={body}
              h={h - 2 * k}
              d={d}
              z={-d / 2 - plate}
              skip={["front"]}
              faces={{ back: <DeviceBack device={device} faceHeight={U * height} /> }}
            />
            <Box
              className="rack3d-faceplate"
              w={PANEL_WIDTH_MM * k}
              h={h}
              d={plate}
              z={-plate / 2}
              faces={{
                front: (
                  <button
                    type="button"
                    className="rack3d-device-button"
                    aria-label={label}
                    aria-pressed={selected}
                    title={label}
                    onClick={() => onDeviceClick(device.id)}
                  >
                    <span className="rack3d-ear" aria-hidden="true">
                      <i />
                      <i />
                    </span>
                    <DeviceFront project={project} device={device} heightUnits={height} k={k} />
                    <span className="rack3d-ear" aria-hidden="true">
                      <i />
                      <i />
                    </span>
                  </button>
                ),
              }}
            />
          </div>
        );
      })}
    </>
  );
});

/**
 * Presentation mode, Baies: the rack drawn in 3D with CSS transforms (no WebGL, no extra
 * library). Drag to turn it, wheel or buttons to zoom; a click on a device slides it out and
 * opens its card.
 */
export function Rack3DView({
  project,
  racks,
  initialRackId,
  selectedDeviceId,
  onSelectDevice,
}: {
  project: Project;
  racks: Device[];
  initialRackId: string;
  selectedDeviceId: string;
  onSelectDevice: (deviceId: string) => void;
}) {
  const [rackId, setRackId] = useState(initialRackId);
  const rack = racks.find((item) => item.id === rackId) ?? racks[0];
  const [angle, setAngle] = useState<{ yaw: number; pitch: number }>(rackViews.angle);
  const [zoom, setZoom] = useState(1);
  const [showCables, setShowCables] = useState(true);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number; moved: boolean; id: number } | null>(null);
  const moved = useRef(false);
  // Read through a ref so the memoized scene keeps the same handler while the camera turns.
  const selection = useRef({ selectedDeviceId, onSelectDevice });
  selection.current = { selectedDeviceId, onSelectDevice };
  const deviceClick = useCallback((deviceId: string) => {
    if (moved.current) return;
    const { selectedDeviceId: current, onSelectDevice: select } = selection.current;
    select(current === deviceId ? "" : deviceId);
  }, []);
  // The stage's own size (not the window's: a scrollbar or the switch to full screen would shift
  // the cords drawn over the scene).
  const stageRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: window.innerWidth, height: window.innerHeight });
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () =>
      setViewport((current) =>
        current.width === stage.clientWidth && current.height === stage.clientHeight
          ? current
          : { width: stage.clientWidth, height: stage.clientHeight },
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [rack]);
  const rackLayout = useMemo(() => rack && rack3dLayout(project, rack), [project, rack]);
  const tween = useRef(0);
  useEffect(() => () => cancelAnimationFrame(tween.current), []);
  /** Moves the camera over 600 ms in JS (not a CSS transition), so the cords drawn on the canvas follow it. */
  const animateTo = (target: { yaw: number; pitch: number }) => {
    cancelAnimationFrame(tween.current);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setAngle(target);
    const from = angle;
    const started = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - started) / 600);
      const eased = 1 - (1 - progress) ** 3;
      setAngle({ yaw: from.yaw + (target.yaw - from.yaw) * eased, pitch: from.pitch + (target.pitch - from.pitch) * eased });
      if (progress < 1) tween.current = requestAnimationFrame(step);
    };
    tween.current = requestAnimationFrame(step);
  };
  if (!rack || !rackLayout) return null;
  const index = racks.indexOf(rack);
  const layout = rackLayout;
  // Millimetres to pixels: the cabinet fills about three quarters of the screen height.
  const k = Math.min((viewport.height * 0.66) / layout.height, (viewport.width * 0.4) / Math.max(layout.width, layout.depth)) * zoom;
  const W = layout.width * k;
  const H = layout.height * k;
  const D = layout.depth * k;
  const U = RACK_UNIT_MM * k;
  const occupied = layout.items.reduce((sum, item) => sum + item.height, 0);
  const mounted = new Set(layout.items.map((item) => item.device.id));
  const hasCables = project.physicalLinks.some((link) => mounted.has(link.sourceDeviceId) || mounted.has(link.targetDeviceId));
  const go = (view: RackView) => animateTo(rackViews[view]);
  const switchRack = (step: number) => {
    setRackId(racks[(index + step + racks.length) % racks.length].id);
    setAngle(rackViews.angle);
    onSelectDevice("");
  };
  return (
    // A 3D view operated with the mouse and the keyboard (role="application", keys handled below).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={stageRef}
      className={`rack3d-stage ${dragging ? "is-dragging" : ""}`}
      role="application"
      aria-roledescription={t("Vue de la baie en 3D")}
      aria-label={`${rack.name} · ${t("Faites glisser pour tourner la baie, molette pour zoomer")}`}
      tabIndex={0}
      // The camera stays a few cabinet sizes away, so small and tall racks look alike.
      style={{ "--u": `${U}px`, perspective: `${Math.max(H, W, D) * 3.4}px` } as CSSProperties}
      onPointerDown={(event) => {
        if (event.button !== 0 || (event.target as HTMLElement).closest(".rack3d-toolbar")) return;
        cancelAnimationFrame(tween.current);
        drag.current = { x: event.clientX, y: event.clientY, ...angle, moved: false, id: event.pointerId };
        moved.current = false;
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (!start || start.id !== event.pointerId) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (!start.moved && Math.hypot(dx, dy) < 5) return;
        if (!start.moved) {
          // Captured only once it is a real drag, so a plain click still reaches the device.
          start.moved = moved.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }
        setAngle({ yaw: start.yaw + dx * 0.4, pitch: clampPitch(start.pitch - dy * 0.3) });
      }}
      onPointerUp={() => {
        drag.current = null;
        setDragging(false);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
      }}
      onWheel={(event) => setZoom((value) => Math.max(0.5, Math.min(3, value * (event.deltaY < 0 ? 1.1 : 1 / 1.1))))}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        const turns: Record<string, [number, number]> = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] };
        const turn = turns[event.key];
        if (turn) {
          event.preventDefault();
          setAngle((value) => ({ yaw: value.yaw + turn[0], pitch: clampPitch(value.pitch + turn[1]) }));
        }
        if (event.key === "+" || event.key === "=") setZoom((value) => Math.min(3, value * 1.15));
        if (event.key === "-") setZoom((value) => Math.max(0.5, value / 1.15));
      }}
    >
      <div className="rack3d-title">
        <strong>{rack.name}</strong>
        <span>
          {occupied} / {layout.capacity} U · {layout.items.length} {t("équipement(s)")}
        </span>
      </div>
      <div className="rack3d-scene" style={{ transform: `translateY(${-H * 0.02}px) rotateX(${angle.pitch}deg) rotateY(${angle.yaw}deg)` }}>
        <RackScene project={project} rack={rack} k={k} selectedDeviceId={selectedDeviceId} onDeviceClick={deviceClick} />
      </div>
      {showCables && hasCables && (
        <RackCableCanvas
          project={project}
          items={layout.items}
          capacity={layout.capacity}
          k={k}
          top={-H / 2 + CABINET_FRAME_MM * k}
          inset={Math.max(1, k * 1.5) / 2}
          faceFront={D / 2 - FRONT_RECESS_MM * k + POST_MM * k}
          view={{
            ...angle,
            lift: -H * 0.02,
            perspective: Math.max(H, W, D) * 3.4,
            centre: { x: viewport.width / 2, y: viewport.height / 2 },
            origin: { x: viewport.width * 0.5, y: viewport.height * 0.38 },
          }}
          viewport={viewport}
          selectedDeviceId={selectedDeviceId}
          moving={dragging}
        />
      )}
      {layout.items.length === 0 && <p className="rack3d-empty">{t("Baie vide")}</p>}
      <div className="rack3d-toolbar" role="toolbar" aria-label={t("Vue de la baie en 3D")}>
        {racks.length > 1 && (
          <span className="rack3d-racks">
            <button
              type="button"
              className="icon-button"
              aria-label={t("Baie précédente")}
              title={t("Baie précédente")}
              onClick={() => switchRack(-1)}
            >
              <ChevronLeft size={16} />
            </button>
            <span>
              {index + 1} / {racks.length}
            </span>
            <button type="button" className="icon-button" aria-label={t("Baie suivante")} title={t("Baie suivante")} onClick={() => switchRack(1)}>
              <ChevronRight size={16} />
            </button>
          </span>
        )}
        {(
          [
            ["front", t("Face")],
            ["angle", t("3/4")],
            ["side", t("Profil")],
            ["back", t("Arrière")],
          ] as const
        ).map(([view, label]) => (
          <button
            key={view}
            type="button"
            aria-pressed={angle.yaw === rackViews[view].yaw && angle.pitch === rackViews[view].pitch}
            onClick={() => go(view)}
          >
            {label}
          </button>
        ))}
        {hasCables && (
          <button
            type="button"
            aria-pressed={showCables}
            title={t("Afficher les câbles de brassage")}
            onClick={() => setShowCables((value) => !value)}
          >
            {t("Câbles")}
          </button>
        )}
        <span className="rack3d-zoom">
          <button
            type="button"
            className="icon-button"
            aria-label={t("Dézoomer")}
            title={t("Dézoomer")}
            onClick={() => setZoom((value) => Math.max(0.5, value / 1.2))}
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={t("Zoomer")}
            title={t("Zoomer")}
            onClick={() => setZoom((value) => Math.min(3, value * 1.2))}
          >
            <Plus size={15} />
          </button>
        </span>
      </div>
    </div>
  );
}
