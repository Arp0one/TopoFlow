import { cardAddress, formatIpMask } from "../../domain/addressing";
import { interfaceEnds } from "../../domain/interfaces";
import { createElement, type ComponentType } from "react";
import { ArrowUpRight, Wifi } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  cableDash,
  cableDisplayColor,
  catalog,
  deviceTypeLabel,
  drawnLink,
  internetShape,
  lineStyleOf,
  linkKind,
  NODE_SHAPE_BOX,
  siteShape,
} from "../../domain/catalog";
import { adminLink } from "../../domain/deviceProperties";
import { domainExpiry } from "../../domain/domains";
import { deviceStatusLabels } from "../../domain/lifecycle";
import { hostedVMs, topologyProjection, vmPage } from "../../domain/hypervisors";
import { boxModeLabels, cardMetric } from "../../domain/interfaces";
import type { Device, Project } from "../../domain/model";
import { physicalProjection, type TopologyLayer } from "../../domain/physicalView";
import { dimensions } from "../../domain/racks";
import { endLabelPoints, routeConnections } from "../../domain/routing";
import { VM_PAGE_SIZE } from "../../domain/vmGeometry";
import { t } from "../../i18n";
import { deviceIcons } from "../../shared/ui/deviceIcons";
import { deviceGlyphs, deviceSymbolStyles } from "../../shared/ui/NetworkSymbol";
import { resolveIcon } from "../../shared/logos/defaultLogos";

type Routes = ReturnType<typeof routeConnections>;
/** What the drawing of one device needs. */
type Drawing = {
  /** The project as drawn (hidden virtual machines removed). */
  project: Project;
  /** The whole project, to count the virtual machines of a hypervisor. */
  original: Project;
  logo: (href: string, x: number, y: number, size: number) => string;
};

const INK = "#20364c";
const DARK_TEXT = "#292e35";
const MUTED_TEXT = "#53677c";
const CARD_BORDER = "#cbd6e0";
const BADGE_BORDER = "#d6dee6";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

const truncate = (s: string, n = 30) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** At most two lines of `length` characters, cut between words; what does not fit ends with "…". */
function twoLines(value: string, length: number): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines = [""];
  for (const [index, word] of words.entries()) {
    const line = lines[lines.length - 1];
    if (!line || `${line} ${word}`.length <= length) lines[lines.length - 1] = line ? `${line} ${word}` : word;
    else if (lines.length < 2) lines.push(word);
    else return [lines[0], truncate(words.slice(index - line.split(" ").length).join(" "), length)];
  }
  return lines[0] ? lines.map((line) => truncate(line, length)) : [];
}

function text(x: number, y: number, s: string, size = 12, color = MUTED_TEXT, weight = 400, fitWidth?: number) {
  const fit = fitWidth ? `textLength="${fitWidth}" lengthAdjust="spacingAndGlyphs"` : "";
  return `<text x="${x}" y="${y}" font-family="${fitWidth ? "Courier New, monospace" : "Arial, sans-serif"}" ${fit} font-size="${size}" fill="${color}" font-weight="${weight}">${esc(s)}</text>`;
}

const pictogram = (icon: ComponentType<{ size: number; color: string; strokeWidth: number }>, size: number, color: string, strokeWidth = 1.8) =>
  renderToStaticMarkup(createElement(icon, { size, color, strokeWidth }));

/** Logos are drawn with rounded corners, as in the editor (border-radius: 22%); each needs its own clip. */
function logoDrawer() {
  let clips = 0;
  return (href: string, x: number, y: number, size: number) => {
    const id = `logo-clip-${++clips}`;
    return `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size * 0.22}"/></clipPath><image href="${href}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${id})"/>`;
  };
}

