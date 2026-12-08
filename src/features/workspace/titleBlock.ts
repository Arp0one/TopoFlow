import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cableColors, cableDash, catalog, INTERNET_ACCESS_COLOR, onTopology, ONLINE_SERVICE_COLOR } from "../../domain/catalog";
import { topologyProjection } from "../../domain/hypervisors";
import { physicalProjection, type TopologyLayer } from "../../domain/physicalView";
import { deviceVlans, projectVlans, vlanCaption } from "../../domain/vlans";
import { legendCableType, linkLegend, linkLegendLabel, type LinkLegendType } from "../../domain/legend";
import type { DeviceType, Project } from "../../domain/model";
import { t, type Language } from "../../i18n";
import { deviceIcons } from "../../shared/ui/deviceIcons";
import { deviceSymbolStyles } from "../../shared/ui/NetworkSymbol";
import { cableColorTokens } from "../../shared/ui/cableColorTokens";

/** Optional block drawn under PNG/PDF exports: title, date, version, author and an automatic legend. */
type LegendItem =
  | { kind: "device"; type: DeviceType }
  /** A VLAN of the devices drawn, as named in the project's list ("10 · Administration · 192.168.10.0/24"). */
  | { kind: "vlan"; caption: string }
  /** "internet": the Internet access links, which share one colour whatever their technology. */
  | { kind: "link"; type: LinkLegendType };

export function legendFor(
  project: Project,
  workspace: "topology" | "racks" | "plans",
  target: { rackIds?: string[]; planId?: string; layer?: TopologyLayer },
): LegendItem[] {
  let types: DeviceType[] = [];
  let links: LinkLegendType[] = [];
  let vlans: LegendItem[] = [];
  if (workspace === "topology") {
    // The view exported: the physical one draws patch panels and real cables, and no VLAN.
    const view = target.layer === "physical" ? physicalProjection(project) : topologyProjection(project);
    const shown = view.devices.filter((device) => target.layer === "physical" || onTopology(device));
    types = shown.map((device) => device.type);
    links = linkLegend(view, view.connections, target.layer === "physical");
    const numbers = new Set(target.layer === "physical" ? [] : shown.flatMap(deviceVlans));
    vlans = projectVlans(view)
      .filter((vlan) => numbers.has(String(vlan.number)))
      .map((vlan) => ({ kind: "vlan" as const, caption: `VLAN ${vlanCaption(vlan)}` }));
  } else if (workspace === "racks") {
    const racks = new Set(target.rackIds);
    const mounted = Object.entries(project.rackPlacements)
      .filter(([, placement]) => racks.has(placement.rackId))
      .map(([id]) => id);
    types = project.devices.filter((device) => racks.has(device.id) || mounted.includes(device.id)).map((device) => device.type);
  } else {
    const plan = project.plans.find((item) => item.id === target.planId);
    const placed = new Set(Object.keys(plan?.placements ?? {}));
    types = project.devices.filter((device) => placed.has(device.id)).map((device) => device.type);
  }
  return [
    ...[...new Set(types)].map((type) => ({ kind: "device" as const, type })),
    ...[...new Set(links)].map((type) => ({ kind: "link" as const, type })),
    ...vlans,
  ];
}

const loadImage = (svg: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(Error("Légende illisible."));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });

