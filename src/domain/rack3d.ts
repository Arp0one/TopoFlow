import type { Device, DeviceType, Project } from "./model";
import { portLayout, rackCapacity, rackPlacement } from "./racks";
import type { PortKind, PortSpeed } from "./ports";
import { cordPalette } from "./portColors";

/** Real-world sizes in millimetres, used by the 3D rack view (presentation mode). */
export const RACK_UNIT_MM = 44.45;
/** Width of a 19-inch front panel. */
export const PANEL_WIDTH_MM = 482.6;
/** Outer width of the cabinet. */
const CABINET_WIDTH_MM = 600;
/** Height of the top and bottom frames. */
export const CABINET_FRAME_MM = 60;

/** A small rack (15U or less) is taken as a wall cabinet, 600 mm deep; a floor rack is 800 mm. */
export const rackDepthMm = (capacity: number) => (capacity <= 15 ? 600 : 800);
/** Usual cabinet depths offered for a rack. */
export const CABINET_DEPTHS = [450, 600, 800, 1000, 1200] as const;
/** The cabinet depth: set on the rack, else the usual one for its capacity. */
export const cabinetDepthMm = (rack: Device) => rack.rackDepth ?? rackDepthMm(rackCapacity(rack));

const typicalDepth: Partial<Record<DeviceType, number>> = {
  patch: 120,
  switch: 300,
  router: 300,
  firewall: 320,
  box: 220,
  wifi: 220,
  ups: 600,
  server: 700,
  hypervisor: 700,
  san: 700,
  nas: 560,
  computer: 450,
};

/** Usual body depth of a device type, in millimetres. */
export const typicalDeviceDepth = (type: DeviceType) => typicalDepth[type] ?? 400;
/**
 * Body depth of a rack-mounted device (its own, else the usual one for its type), kept 60 mm clear
 * of the rear panel. Accepts a type for the usual depth only.
 */
export const deviceDepthMm = (device: Device | DeviceType, rackDepth: number) =>
  Math.max(
    20,
    Math.min(typeof device === "string" ? typicalDeviceDepth(device) : (device.rackDepth ?? typicalDeviceDepth(device.type)), rackDepth - 60),
  );

type Rack3DItem = {
  device: Device;
  /** Lowest unit occupied (1 = bottom). */
  start: number;
  height: number;
  depth: number;
};

/** Cabinet size and the devices it holds, from top to bottom. */
export function rack3dLayout(project: Project, rack: Device) {
  const capacity = rackCapacity(rack);
  const depth = cabinetDepthMm(rack);
  const items: Rack3DItem[] = project.devices
    .flatMap((device) => {
      const placement = rackPlacement(project, device.id);
      if (!placement || placement.rackId !== rack.id) return [];
      return [{ device, start: placement.start, height: placement.height, depth: deviceDepthMm(device, depth) }];
    })
    .sort((a, b) => b.start - a.start);
  return {
    capacity,
    depth,
    width: CABINET_WIDTH_MM,
    height: capacity * RACK_UNIT_MM + CABINET_FRAME_MM * 2,
    items,
  };
}

/** Named camera angles (degrees): yaw turns around the vertical axis, pitch tilts. */
export const rackViews = {
  front: { yaw: 0, pitch: 0 },
  angle: { yaw: -32, pitch: -12 },
  side: { yaw: -90, pitch: -6 },
  back: { yaw: 180, pitch: 0 },
} as const;
export type RackView = keyof typeof rackViews;

/** Keeps the tilt readable (the floor and the roof are never seen edge on). */
export const clampPitch = (pitch: number) => Math.max(-45, Math.min(30, pitch));

/** Width of a mounting ear on each side of the 19" faceplate. */
export const EAR_MM = (PANEL_WIDTH_MM - 440) / 2;

/** Opening of each port kind on a faceplate, in millimetres (RJ45 jack, SFP / QSFP cage). */
export function portSizeMm(type: PortKind) {
  if (type === "QSFP+" || type === "Mini-SAS HD") return { width: 18.4, height: 8.6 };
  if (type === "SFP" || type === "SFP+" || type === "SFP28") return { width: 13.7, height: 8.6 };
  if (type === "Virtuel") return { width: 8, height: 8 };
  return { width: 11.7, height: 10.2 };
}
const PORT_GAP_MM = 2.6;
/** Space left between two groups of ports (e.g. the SFP+ uplinks after the RJ45 ports). */
const GROUP_GAP_MM = 7;
/** Smallest room kept on the left of the faceplate for the name and logo. */
const IDENTITY_MIN_MM = 70;

type FaceplatePort = { portId: string; type: PortKind; x: number; y: number; width: number; height: number };

