import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Device, Project } from "../../domain/model";
import { linkSpeed } from "../../domain/portColors";
import { portDisplayName, portSpeed } from "../../domain/ports";
import { cableTypeLabel } from "../../domain/cables";
import { BOOT_MM, CONNECTOR_MM, PANEL_WIDTH_MM, RACK_UNIT_MM, cableRoutes, patchCord, projectRackPoint, type Point3 } from "../../domain/rack3d";
import { t } from "../../i18n";

type View = { yaw: number; pitch: number; lift: number; perspective: number; centre: { x: number; y: number }; origin: { x: number; y: number } };

/** A #rrggbb colour lifted towards white (amount > 0) or darkened (amount < 0); canvas colours are kept to plain hex. */
function shade(hex: string, amount: number) {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16));
  const target = amount >= 0 ? 255 : 0;
  return `#${channels
    .map((value) =>
      Math.round(value + (target - value) * Math.abs(amount))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

type Block = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

/**
 * A small box in millimetres (plug parts), its visible faces only: each face lists its corners
 * clockwise as seen from outside, so a face turned away projects anticlockwise and is skipped.
 * Faces are shaded by orientation; the nearer ones are painted last.
 */
function drawBlock(
  context: CanvasRenderingContext2D,
  screen: (point: Point3) => { x: number; y: number; depth: number },
  { x0, x1, y0, y1, z0, z1 }: Block,
  fill: string,
  edge: string,
) {
  const faces: [Point3[], number][] = [
    [
      [
        { x: x0, y: y0, z: z1 },
        { x: x1, y: y0, z: z1 },
        { x: x1, y: y1, z: z1 },
        { x: x0, y: y1, z: z1 },
      ],
      0,
    ],
    [
      [
        { x: x0, y: y0, z: z0 },
        { x: x1, y: y0, z: z0 },
        { x: x1, y: y0, z: z1 },
        { x: x0, y: y0, z: z1 },
      ],
      0.25,
    ],
    [
      [
        { x: x0, y: y1, z: z1 },
        { x: x1, y: y1, z: z1 },
        { x: x1, y: y1, z: z0 },
        { x: x0, y: y1, z: z0 },
      ],
      -0.35,
    ],
    [
      [
        { x: x1, y: y0, z: z1 },
        { x: x1, y: y0, z: z0 },
        { x: x1, y: y1, z: z0 },
        { x: x1, y: y1, z: z1 },
      ],
      -0.2,
    ],
    [
      [
        { x: x0, y: y0, z: z0 },
        { x: x0, y: y0, z: z1 },
        { x: x0, y: y1, z: z1 },
        { x: x0, y: y1, z: z0 },
      ],
      -0.2,
    ],
  ];
  const visible = faces
    .map(([corners, light]) => {
      const points = corners.map(screen);
      let area = 0;
      points.forEach((point, index) => {
        const next = points[(index + 1) % points.length];
        area += point.x * next.y - next.x * point.y;
      });
      return { points, light, area, depth: points.reduce((sum, point) => sum + point.depth, 0) / points.length };
    })
    .filter((face) => face.area > 0)
    .sort((a, b) => a.depth - b.depth);
  for (const face of visible) {
    context.beginPath();
    face.points.forEach((point, index) => (index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
    context.closePath();
    context.fillStyle = shade(fill, face.light);
    context.fill();
    context.strokeStyle = edge;
    context.lineWidth = 0.6;
    context.stroke();
  }
}

/**
 * Patch cords of the 3D rack, drawn on a canvas over the scene from their projected 3D path
 * (`projectRackPoint` mirrors the scene's CSS transform): round cords whose thickness follows the
 * perspective, plugs in their ports, the nearer cords on top. Hundreds of cords stay fluid, where
 * as many 3D DOM elements would not. Seen from behind, they fade (the cabinet hides them).
 */
export function RackCableCanvas({
  project,
  items,
  capacity,
  k,
  top,
  inset,
  faceFront,
  view,
  viewport,
  selectedDeviceId,
  moving = false,
}: {
  project: Project;
  items: { device: Device; start: number; height: number }[];
  capacity: number;
  k: number;
  /** Scene y of the top of the first unit, and z of the faceplates' front. */
  top: number;
  /** The faceplates are this much (px) below the top of their units (the gap between devices). */
  inset: number;
  faceFront: number;
  view: View;
  viewport: { width: number; height: number };
  selectedDeviceId: string;
  /** The camera is turning: the soft shadows (costly blur) wait until it stops. */
  moving?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ linkId: string; x: number; y: number }>();
  const routes = useMemo(() => cableRoutes(project, items, capacity), [project, items, capacity]);
  const looks = useMemo(() => {
    const speedOf = (deviceId: string, portId: string) => {
      const port = project.devices.find((item) => item.id === deviceId)?.ports.find((item) => item.id === portId);
      return port && portSpeed(port.type);
    };
    const name = (deviceId: string, portId: string) => {
      const device = project.devices.find((item) => item.id === deviceId);
      return device ? `${device.name} ${t("port")} ${portDisplayName(device, portId)}` : "?";
    };
    return new Map(
      routes.map((route) => {
        const link = project.physicalLinks.find((item) => item.id === route.linkId)!;
        return [
          route.linkId,
          {
            ...patchCord(link.cableType, linkSpeed(speedOf(link.sourceDeviceId, link.sourcePortId), speedOf(link.targetDeviceId, link.targetPortId))),
            title: `${t(cableTypeLabel(link.cableType))} : ${name(link.sourceDeviceId, link.sourcePortId)} → ${name(link.targetDeviceId, link.targetPortId)}`,
          },
        ];
      }),
    );
  }, [routes, project]);
  // Projected cords, kept for the hover test.
  const projected = useRef<{ linkId: string; points: { x: number; y: number }[]; width: number }[]>([]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(viewport.width * ratio);
    canvas.height = Math.round(viewport.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, viewport.width, viewport.height);
    // Millimetres from the panel corner on the faceplate plane, to scene pixels, then to the screen.
    const scene = (point: Point3): Point3 => ({ x: (point.x - PANEL_WIDTH_MM / 2) * k, y: top + inset + point.y * k, z: faceFront + point.z * k });
    const screen = (point: Point3) => projectRackPoint(scene(point), view);
    // The faceplates face away once the rack is turned past its side: the cords are then behind it.
    const facing = Math.cos((view.yaw * Math.PI) / 180) * Math.cos((view.pitch * Math.PI) / 180);
    const shown = routes
      .map((route) => {
        const points = route.points.map(screen);
        return { route, points, depth: points.reduce((sum, point) => sum + point.depth, 0) / points.length };
      })
      .sort((a, b) => a.depth - b.depth);
    projected.current = [];
    // A smooth path through projected points.
    const pathOf = (points: { x: number; y: number }[]) => {
      const path = new Path2D();
      path.moveTo(points[0].x, points[0].y);
      for (let index = 1; index < points.length - 1; index++) {
        const middle = { x: (points[index].x + points[index + 1].x) / 2, y: (points[index].y + points[index + 1].y) / 2 };
        path.quadraticCurveTo(points[index].x, points[index].y, middle.x, middle.y);
      }
      path.lineTo(points.at(-1)!.x, points.at(-1)!.y);
      return path;
    };
    // Soft shadows on the faceplates, lit from the top left: the further a cord stands out, the
    // further its shadow falls. Clipped to the 19" panel, where the faceplates are.
    if (facing > 0 && !moving) {
      const panel = [
        { x: 0, y: 0, z: 0.5 },
        { x: PANEL_WIDTH_MM, y: 0, z: 0.5 },
        { x: PANEL_WIDTH_MM, y: capacity * RACK_UNIT_MM, z: 0.5 },
        { x: 0, y: capacity * RACK_UNIT_MM, z: 0.5 },
      ].map(screen);
      context.save();
      context.beginPath();
      panel.forEach((corner, index) => (index ? context.lineTo(corner.x, corner.y) : context.moveTo(corner.x, corner.y)));
      context.closePath();
      context.clip();
      context.filter = `blur(${Math.max(1.5, k * 2.4)}px)`;
      context.strokeStyle = "rgba(0, 0, 0, 0.15)";
      context.lineCap = "round";
      context.lineJoin = "round";
      for (const { route } of shown) {
        const look = looks.get(route.linkId)!;
        if (selectedDeviceId && !route.deviceIds.includes(selectedDeviceId)) continue;
        const shadow = route.points.map((point) => screen({ x: point.x + 2 + point.z * 0.12, y: point.y + 3 + point.z * 0.18, z: 0.5 }));
        context.lineWidth = Math.max(1, look.diameter * k * 0.9);
        context.stroke(pathOf(shadow));
      }
      context.restore();
    }
    for (const { route, points } of shown) {
      const look = looks.get(route.linkId)!;
      const active = !selectedDeviceId || route.deviceIds.includes(selectedDeviceId);
      const hovered = hover?.linkId === route.linkId;
      context.globalAlpha = (facing < 0 ? 0.14 : 1) * (active ? 1 : 0.16);
      const scale = points.reduce((sum, point) => sum + point.scale, 0) / points.length;
      const width = Math.max(1.2, look.diameter * k * scale);
      // The cord: a matt jacket, a darker edge and a faint sheen along its top.
      const path = pathOf(points);
      const edge = shade(look.color, -0.42);
      context.lineCap = "round";
      context.lineJoin = "round";
      context.strokeStyle = hovered ? "#ffffff" : edge;
      context.lineWidth = width + Math.max(0.8, width * 0.22) + (hovered ? 2.5 : 0);
      context.stroke(path);
      context.strokeStyle = look.color;
      context.lineWidth = width;
      // Fibre dashed, as in the legend of the 2D rack view.
      if (look.fibre) context.setLineDash([width * 2.6, width * 1.4]);
      context.stroke(path);
      context.setLineDash([]);
      context.strokeStyle = shade(look.color, 0.28);
      context.globalAlpha *= 0.55;
      context.lineWidth = Math.max(0.5, width * 0.28);
      context.stroke(path);
      context.globalAlpha = (facing < 0 ? 0.14 : 1) * (active ? 1 : 0.16);
      // Plugs over the end of the cord: a clear connector that fills the port, then the boot.
      for (const port of route.plugs) {
        drawBlock(
          context,
          screen,
          {
            x0: port.x + port.width * 0.04,
            x1: port.x + port.width * 0.96,
            y0: port.y + port.height * 0.12,
            y1: port.y + port.height,
            z0: 0,
            z1: CONNECTOR_MM,
          },
          "#cfd6dc",
          "#7b858f",
        );
        const boot = { w: port.width * 1.04, h: port.height * 0.92 };
        const cx = port.x + port.width / 2;
        const cy = port.y + port.height * 0.56;
        drawBlock(
          context,
          screen,
          { x0: cx - boot.w / 2, x1: cx + boot.w / 2, y0: cy - boot.h / 2, y1: cy + boot.h / 2, z0: CONNECTOR_MM, z1: CONNECTOR_MM + BOOT_MM },
          look.color,
          edge,
        );
      }
      // A cord leaving the rack: a cable entry in the roof or the floor, and where the cord goes.
      if (route.exit) {
        const at = screen(route.exit.point);
        const device = project.devices.find((item) => item.id === route.exit!.deviceId);
        const text = device ? `→ ${device.name} · ${t("port")} ${portDisplayName(device, route.exit.portId)}` : `→ ${t("hors baie")}`;
        context.fillStyle = "#1b2027";
        context.beginPath();
        context.ellipse(at.x, at.y, Math.max(4, 9 * k * at.scale), Math.max(2, 4 * k * at.scale), 0, 0, Math.PI * 2);
        context.fill();
        context.font = "600 12px Inter, system-ui, sans-serif";
        const textWidth = context.measureText(text).width;
        const tagX = at.x + 10;
        const tagY = route.exit.through === "top" ? at.y - 26 : at.y + 8;
        context.globalAlpha *= 0.94;
        context.fillStyle = "#ffffff";
        context.strokeStyle = look.color;
        context.lineWidth = 1.5;
        context.beginPath();
        context.roundRect(tagX, tagY, textWidth + 16, 20, 5);
        context.fill();
        context.stroke();
        context.fillStyle = "#1f2937";
        context.textBaseline = "middle";
        context.fillText(text, tagX + 8, tagY + 10);
      }
      projected.current.push({ linkId: route.linkId, points, width });
    }
    context.globalAlpha = 1;
  });

  // Hover: the nearest cord under the pointer shows its two ends (the canvas lets clicks through).
  useEffect(() => {
    const stage = canvasRef.current?.parentElement;
    if (!stage) return;
    const onMove = (event: PointerEvent) => {
      if (event.buttons) return setHover(undefined);
      let best: { linkId: string; distance: number } | undefined;
      for (const cord of projected.current)
        for (let index = 1; index < cord.points.length; index++) {
          const a = cord.points[index - 1];
          const b = cord.points[index];
          const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const along = Math.max(0, Math.min(1, ((event.clientX - a.x) * (b.x - a.x) + (event.clientY - a.y) * (b.y - a.y)) / length ** 2));
          const distance = Math.hypot(event.clientX - (a.x + along * (b.x - a.x)), event.clientY - (a.y + along * (b.y - a.y)));
          if (distance <= cord.width / 2 + 4 && (!best || distance < best.distance)) best = { linkId: cord.linkId, distance };
        }
      setHover(best ? { linkId: best.linkId, x: event.clientX, y: event.clientY } : undefined);
    };
    const onLeave = () => setHover(undefined);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="rack3d-cable-canvas" style={{ width: viewport.width, height: viewport.height }} aria-hidden="true" />
      {looks.size > 0 && (
        <ul className="rack3d-cord-legend" aria-label={t("Légende des cordons")}>
          {[...new Map([...looks.values()].map((look) => [look.label, look.color])).entries()].map(([label, color]) => (
            <li key={label}>
              <i style={{ background: color }} />
              {label}
            </li>
          ))}
          {[...looks.values()].some((look) => look.fibre) && (
            <li>
              <i className="is-dashed" />
              {t("Fibre (pointillés)")}
            </li>
          )}
        </ul>
      )}
      {hover && looks.get(hover.linkId) && (
        <div className="rack3d-cable-tip" role="tooltip" style={{ left: hover.x + 14, top: hover.y + 14 }}>
          {looks.get(hover.linkId)!.title}
        </div>
      )}
    </>
  );
}