/** The frame of the picture: everything drawn, with room for the title at the top. */
function pictureBounds({ project: p, original }: Drawing, routes: Routes) {
  const rects = [
    ...p.devices.map((d) => ({ ...p.view.positions[d.id], ...dimensions(d, undefined, hostedVMs(original, d.id).length, !!d.hostId) })),
    ...p.containers.map((c) => ({ ...p.view.positions[c.id], width: c.width, height: c.height })),
  ];
  for (const route of routes.values()) {
    if (!route) continue;
    for (const point of route.points) rects.push({ ...point, width: 0, height: 0 });
    if (route.label)
      rects.push({
        x: route.label.x - route.label.width / 2,
        y: route.label.y - route.label.height / 2,
        width: route.label.width,
        height: route.label.height,
      });
  }
  const minX = Math.min(0, ...rects.map((r) => r.x)) - 60;
  const minY = Math.min(0, ...rects.map((r) => r.y)) - 100;
  const maxX = Math.max(400, ...rects.map((r) => r.x + r.width)) + 60;
  const maxY = Math.max(300, ...rects.map((r) => r.y + r.height)) + 60;
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

function drawZones(p: Project) {
  return p.containers
    .map((c) => {
      const pos = p.view.positions[c.id];
      return `<rect x="${pos.x}" y="${pos.y}" width="${c.width}" height="${c.height}" rx="14" fill="${c.color}" fill-opacity=".035" stroke="${c.color}" stroke-opacity=".5" stroke-dasharray="7 5"/>${text(pos.x + 20, pos.y + 28, c.name, 12, c.color, 700)}`;
    })
    .join("");
}

function drawHypervisorFrames(p: Project) {
  return p.devices
    .filter((d) => d.type === "hypervisor")
    .map((host) => {
      const pos = p.view.positions[host.id];
      const size = dimensions(host);
      return `<rect x="${pos.x}" y="${pos.y}" width="${size.width}" height="${size.height}" rx="7" fill="#f8faff" stroke="${CARD_BORDER}"/>`;
    })
    .join("");
}

function drawCables(p: Project, routes: Routes, showInterfaces = false, physical = false) {
  let drawing = "";
  for (const c of p.connections) {
    const source = p.devices.find((d) => d.id === c.source);
    const target = p.devices.find((d) => d.id === c.target);
    if (!source || !target) continue;
    const route = routes.get(c.id)!;
    const kind = linkKind(p.devices, c);
    const drawn = drawnLink(c, kind);
    drawing += `<path data-connection="${esc(c.id)}" d="${route.path}" fill="none" stroke="${cableDisplayColor(c, false, kind, physical)}" stroke-width="${c.width}" stroke-linejoin="round"${lineStyleOf(drawn) === "dotted" ? ' stroke-linecap="round"' : ""} ${cableDash(drawn) ? `stroke-dasharray="${cableDash(drawn)}"` : ""}/>`;
    if (route.label) {
      const { x, y, width: w, height: h, text: label } = route.label;
      drawing +=
        `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="4" fill="#fff"/>` +
        `<g text-anchor="middle">${text(x, y + 4, label, 12, MUTED_TEXT, 400, w - 18)}</g>`;
    }
    if (showInterfaces) {
      const ends = interfaceEnds(p, c);
      endLabelPoints(route.points).forEach((point, index) => {
        const value = index ? ends.target : ends.source;
        if (!value) return;
        const width = value.length * 6.4 + 8;
        const left = point.vertical ? point.x : point.x - width / 2;
        drawing +=
          `<rect x="${left}" y="${point.y - 8}" width="${width}" height="16" rx="3" fill="#fff"/>` +
          `<g text-anchor="${point.vertical ? "start" : "middle"}">${text(point.vertical ? point.x + 4 : point.x, point.y + 4, value, 10.5)}</g>`;
      });
    }
  }
  return drawing;
}

/** The link to a device's administration page, the same badge as on screen. */
function adminBadge(d: Device, cx: number, cy: number) {
  const url = adminLink(d);
  if (!url) return "";
  const arrow = pictogram(ArrowUpRight, 12, "#2563eb", 2.4);
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer"><title>${esc(url)}</title><circle cx="${cx}" cy="${cy}" r="8" fill="white" stroke="${BADGE_BORDER}"/><g transform="translate(${cx - 6} ${cy - 6})">${arrow}</g></a>`;
}

/** One row of service badges from x = 15, with a "+N" badge for those that do not fit. */
function serviceBadges({ project, logo }: Drawing, services: NonNullable<Device["services"]>, y: number) {
  let x = 15;
  let row = "";
  for (const [index, service] of services.entries()) {
    const serviceIcon = resolveIcon(project, service.iconId);
    const label = truncate(service.name, 16);
    const width = 14 + label.length * 6.2 + (serviceIcon ? 14 : 0);
    const left = services.length - index;
    if (x + width > (left > 1 ? 196 : 225)) {
      row += `<rect x="${x}" y="${y}" width="30" height="16" rx="8" fill="#f3f6f9" stroke="${BADGE_BORDER}"/>${text(x + 7, y + 11.5, `+${left}`, 9.5, MUTED_TEXT, 500)}`;
      break;
    }
    row += `<rect x="${x}" y="${y}" width="${width}" height="16" rx="8" fill="#f3f6f9" stroke="${BADGE_BORDER}"/>${serviceIcon ? logo(serviceIcon.dataUrl, x + 5, y + 2.5, 11) : ""}${text(x + 7 + (serviceIcon ? 14 : 0), y + 11.5, label, 9.5, DARK_TEXT, 500)}`;
    x += width + 4;
  }
  return row;
}

/** A hypervisor header, or a virtual machine inside it. */
function drawHostedCard(drawing: Drawing, d: Device) {
  const { project: p, original, logo } = drawing;
  const pos = p.view.positions[d.id];
  const icon = resolveIcon(p, d.iconId);
  const isVm = !!d.hostId;
  const hosted = hostedVMs(original, d.id).length;
  const size = dimensions(d, undefined, hosted, isVm);
  const palette = deviceSymbolStyles[d.type];
  const glyph = pictogram(deviceGlyphs[d.type], isVm ? 16 : 24, palette.glyph);
  const symbol = isVm ? 24 : 38;
  const textX = isVm ? 43 : 60;
  const frame = isVm ? `<rect width="${size.width}" height="${size.height}" rx="6" fill="white" stroke="${CARD_BORDER}"/>` : "";
  const name = truncate(d.name, isVm ? 16 : 32);
  const vmDetail = [formatIpMask(d.ip, d.mask), d.vlan && `VLAN ${d.vlan}`].filter(Boolean).join(" · ") || d.model || d.description;
  const detail = truncate(isVm ? vmDetail : d.model || catalog[d.type].label, isVm ? 22 : 35);
  const pageInfo = !d.vmCollapsed && hosted > VM_PAGE_SIZE ? ` · ${vmPage(original, d) + 1}/${Math.ceil(hosted / VM_PAGE_SIZE)}` : "";
  return `<g transform="translate(${pos.x} ${pos.y})">${frame}<circle cx="${12 + symbol / 2}" cy="${10 + symbol / 2}" r="${symbol / 2}" fill="${palette.tint}"/><g transform="translate(${isVm ? 16 : 19} ${isVm ? 14 : 17})">${glyph}</g>${text(textX, isVm ? 18 : 27, name, isVm ? 11 : 13, DARK_TEXT, 600)}${text(textX, isVm ? 33 : 46, detail, 10)}${icon ? logo(icon.dataUrl, size.width - 32, 10, 22) : ""}${adminBadge(d, 14, 12)}${!isVm ? text(12, size.height - 8, `${hosted} VM${pageInfo}`, 10) : ""}</g>`;
}

/** Internet, as on screen: the globe and the name centred (carrier, offer and logo belong to the links). */
function drawCloud(d: Device, position: { x: number; y: number }) {
  const card = dimensions(d);
  const box = NODE_SHAPE_BOX;
  const outline = `<path d="${internetShape}" fill="white" stroke="${CARD_BORDER}" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  const glyph = pictogram(deviceIcons[d.type], 25, deviceSymbolStyles[d.type].glyph);
  return `<g transform="translate(${position.x} ${position.y}) scale(${card.width / box.width} ${card.height / box.height})">${outline}<circle cx="120" cy="50" r="17" fill="${deviceSymbolStyles[d.type].tint}"/><g transform="translate(107.5 37.5)">${glyph}</g><g text-anchor="middle">${text(120, 86, truncate(d.name, 24), 14, INK, 600)}</g></g>`;
}

/** A site, as on screen: the outline scaled to the card, the pictogram and text keeping their proportions. */
function drawSite({ project: p, logo }: Drawing, d: Device) {
  const pos = p.view.positions[d.id];
  const icon = resolveIcon(p, d.iconId);
  const card = dimensions(d);
  const box = NODE_SHAPE_BOX;
  const palette = deviceSymbolStyles[d.type];
  const middle = card.width / 2;
  const roomy = card.height >= 100;
  const members = p.devices.filter((item) => item.siteId === d.id).length;
  const place = d.location || d.description;
  const address = roomy ? twoLines(place, 42) : place ? [truncate(place, 34)] : [];
  const outline = `<path d="${siteShape}" fill="white" stroke="${CARD_BORDER}" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  const pictureTop = card.height * 0.07;
  const glyph = pictogram(deviceIcons[d.type], 20, palette.glyph);
  const picture = !roomy
    ? ""
    : icon
      ? logo(icon.dataUrl, middle - 15, pictureTop, 30)
      : `<circle cx="${middle}" cy="${pictureTop + 15}" r="15" fill="${palette.tint}"/><g transform="translate(${middle - 10} ${pictureTop + 5})">${glyph}</g>`;
  const textHeight = 16 + address.length * 14 + 14;
  const textTop = roomy ? pictureTop + 30 + (card.height * 0.97 - pictureTop - 30 - textHeight) / 2 : card.height * 0.97 - textHeight;
  let lineY = textTop + 13;
  const name = text(middle, lineY, truncate(d.name, 30), 13, INK, 700);
  const addressLines = address.map((line) => text(middle, (lineY += 14), line, 10.5, INK)).join("");
  const count = text(middle, (lineY += 14), `${members} équipement${members > 1 ? "s" : ""}`, 10.5);
  return `<g transform="translate(${pos.x} ${pos.y})"><g transform="scale(${card.width / box.width} ${card.height / box.height})">${outline}</g>${picture}<g text-anchor="middle">${name}${addressLines}${count}</g></g>`;
}

/** What a card says on its bottom line when it has no address. */
function deviceDetail(d: Device) {
  const expiry = domainExpiry(d);
  if (expiry) return `${expiry.state === "expired" ? "Expiré le" : "Expire le"} ${expiry.date.toLocaleDateString("fr-FR")}`;
  if (cardAddress(d)) return cardAddress(d);
  if (d.type === "cloud") return "Réseau public";
  if (d.type === "saas") return "Service hébergé";
  return "À documenter";
}

/**
 * The usual device card. Cards are drawn on a 240-unit-wide frame scaled uniformly, so text keeps
 * its proportions; `inner` is the card height in that frame (about 100 for 210 × 88, 120 for 256 × 128).
 */
function drawCard(drawing: Drawing, d: Device) {
  const { project: p, logo } = drawing;
  const pos = p.view.positions[d.id];
  const meta = catalog[d.type];
  const icon = resolveIcon(p, d.iconId);
  const special = d.type === "saas";
  const card = dimensions(d);
  const scale = card.width / 240;
  const inner = card.height / scale;
  const outline = `<rect width="240" height="${inner}" rx="${special ? 12 : 7}" fill="white" stroke="${special ? meta.color : CARD_BORDER}" stroke-width="${special ? 2 : 1}" ${d.type === "saas" || d.status === "planned" ? 'stroke-dasharray="5 4"' : ""}/>`;
  const redundancy = d.redundancy?.group.trim() ? `${d.redundancy.mode === "ha" ? "HA" : "Stack"} · ${d.redundancy.group.trim()}` : "";
  // A box's mode joins these words, as it stands on the card's top edge on screen.
  const boxMode = d.type === "box" && d.boxMode ? boxModeLabels[d.boxMode] : "";
  const chipText = [boxMode, redundancy, d.status && d.status !== "active" ? deviceStatusLabels[d.status] : ""].filter(Boolean).join(" · ");
  const statusChip = chipText ? `<g text-anchor="end">${text(228, 16, chipText, 10, MUTED_TEXT, 600)}</g>` : "";
  const site = p.devices.find((item) => item.id === d.siteId);
  const typeLabel = deviceTypeLabel(d);
  const subtitle = site ? `${typeLabel} · ${site.name}` : typeLabel;
  const detail = deviceDetail(d);
  // Connected over Wi-Fi: the same badge as on screen, on the pictogram's top-right corner.
  const wifiBadge = d.wireless
    ? `<circle cx="54" cy="17" r="8" fill="white" stroke="${BADGE_BORDER}"/><g transform="translate(48.5 11.5)">${pictogram(Wifi, 11, "#13a879", 2)}</g>`
    : "";
  const glyph = pictogram(deviceIcons[d.type], 25, deviceSymbolStyles[d.type].glyph);
  const iconDrawing =
    (icon
      ? logo(icon.dataUrl, 14, 15, 42)
      : `<rect x="14" y="15" width="42" height="42" rx="9" fill="${meta.color}" fill-opacity=".09"/><g transform="translate(22 23)">${glyph}</g>`) +
    wifiBadge +
    adminBadge(d, 16, 17);
  // Fixed places, as on screen: the detail (IP) at the bottom left, the VLAN at the bottom
  // right, the service badges on the row above (appended to the detail on a card too short).
  const services = d.services ?? [];
  const bottomY = inner - 12;
  const badges = services.length && inner >= 112 ? serviceBadges(drawing, services, bottomY - 30) : "";
  const detailLine = services.length && !badges ? `${detail} · ${services.map((service) => service.name).join(", ")}` : detail;
  // Bottom right: the VLAN, or "3 interfaces" for a firewall or router with several.
  const metric = cardMetric(d);
  const vlan = metric ? `<g text-anchor="end">${text(225, bottomY, truncate(metric, 14), 11)}</g>` : "";
  // A card two squares high has no bottom line: its model, if any, sits right of the header.
  const bottomLine =
    inner >= 80
      ? `<path d="M 0 68 H 240" stroke="#edf0f4"/>${badges}${text(15, bottomY, truncate(detailLine, vlan ? 20 : 28), 11)}${vlan}`
      : d.model.trim()
        ? `<g text-anchor="end">${text(225, 49, truncate(d.model.trim(), 14), 11)}</g>`
        : "";
  return `<g transform="translate(${pos.x} ${pos.y}) scale(${scale})">${outline}${!special ? `<path d="M 12 1 H 228" stroke="${meta.color}" stroke-width="2"/>` : ""}${iconDrawing}${statusChip}${text(67, 31, truncate(d.name, 23), 14, INK, 700)}${text(67, 49, truncate(subtitle, 25), 11)}${bottomLine}</g>`;
}

function drawDevice(drawing: Drawing, d: Device) {
  if (d.type === "hypervisor" || d.hostId) return drawHostedCard(drawing, d);
  if (d.type === "cloud") return drawCloud(d, drawing.project.view.positions[d.id]);
  if (d.type === "site") return drawSite(drawing, d);
  return drawCard(drawing, d);
}

/** The vector picture of the diagram, drawn from the model (PNG and PDF capture the screen instead). */
export function renderProjectSvg(original: Project, layer: TopologyLayer = "logical") {
  const project = layer === "physical" ? physicalProjection(original, "", t) : topologyProjection(original);
  const routes = routeConnections(project, undefined, layer === "physical", t);
  if ([...routes.values()].some((route) => !route))
    throw Error("Export interrompu : un câble ne possède pas de trajet sûr. Écartez les équipements ou changez ses côtés de connexion.");
  const drawing: Drawing = { project, original, logo: logoDrawer() };
  const { minX, minY, width, height } = pictureBounds(drawing, routes);
  const heading =
    `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#ffffff"/>` +
    text(minX + 35, minY + 38, project.name, 20, INK, 700) +
    text(minX + 35, minY + 59, "TopoFlow · Documentation réseau", 11);
  const body = [
    heading,
    drawZones(project),
    drawHypervisorFrames(project),
    drawCables(project, routes, layer === "logical" && !!original.view.showInterfaces, layer === "physical"),
    ...project.devices.map((device) => drawDevice(drawing, device)),
  ].join("");
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}">${body}</svg>`,
    width,
    height,
  };
}