/**
 * Ports of a device on its 19" faceplate, at their real size and pitch, in millimetres from the
 * faceplate's top-left corner. The block follows the front panel layout of the Baies workspace
 * (one row up to 24 ports, then pairs of rows, an empty column between groups), aligned to the
 * right; it only shrinks when it would not fit. `left` is where the block starts.
 */
export function faceplatePorts(device: Device, heightUnits: number) {
  const layout = portLayout(device.ports);
  const sizes = device.ports.map((port) => portSizeMm(port.type));
  const columnWidth = Array.from({ length: layout.columns }, () => 0);
  const rowHeight = Array.from({ length: layout.rows }, () => 0);
  layout.cells.forEach((cell, index) => {
    columnWidth[cell.column - 1] = Math.max(columnWidth[cell.column - 1], sizes[index].width);
    rowHeight[cell.row - 1] = Math.max(rowHeight[cell.row - 1], sizes[index].height);
  });
  // An empty column is the gap between two groups.
  const columnPitch = columnWidth.map((width) => (width ? width + PORT_GAP_MM : GROUP_GAP_MM));
  // Rows come in pairs (odd ports on top): close within a pair, a wider gap between pairs.
  const rowPitch = rowHeight.map((height, index) => height + (index % 2 ? 4 : 1.6));
  const blockWidth = columnPitch.reduce((sum, value) => sum + value, 0);
  const blockHeight = rowPitch.reduce((sum, value) => sum + value, 0);
  const faceHeight = heightUnits * RACK_UNIT_MM;
  const right = PANEL_WIDTH_MM - EAR_MM - 8;
  const room = right - EAR_MM - IDENTITY_MIN_MM;
  const scale = Math.min(1, room / Math.max(1, blockWidth), (faceHeight - 6) / Math.max(1, blockHeight));
  const left = right - blockWidth * scale;
  // When the ports leave little room on the left, the name goes on a line above them, as printed
  // on real equipment, and a single row of ports moves down to make room for it.
  const labelAbove = left - EAR_MM < 120 && layout.rows === 1;
  const top = labelAbove ? faceHeight - blockHeight * scale - Math.min(8, faceHeight * 0.18) : (faceHeight - blockHeight * scale) / 2;
  const columnX = columnPitch.map((_, index) => left + columnPitch.slice(0, index).reduce((sum, value) => sum + value, 0) * scale);
  const rowY = rowPitch.map((_, index) => top + rowPitch.slice(0, index).reduce((sum, value) => sum + value, 0) * scale);
  const ports: FaceplatePort[] = device.ports.map((port, index) => {
    const { row, column } = layout.cells[index];
    const size = sizes[index];
    return {
      portId: port.id,
      type: port.type,
      // Centred in its column, aligned on the top of its row.
      x: columnX[column - 1] + ((columnPitch[column - 1] - PORT_GAP_MM) * scale - size.width * scale) / 2,
      y: rowY[row - 1] + (rowHeight[row - 1] - size.height) * scale,
      width: size.width * scale,
      height: size.height * scale,
    };
  });
  return { ports, left: device.ports.length ? left : PANEL_WIDTH_MM - EAR_MM, scale, labelAbove: labelAbove && device.ports.length > 0 };
}

export type Point3 = { x: number; y: number; z: number };
/** A plug: the clear connector out of the port, then the coloured boot (millimetres). */
export const CONNECTOR_MM = 9;
export const BOOT_MM = 14;
export const PLUG_DEPTH_MM = CONNECTOR_MM + BOOT_MM;
/** Straight length of cord out of the boot before it bends. */
const STRAIN_RELIEF_MM = 14;

export type CableRoute = {
  linkId: string;
  /** Devices at each end that are in this rack. */
  deviceIds: string[];
  /** The cord as a polyline, from the back of the first plug to the other end. */
  points: Point3[];
  /** The ports holding the plugs (x, y of the top-left corner, size), on the faceplate plane. */
  plugs: { x: number; y: number; width: number; height: number }[];
  /** A cord to a device outside this rack: where it leaves the cabinet (roof or floor) and for what. */
  exit?: { point: Point3; deviceId: string; portId: string; through: "top" | "bottom" };
};

/**
 * A polyline of waypoints turned into a smooth cord: each corner is replaced by a quadratic arc of
 * `radius` (or less when the segments are short), sampled in `steps`.
 */
