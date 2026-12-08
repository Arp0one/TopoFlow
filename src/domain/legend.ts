import { cableColors, cableLabels, LOGICAL_LINK_PALETTE, linkKind, linkPalette } from "./catalog";
import type { Connection, Project } from "./model";

/**
 * A line of a diagram legend: a kind of link, drawn in its default colour and line style. "link":
 * a plain link of the logical view, whatever its cable.
 */
export type LinkLegendType = keyof typeof cableColors | "link" | "internet" | "service";

/**
 * The kinds of link drawn on a diagram, once each, as their default colours tell them apart
 * (`linkPalette`): cable types in the physical view; links, VPNs, radio links, Internet accesses
 * and online services in the logical one. Shared by the legend on screen and in exports.
 */
export function linkLegend(view: Project, connections: Connection[] = view.connections, physical = false): LinkLegendType[] {
  const found = new Set<LinkLegendType>(
    connections.map((connection) => {
      const kind = linkKind(view.devices, connection);
      const palette = linkPalette(connection, kind, physical);
      return !physical && kind === "plain" && palette === LOGICAL_LINK_PALETTE ? "link" : palette;
    }),
  );
  const order: LinkLegendType[] = ["link", ...(Object.keys(cableColors) as (keyof typeof cableColors)[]), "internet", "service"];
  return order.filter((type) => found.has(type));
}

/** The French name of a legend line, to pass through `t()`. */
export const linkLegendLabel = (type: LinkLegendType) =>
  type === "link" ? "Liaison" : type === "internet" ? "Accès Internet" : type === "service" ? "Service en ligne" : cableLabels[type];

/** The cable type a legend line is drawn like: a logical link like the default link colour. */
export const legendCableType = (type: Exclude<LinkLegendType, "internet" | "service">): keyof typeof cableColors =>
  type === "link" ? LOGICAL_LINK_PALETTE : type;
