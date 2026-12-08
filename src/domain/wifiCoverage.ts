import type { Device, FloorPlan, Project } from "./model";
import { planMarkerSize } from "./plan3d";
import { CLIENT_HEIGHT_M, deviceMounting, DROP_CEILING_LOSS_DB, mountHeightM } from "./mounting";

/**
 * Estimated Wi-Fi coverage on a floor plan: a planning aid, not a site survey. The signal falls
 * with distance (free-space loss at 1 m, then a log-distance model) and loses a few dB through
 * each wall crossed, more for thick walls and higher bands.
 */
export type WifiBand = "2.4" | "5" | "6";
export const wifiBands: Record<WifiBand, { label: string; frequencyMhz: number; defaultPower: number; wallFactor: number }> = {
  "2.4": { label: "2,4 GHz", frequencyMhz: 2437, defaultPower: 20, wallFactor: 1 },
  "5": { label: "5 GHz", frequencyMhz: 5500, defaultPower: 23, wallFactor: 1.5 },
  "6": { label: "6 GHz", frequencyMhz: 6100, defaultPower: 23, wallFactor: 1.7 },
};
/** Indoor path loss exponent beyond the first metre (2 is free space; about 3 in furnished offices). */
const PATH_LOSS_EXPONENT = 3;
/** Below this level (dBm) the coverage is not drawn. */
const COVERAGE_FLOOR_DBM = -85;
/** Transmit power accepted for an access point (EIRP, dBm). */
export const WIFI_POWER_RANGE = { min: 1, max: 36 } as const;
/** Area a maker may announce for an access point (m²), as accepted in the properties. */
export const WIFI_AREA_RANGE = { min: 5, max: 5000 } as const;
/**
 * Level (dBm) at the edge of the area announced by a maker: the usual design target for good
 * Wi-Fi (voice, video). An announced area sets the power so that, without walls, this level is
 * reached at the radius of a disc of that area.
 */
export const ANNOUNCED_AREA_DBM = -67;

/** Signal levels from strong to weak, with the colour of the coverage map. */
export const coverageLevels = [
  { min: -50, color: "#1a9641", label: "−50" },
  { min: -60, color: "#52b445", label: "−60" },
  { min: -67, color: "#a6d96a", label: "−67" },
  { min: -70, color: "#f4e04d", label: "−70" },
  { min: -75, color: "#fdae61", label: "−75" },
  { min: -80, color: "#e8533f", label: "−80" },
  { min: COVERAGE_FLOOR_DBM, color: "#f3c4c0", label: "−85" },
] as const;

export const coverageColor = (rssi: number) => coverageLevels.find((level) => rssi >= level.min)?.color;

/** Free-space loss at 1 m, in dB. */
const freeSpaceLoss1m = (frequencyMhz: number) => 20 * Math.log10(frequencyMhz) - 27.55;

/** Loss through one wall, in dB: about 4 dB for a 7 cm partition, 8 dB for 20 cm, up to 20 dB (2.4 GHz). */
export const wallLoss = (thicknessMeters: number, band: WifiBand) => Math.min(20, Math.max(3, 2 + thicknessMeters * 30)) * wifiBands[band].wallFactor;

/**
 * An access point on the plan: centre in plan pixels, power (dBm), height above the clients (m),
 * and the area announced by its maker with the matching radius (m), if any.
 */
type AccessPoint = { device: Device; x: number; y: number; power: number; height?: number; area?: number; radius?: number };

/** Radius (m) of a disc of `area` m². */
export const areaRadiusMeters = (area: number) => Math.sqrt(area / Math.PI);

/** Power (dBm) giving `ANNOUNCED_AREA_DBM` at the edge of a disc of `area` m², without walls. */
const powerForArea = (area: number, band: WifiBand, height = 0) =>
  ANNOUNCED_AREA_DBM +
  freeSpaceLoss1m(wifiBands[band].frequencyMhz) +
  10 * PATH_LOSS_EXPONENT * Math.log10(Math.max(1, Math.hypot(areaRadiusMeters(area), height)));