export function roundedPath(points: Point3[], radius: number, steps = 6): Point3[] {
  if (points.length < 3) return points;
  const along = (from: Point3, to: Point3, distance: number): Point3 => {
    const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) || 1;
    const ratio = distance / length;
    return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio, z: from.z + (to.z - from.z) * ratio };
  };
  const out: Point3[] = [points[0]];
  for (let index = 1; index < points.length - 1; index++) {
    const [previous, corner, next] = [points[index - 1], points[index], points[index + 1]];
    const before = Math.hypot(corner.x - previous.x, corner.y - previous.y, corner.z - previous.z);
    const after = Math.hypot(next.x - corner.x, next.y - corner.y, next.z - corner.z);
    const r = Math.min(radius, before / 2, after / 2);
    const start = along(corner, previous, r);
    const end = along(corner, next, r);
    out.push(start);
    for (let step = 1; step < steps; step++) {
      const t = step / steps;
      const u = 1 - t;
      out.push({
        x: u * u * start.x + 2 * u * t * corner.x + t * t * end.x,
        y: u * u * start.y + 2 * u * t * corner.y + t * t * end.y,
        z: u * u * start.z + 2 * u * t * corner.z + t * t * end.z,
      });
    }
    out.push(end);
  }
  out.push(points.at(-1)!);
  return out;
}

/**
 * A patch cord in the 3D rack: the colour of its link speed (the same palette as the 2D rack view),
 * fibre thinner and dashed as in the 2D legend, a DAC a little thinner. `diameter` in millimetres.
 */
export function patchCord(cableType: string, speed: PortSpeed) {
  const color = cordPalette[speed];
  if (cableType === "Fibre multimode" || cableType === "Fibre monomode" || cableType === "AOC")
    return { color, diameter: 3.2, fibre: true, label: speedLabels[speed] };
  if (cableType === "DAC / Twinax" || cableType === "SAS cuivre") return { color, diameter: 4.5, fibre: false, label: speedLabels[speed] };
  return { color, diameter: 6, fibre: false, label: speedLabels[speed] };
}
const speedLabels: Record<PortSpeed, string> = { "100m": "10/100M", "1g": "1G", mgig: "2.5G / 5G", "10g": "10G", "25g": "25G", "40g": "40G" };

/**
 * Cords sag under their weight between two supports: a horizontal stretch longer than 30 mm gets
 * a low middle point (up to 9 mm).
 */
function sagged(points: Point3[]): Point3[] {
  const out: Point3[] = [points[0]];
  for (let index = 1; index < points.length; index++) {
    const [a, b] = [points[index - 1], points[index]];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (Math.abs(a.y - b.y) < 0.5 && length > 30) out.push({ x: (a.x + b.x) / 2, y: a.y + Math.min(9, length * 0.035), z: (a.z + b.z) / 2 });
    out.push(b);
  }
  return out;
}

/** Vertical cable managers, just outside the 19" panel on each side (millimetres from its left edge). */
const CABLE_CHANNEL_MM = { left: -24, right: PANEL_WIDTH_MM + 24 };
/** Two ports at most this far apart (vertically, horizontally) get a short direct cord. */
const SHORT_CORD = { dy: 2.2 * RACK_UNIT_MM, dx: 170 };

/**
 * Patch cords of a rack in 3D, in millimetres: x from the left edge of the 19" panel, y down from
 * the top of the first unit, z forward from the faceplates. Cords are dressed as in a tidy rack:
 * out of the plug straight, then
 * - between close ports (e.g. a patch panel and the switch below it), a short jumper bowed
 *   forward, straight from one plug into the other;
 * - between distant ports, along under the first port to the nearer vertical cable manager, down
 *   or up the side of the rack, then across to the other port;
 * - to a device outside this rack, to the nearer manager, then towards the back of the cabinet.
 * Cords keep their own lane (depth and offset in the manager) so a bundle stays readable.
 */