export async function withTitleBlock(
  source: HTMLCanvasElement,
  project: Project,
  legend: LegendItem[],
  language: Language,
): Promise<HTMLCanvasElement> {
  const block = project.titleBlock;
  // The title and the legend are two options: either one makes the band.
  if (!block.enabled && !block.legend) return source;
  // Follow the active theme so the band matches the captured diagram.
  const theme = getComputedStyle(document.documentElement);
  const color = (name: string, fallback: string) => theme.getPropertyValue(name).trim() || fallback;
  const palette = {
    background: color("--bg", "#ffffff"),
    line: color("--line", "#d8e0e6"),
    title: color("--text", "#20364c"),
    text: color("--text", "#283b4f"),
    muted: color("--muted", "#53677c"),
  };
  const u = Math.max(1, Math.min(4, source.width / 1100));
  const pad = 22 * u;
  const font = (size: number, weight = 400) => `${weight} ${size * u}px Inter, Arial, sans-serif`;
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw Error("Export non pris en charge.");
  const items = block.legend
    ? legend.map((item) => ({
        item,
        label: item.kind === "vlan" ? item.caption : t(item.kind === "device" ? catalog[item.type].label : linkLegendLabel(item.type)),
      }))
    : [];
  measure.font = font(11);
  // A VLAN has no swatch before its text.
  const itemWidth = ({ item, label }: (typeof items)[number]) => (item.kind === "vlan" ? 0 : 22 * u) + measure.measureText(label).width + 18 * u;
  const maxRow = source.width - pad * 2;
  const rows: (typeof items)[] = [];
  for (const entry of items) {
    const row = rows[rows.length - 1];
    const used = row?.reduce((sum, item) => sum + itemWidth(item), 0) ?? Infinity;
    if (!row || used + itemWidth(entry) > maxRow) rows.push([entry]);
    else row.push(entry);
  }
  if (!block.enabled && !rows.length) return source;
  // The title and its line (46), then the legend's heading and rows; the legend alone starts at the top.
  const height = block.enabled ? pad * 2 + 46 * u + (rows.length ? 26 * u + rows.length * 22 * u : 0) : pad * 2 + 18 * u + rows.length * 22 * u;
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height + height;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Export non pris en charge.");
  context.fillStyle = palette.background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0);
  const top = source.height;
  context.fillStyle = palette.line;
  context.fillRect(pad, top, canvas.width - pad * 2, Math.max(1, u));

  let y = top + pad + 18 * u;
  context.textBaseline = "alphabetic";
  if (block.enabled) {
    context.fillStyle = palette.title;
    context.font = font(18, 650);
    context.fillText(block.title.trim() || project.name, pad, y);
    const date = new Date().toLocaleDateString(language === "fr" ? "fr-FR" : "en-GB");
    const colon = language === "fr" ? " : " : ": ";
    const meta = [
      `${t("Date")}${colon}${date}`,
      block.version.trim() && `${t("Version")}${colon}${block.version.trim()}`,
      block.author.trim() && `${t("Auteur")}${colon}${block.author.trim()}`,
    ].filter(Boolean);
    y += 22 * u;
    context.fillStyle = palette.muted;
    context.font = font(12);
    context.fillText(meta.join("   ·   "), pad, y);
    y += 26 * u;
  }

  if (rows.length) {
    context.fillStyle = palette.title;
    context.font = font(11, 650);
    context.fillText(t("Légende"), pad, y);
    const icons = await Promise.all(
      items.map(({ item }) =>
        item.kind === "device"
          ? loadImage(
              renderToStaticMarkup(
                createElement(deviceIcons[item.type], {
                  size: 24,
                  strokeWidth: 1.8,
                  color: deviceSymbolStyles[item.type].glyph,
                  xmlns: "http://www.w3.org/2000/svg",
                }),
              ),
            ).catch(() => undefined)
          : Promise.resolve(undefined),
      ),
    );
    let index = 0;
    for (const row of rows) {
      y += 22 * u;
      let x = pad;
      for (const entry of row) {
        const { item, label } = entry;
        const icon = icons[index++];
        if (item.kind === "device") {
          context.fillStyle = deviceSymbolStyles[item.type].tint;
          context.beginPath();
          context.arc(x + 8 * u, y - 4 * u, 9 * u, 0, Math.PI * 2);
          context.fill();
          if (icon) context.drawImage(icon, x + 2 * u, y - 10 * u, 12 * u, 12 * u);
        } else if (item.kind === "link") {
          context.strokeStyle =
            item.type === "internet"
              ? color("--cable-internet", INTERNET_ACCESS_COLOR.light)
              : item.type === "service"
                ? color("--cable-service", ONLINE_SERVICE_COLOR.light)
                : color(cableColorTokens[legendCableType(item.type)], cableColors[legendCableType(item.type)]);
          context.lineWidth = 2.5 * u;
          const dash = item.type === "internet" ? undefined : item.type === "service" ? "0.1 5" : cableDash({ type: legendCableType(item.type) });
          context.lineCap = dash === "0.1 5" ? "round" : "butt";
          context.setLineDash(
            (dash ?? "")
              .split(" ")
              .filter(Boolean)
              .map((part) => Number(part) * u * 0.6),
          );
          context.beginPath();
          context.moveTo(x, y - 4 * u);
          context.lineTo(x + 16 * u, y - 4 * u);
          context.stroke();
          context.setLineDash([]);
        }
        context.fillStyle = palette.text;
        context.font = font(11);
        context.fillText(label, item.kind === "vlan" ? x : x + 22 * u, y);
        x += itemWidth(entry);
      }
    }
  }
  return canvas;
}
