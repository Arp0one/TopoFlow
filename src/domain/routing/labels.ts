import { cableLabels, internetAccessLabels, internetAccessOf, linkKind } from "../catalog";
import { linkSubnet } from "../interfaces";
import { type Rect, intersects } from "../layout";
import type { Connection, Point, Project, Side } from "../model";
import type { Translate } from "../physicalView";
import { linkVlanMode } from "../vlans";
import { length, roundedPath } from "./geometry";

/**
 * What is written along the cables, and where.
 */

export interface CableRoute {
  points: Point[];
  path: string;
  label?: { x: number; y: number; width: number; height: number; text: string };
  /** Sides the cable actually leaves and enters by (chosen automatically on the diagram). */
  sides: [Side, Side];
}
function placeLabel(points: Point[], text: string, obstacles: Rect[]): CableRoute["label"] {
  if (!text) return undefined;
  const trimmed = text.length > 46 ? text.slice(0, 45) + "…" : text,
    width = trimmed.length * 7 + 18,
    height = 24;
  const candidates = points
    .slice(1)
    .map((b, i) => ({ a: points[i], b }))
    .sort((s, t) => {
      const preferred = (segment: { a: Point; b: Point }) => (segment.a.y === segment.b.y && length(segment.a, segment.b) >= width ? 1 : 0);
      return preferred(t) - preferred(s) || length(t.a, t.b) - length(s.a, s.b);
    });
  for (const offset of [0, -18, 18, -36, 36, -68, 68]) {
    for (const { a, b } of candidates) {
      for (const ratio of [0.5, 0.3, 0.7]) {
        const x = a.x + (b.x - a.x) * ratio + (a.x === b.x ? offset : 0),
          y = a.y + (b.y - a.y) * ratio + (a.y === b.y ? offset : 0);
        const labelRect = {
          x: x - width / 2,
          y: y - height / 2,
          width,
          height,
        };
        if (!obstacles.some((r) => intersects(labelRect, r, 5))) return { x, y, width, height, text: trimmed };
      }
    }
  }
  return undefined;
}
/** Text on a cable; an Internet access link states its technology and carrier ("Fibre · Free · 1 Gbit/s"). */
const cableText = (c: Connection, translate: Translate, internet: boolean, hostedService: boolean, subnet?: string, trunk = false) =>
  (hostedService
    ? [c.label, c.bandwidth]
    : internet
      ? [c.label || translate(internetAccessLabels[internetAccessOf(c)].short), c.provider, c.bandwidth]
      : [
          trunk ? "Trunk" : "",
          c.aggregate,
          c.label || (c.type === "VPN site-à-site" || c.type === "Liaison radio" ? translate(cableLabels[c.type]) : (c.customType ?? "").trim()),
          subnet,
          c.bandwidth,
        ]
  )
    .filter(Boolean)
    .join(" · ");
export const toRoute = (
  p: Project,
  points: Point[],
  c: Connection,
  sides: [Side, Side],
  labelObstacles: Rect[],
  translate: Translate,
): CableRoute => ({
  points,
  path: roundedPath(points),
  label: placeLabel(
    points,
    cableText(
      c,
      translate,
      linkKind(p.devices, c) === "access",
      linkKind(p.devices, c) === "service",
      linkKind(p.devices, c) === "plain" && c.type !== "VPN site-à-site" ? linkSubnet(p, c) : undefined,
      linkVlanMode(p, c) === "trunk",
    ),
    labelObstacles,
  ),
  sides,
});
/**
 * Where the text at each end of a cable goes: just out of the card, beside the cable (to its right
 * when it leaves vertically, above it otherwise), so the two ends and the middle label stay apart.
 */
type EndLabel = { x: number; y: number; vertical: boolean };
export function endLabelPoints(points: Point[], distance = 16): [EndLabel, EndLabel] {
  const beside = (from: Point, to: Point): EndLabel => {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const step = Math.min(distance, length / 2);
    const vertical = Math.abs(to.y - from.y) > Math.abs(to.x - from.x);
    const x = from.x + ((to.x - from.x) * step) / length;
    const y = from.y + ((to.y - from.y) * step) / length;
    return vertical ? { x: x + 5, y, vertical } : { x, y: y - 11, vertical };
  };
  return [beside(points[0], points[1] ?? points[0]), beside(points[points.length - 1], points[points.length - 2] ?? points[0])];
}
/** Where a zone writes its name: top left, inside its border (see `.container-node > span`). */
export function zoneTitleRect(zone: { id: string; name: string; width: number }, at: Point): Rect {
  const width = Math.min(zone.width - 24, zone.name.length * 7.4 + 20);
  return { id: `zone-title-${zone.id}`, x: at.x + 12, y: at.y + 12, width, height: 26 };
}