export function cableRoutes(project: Project, items: { device: Device; start: number; height: number }[], capacity: number): CableRoute[] {
  const ports = new Map<string, { x: number; y: number; width: number; height: number; deviceId: string }>();
  for (const item of items) {
    const top = (capacity - (item.start + item.height - 1)) * RACK_UNIT_MM;
    for (const port of faceplatePorts(item.device, item.height).ports)
      ports.set(`${item.device.id}:${port.portId}`, { x: port.x, y: top + port.y, width: port.width, height: port.height, deviceId: item.device.id });
  }
  const lanes = { left: 0, right: 0 };
  const routes: CableRoute[] = [];
  const inRack = new Set(items.map((item) => item.device.id));
  project.physicalLinks.forEach((link) => {
    // A cord is only drawn between real ports: an end on a device of this rack must find its port
    // on the faceplate (a stale port id draws nothing rather than a cord to nowhere).
    if (inRack.has(link.sourceDeviceId) && !ports.has(`${link.sourceDeviceId}:${link.sourcePortId}`)) return;
    if (inRack.has(link.targetDeviceId) && !ports.has(`${link.targetDeviceId}:${link.targetPortId}`)) return;
    // The back of a patch panel does not show on its front.
    const a = link.sourceRear ? undefined : ports.get(`${link.sourceDeviceId}:${link.sourcePortId}`);
    const b = link.targetRear ? undefined : ports.get(`${link.targetDeviceId}:${link.targetPortId}`);
    if (!a && !b) return;
    const ends = [a, b].filter((end): end is NonNullable<typeof end> => !!end);
    const centre = (end: (typeof ends)[number]): Point3 => ({ x: end.x + end.width / 2, y: end.y + end.height / 2, z: PLUG_DEPTH_MM });
    // Each cord leaves its boot straight, in the axis of the port, before it bends.
    const relief = (point: Point3): Point3 => ({ ...point, z: point.z + STRAIN_RELIEF_MM });
    const below = (end: (typeof ends)[number], extra: number) => end.y + end.height + 5 + extra;
    let waypoints: Point3[];
    let exit: CableRoute["exit"];
    const [p, q] = [centre(ends[0]), ends[1] && centre(ends[1])];
    const shortCord = q && Math.abs(p.y - q.y) <= SHORT_CORD.dy && Math.abs(p.x - q.x) <= SHORT_CORD.dx;
    if (q && shortCord) {
      // A short jumper: out of one port, bowed forward, straight into the other. It never dips
      // under the lower port, so it does not cross the plugs and cords beside it; jumpers of a
      // row stay parallel (same bow for the same distance).
      const dy = q.y - p.y;
      const bow = PLUG_DEPTH_MM + STRAIN_RELIEF_MM + 12 + Math.abs(dy) * 0.18 + Math.abs(q.x - p.x) * 0.05;
      waypoints = [
        p,
        relief(p),
        // Straight down out of each plug; the sideways shift happens midway, between the two rows,
        // so a jumper only passes in front of its own plugs.
        { x: p.x, y: p.y + dy * 0.32, z: bow },
        { x: q.x, y: p.y + dy * 0.68, z: bow },
        relief(q),
        q,
      ];
    } else {
      const side = (q ? (p.x + q.x) / 2 : p.x) < PANEL_WIDTH_MM / 2 ? "left" : "right";
      const lane = lanes[side]++ % 6;
      const offset = lane * 5;
      const x = side === "left" ? CABLE_CHANNEL_MM.left - offset : CABLE_CHANNEL_MM.right + offset;
      const z = PLUG_DEPTH_MM + STRAIN_RELIEF_MM + 10 + lane * 5;
      const runA = below(ends[0], lane * 2);
      waypoints = [p, relief(p), { x: p.x, y: runA, z }, { x, y: runA, z }];
      if (q) {
        const runB = below(ends[1], lane * 2);
        waypoints.push({ x, y: runB, z }, { x: q.x, y: runB, z }, relief(q), q);
      } else {
        // Out of the cabinet by the nearer cable entry, in the roof or the floor, along the manager.
        const height = capacity * RACK_UNIT_MM;
        const through = p.y < height / 2 ? "top" : "bottom";
        const edge = through === "top" ? -CABINET_FRAME_MM * 0.5 : height + CABINET_FRAME_MM * 0.5;
        waypoints.push({ x, y: edge, z });
        exit = {
          point: { x, y: edge, z },
          deviceId: a ? link.targetDeviceId : link.sourceDeviceId,
          portId: a ? link.targetPortId : link.sourcePortId,
          through,
        };
      }
    }
    routes.push({
      linkId: link.id,
      deviceIds: ends.map((end) => end.deviceId),
      points: roundedPath(sagged(waypoints), 14),
      plugs: ends.map((end) => ({ x: end.x, y: end.y, width: end.width, height: end.height })),
      ...(exit ? { exit } : {}),
    });
  });
  return routes;
}

/**
 * Screen position of a scene point (pixels, origin at the cabinet centre, y down, z towards the
 * viewer) for the rack view: the same maths as the CSS `translateY(lift) rotateX(pitch)
 * rotateY(yaw)` on the scene, then the stage perspective. `depth` grows towards the viewer;
 * `scale` is the perspective enlargement at that point.
 */
export function projectRackPoint(
  point: Point3,
  view: { yaw: number; pitch: number; lift: number; perspective: number; centre: { x: number; y: number }; origin: { x: number; y: number } },
) {
  const yaw = (view.yaw * Math.PI) / 180;
  const pitch = (view.pitch * Math.PI) / 180;
  const x1 = point.x * Math.cos(yaw) + point.z * Math.sin(yaw);
  const z1 = -point.x * Math.sin(yaw) + point.z * Math.cos(yaw);
  const y2 = point.y * Math.cos(pitch) - z1 * Math.sin(pitch);
  const z2 = point.y * Math.sin(pitch) + z1 * Math.cos(pitch);
  const y3 = y2 + view.lift;
  const scale = view.perspective / Math.max(1, view.perspective - z2);
  return {
    x: view.origin.x + (view.centre.x + x1 - view.origin.x) * scale,
    y: view.origin.y + (view.centre.y + y3 - view.origin.y) * scale,
    depth: z2,
    scale,
  };
}