/** Wi-Fi access points placed on the plan, at the centre of their marker. */
export function planAccessPoints(project: Project, plan: FloorPlan, band: WifiBand): AccessPoint[] {
  const ppm = plan.pixelsPerMeter ?? 50;
  return Object.entries(plan.placements ?? {}).flatMap(([id, point]) => {
    const device = project.devices.find((item) => item.id === id);
    if (device?.type !== "wifi") return [];
    const size = planMarkerSize(device, ppm);
    // Its height above the clients: a device on a desk stands at about their level.
    const height = Math.max(0, mountHeightM(device) - CLIENT_HEIGHT_M);
    const area = device.wifiCoverageArea;
    const announced = area ? powerForArea(area, band, height) : (device.wifiPower ?? wifiBands[band].defaultPower);
    const power = deviceMounting(device) === "dropCeiling" ? announced - DROP_CEILING_LOSS_DB : announced;
    return [
      { device, x: point.x + size.width / 2, y: point.y + size.height / 2, power, height, area, radius: area ? areaRadiusMeters(area) : undefined },
    ];
  });
}

type Segment = { x1: number; y1: number; x2: number; y2: number };
/** True when the ray from the access point crosses the wall (a wall touched at one end counts). */
function crosses(ray: Segment, wall: Segment) {
  const rx = ray.x2 - ray.x1,
    ry = ray.y2 - ray.y1;
  const sx = wall.x2 - wall.x1,
    sy = wall.y2 - wall.y1;
  const denominator = rx * sy - ry * sx;
  if (Math.abs(denominator) < 1e-9) return false;
  const qx = wall.x1 - ray.x1,
    qy = wall.y1 - ray.y1;
  // Position along the ray (0 = access point, 1 = target) and along the wall.
  const along = (qx * sy - qy * sx) / denominator;
  const onWall = (qx * ry - qy * rx) / denominator;
  return along > 0 && along <= 1 && onWall >= 0 && onWall <= 1;
}

/** Received level (dBm) at a plan point from one access point (at the clients' height). */
export function signalAt(
  ap: { x: number; y: number; power: number; height?: number },
  point: { x: number; y: number },
  plan: FloorPlan,
  band: WifiBand,
) {
  const ppm = plan.pixelsPerMeter ?? 50;
  // Straight-line distance, the access point being `height` metres above the clients.
  const meters = Math.max(0.5, Math.hypot(Math.hypot(point.x - ap.x, point.y - ap.y) / ppm, ap.height ?? 0));
  let level = ap.power - freeSpaceLoss1m(wifiBands[band].frequencyMhz) - 10 * PATH_LOSS_EXPONENT * Math.log10(Math.max(1, meters));
  const ray = { x1: ap.x, y1: ap.y, x2: point.x, y2: point.y };
  for (const wall of plan.walls ?? []) if (crosses(ray, wall)) level -= wallLoss(wall.thicknessMeters ?? 0.12, band);
  return level;
}

/** Distance (m) beyond which an access point cannot reach the drawn floor, even without walls. */
export const maxRangeMeters = (power: number, band: WifiBand) =>
  10 ** ((power - freeSpaceLoss1m(wifiBands[band].frequencyMhz) - COVERAGE_FLOOR_DBM) / (10 * PATH_LOSS_EXPONENT));

type CoverageGrid = { cell: number; columns: number; rows: number; values: Float32Array };

/**
 * Best level of all access points on a grid over the plan (cell side in plan pixels, at most
 * `maxCells` cells); cells out of reach hold -Infinity.
 */
export function coverageGrid(plan: FloorPlan, aps: AccessPoint[], band: WifiBand, maxCells = 40000): CoverageGrid {
  const cell = Math.max(4, Math.ceil(Math.sqrt((plan.width * plan.height) / maxCells)));
  const columns = Math.ceil(plan.width / cell);
  const rows = Math.ceil(plan.height / cell);
  const values = new Float32Array(columns * rows).fill(-Infinity);
  const ppm = plan.pixelsPerMeter ?? 50;
  for (const ap of aps) {
    const reach = maxRangeMeters(ap.power, band) * ppm;
    const fromColumn = Math.max(0, Math.floor((ap.x - reach) / cell));
    const toColumn = Math.min(columns - 1, Math.ceil((ap.x + reach) / cell));
    const fromRow = Math.max(0, Math.floor((ap.y - reach) / cell));
    const toRow = Math.min(rows - 1, Math.ceil((ap.y + reach) / cell));
    for (let row = fromRow; row <= toRow; row++)
      for (let column = fromColumn; column <= toColumn; column++) {
        const point = { x: (column + 0.5) * cell, y: (row + 0.5) * cell };
        if (Math.hypot(point.x - ap.x, point.y - ap.y) > reach) continue;
        const level = signalAt(ap, point, plan, band);
        const index = row * columns + column;
        if (level > values[index]) values[index] = level;
      }
  }
  return { cell, columns, rows, values };
}
