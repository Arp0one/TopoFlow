import { cableTypeLabel, physicalCablePalette, physicalCableTypes } from "./cables";
import type { DeviceType } from "./model";
import type { internetAccesses } from "./model/schema";
export const catalog: Record<DeviceType, { label: string; color: string; category: string }> = {
  firewall: {
    label: "Pare-feu",
    color: "#e47c36",
    category: "Réseau",
  },
  router: {
    label: "Routeur",
    color: "#3977bd",
    category: "Réseau",
  },
  box: {
    label: "Box Internet",
    color: "#1f8fb3",
    category: "Réseau",
  },
  switch: {
    label: "Commutateur",
    color: "#337f87",
    category: "Réseau",
  },
  wifi: {
    label: "Borne Wi-Fi",
    color: "#337f87",
    category: "Réseau",
  },
  radio: {
    label: "Pont radio",
    color: "#be185d",
    category: "Réseau",
  },
  cloud: {
    label: "Internet",
    color: "#6b7d94",
    category: "Sites et services",
  },
  site: {
    label: "Site",
    color: "#296b70",
    category: "Sites et services",
  },
  saas: {
    label: "Service cloud",
    color: "#8055ad",
    category: "Sites et services",
  },
  domain: {
    label: "Nom de domaine",
    color: "#6d5bc4",
    category: "Sites et services",
  },
  server: {
    label: "Serveur",
    color: "#4976a9",
    category: "Infrastructure",
  },
  hypervisor: {
    label: "Hyperviseur",
    color: "#7461b1",
    category: "Infrastructure",
  },
  vm: {
    label: "Machine virtuelle",
    color: "#7461b1",
    category: "Infrastructure",
  },
  nas: {
    label: "NAS",
    color: "#528a76",
    category: "Infrastructure",
  },
  san: {
    label: "SAN",
    color: "#528a76",
    category: "Infrastructure",
  },
  nvr: {
    label: "Enregistreur vidéo",
    color: "#4f6fa8",
    category: "Infrastructure",
  },
  pbx: {
    label: "IPBX",
    color: "#54849b",
    category: "Infrastructure",
  },
  patch: {
    label: "Panneau de brassage",
    color: "#557186",
    category: "Infrastructure",
  },
  rack: {
    label: "Baie",
    color: "#60758a",
    category: "Infrastructure",
  },
  computer: {
    label: "Ordinateur",
    color: "#54849b",
    category: "Terminaux",
  },
  printer: {
    label: "Imprimante",
    color: "#54849b",
    category: "Terminaux",
  },
  solar: {
    label: "Panneaux photovoltaïques",
    color: "#d39b0b",
    category: "Infrastructure",
  },
  evcharger: {
    label: "Borne de recharge",
    color: "#2f9e5b",
    category: "Infrastructure",
  },
  ups: {
    label: "Onduleur",
    color: "#c98a1b",
    category: "Infrastructure",
  },
  camera: {
    label: "Caméra",
    color: "#4f6fa8",
    category: "Terminaux",
  },
  access: {
    label: "Contrôle d’accès",
    color: "#c2477a",
    category: "Terminaux",
  },
  mobile: {
    label: "Smartphone",
    color: "#547baf",
    category: "Terminaux",
  },
  tablet: {
    label: "Tablette",
    color: "#547baf",
    category: "Terminaux",
  },
  phone: {
    label: "Téléphone",
    color: "#54849b",
    category: "Terminaux",
  },
  iot: {
    label: "Objet connecté",
    color: "#0f9d8a",
    category: "Terminaux",
  },
  media: {
    label: "TV",
    color: "#d9663c",
    category: "Terminaux",
  },
  alarm: {
    label: "Alarme",
    color: "#d2453f",
    category: "Terminaux",
  },
  remote: {
    label: "Utilisateur distant",
    color: "#3d8fb0",
    category: "Terminaux",
  },
  custom: {
    label: "Objet libre",
    color: "#64748b",
    category: "Autre",
  },
};

/**
 * The type a device shows: a free object's own type when given, else its catalogue label
 * (`translate` turns the French label into the interface language).
 */
export const deviceTypeLabel = (device: { type: DeviceType; customType?: string }, translate: (label: string) => string = (label) => label) =>
  (device.type === "custom" && device.customType?.trim()) || translate(catalog[device.type].label);

/** Physical rack-only components do not have a node in the logical topology. */
export const isTopologyDevice = (type: DeviceType) => type !== "rack" && type !== "patch";
/** Drawn on the diagram: a topology type not created as rack-only equipment. */
export const onTopology = (device: { type: DeviceType; inTopology?: boolean }) => isTopologyDevice(device.type) && device.inTopology !== false;

/** Default link colours on a light background; this is the colour stored on a new cable. */
/**
 * Device types offered on the diagram. Racks, patch panels and UPSs are rack equipment, added
 * from the Baies workspace.
 */
export const offeredDeviceTypes = (Object.keys(catalog) as DeviceType[]).filter((type) => !["rack", "vlan", "patch", "ups"].includes(type));

export const cableColors = {
  ...physicalCablePalette.light,
  "VPN site-à-site": "#f97316",
  /** A point-to-point radio link between two radio bridges: through the air, no cable. */
  "Liaison radio": "#db2777",
};
/** Same defaults lifted for a dark background. */
const cableColorsDark: Record<keyof typeof cableColors, string> = {
  ...physicalCablePalette.dark,
  "VPN site-à-site": "#fb923c",
  "Liaison radio": "#f472b6",
};
/** Every Internet access link shares one colour; its technology is written on the cable. */
export const INTERNET_ACCESS_COLOR = { light: "#0d9488", dark: "#2dd4bf" } as const;
/** Online-service links (a cloud service on Internet, a domain): violet like the services' frame. */
export const ONLINE_SERVICE_COLOR = { light: "#9160bd", dark: "#c4a1ea" } as const;
/** Defaults of earlier versions, including the link types since merged into these three. */
const previousCableDefaults = [
  // Violet fibre of earlier versions (light, dark): such cables turn yellow.
  "#8b5cf6",
  "#a78bfa",
  "#4b8293",
  "#b089d5",
  "#dd9b45",
  "#8a95a7",
  "#64748b",
  "#147d79",
  "#a8557e",
  "#ba6b16",
  "#347ac0",
  "#8055ad",
  "#596a86",
];
const defaultCableColorSet = new Set(
  [
    ...Object.values(cableColors),
    ...Object.values(cableColorsDark),
    ...Object.values(INTERNET_ACCESS_COLOR),
    ...Object.values(ONLINE_SERVICE_COLOR),
    ...previousCableDefaults,
  ].map((color) => color.toLowerCase()),
);
/**
 * A cable on a default colour follows its type's palette; any other
 * colour was picked by the user and is kept as is.
 */
export const usesDefaultCableColor = (color: string) => defaultCableColorSet.has(color.toLowerCase());
/** The colour every logical link takes by default: the logical view tells no cable type. */
export const LOGICAL_LINK_PALETTE = "RJ45 cuivre";
/**
 * Whose default colour a link takes. The physical view tells cables apart (copper, fibre, DAC…)
 * and carriers' lines by technology; the logical view only links, VPNs, radio links, Internet
 * accesses and online services.
 */
export function linkPalette(
  connection: { type: keyof typeof cableColors; access?: InternetAccess },
  kind: LinkKind,
  physical = false,
): keyof typeof cableColors | "internet" | "service" {
  if (kind === "service") return "service";
  if (kind === "access") return physical ? accessPalette(internetAccessOf(connection)) : "internet";
  if (physical || connection.type === "VPN site-à-site" || connection.type === "Liaison radio") return connection.type;
  return LOGICAL_LINK_PALETTE;
}
export function cableDisplayColor(
  connection: { type: keyof typeof cableColors; color: string; access?: InternetAccess },
  dark = false,
  kind: LinkKind = "plain",
  physical = false,
) {
  if (!usesDefaultCableColor(connection.color)) return connection.color;
  const palette = linkPalette(connection, kind, physical);
  if (palette === "service") return dark ? ONLINE_SERVICE_COLOR.dark : ONLINE_SERVICE_COLOR.light;
  if (palette === "internet") return dark ? INTERNET_ACCESS_COLOR.dark : INTERNET_ACCESS_COLOR.light;
  return (dark ? cableColorsDark : cableColors)[palette];
}
/**
 * Colour family of an Internet access link: fibre is drawn like any fibre (yellow), a dedicated
 * line like Ethernet, the other technologies (ADSL, cable, 4G / 5G, satellite) in the shared
 * "Internet access" colour.
 */
const accessPalette = (access: InternetAccess): keyof typeof cableColors | "internet" =>
  access === "ftth" ? "Fibre monomode" : access === "dedicated" ? "RJ45 cuivre" : "internet";

export type InternetAccess = (typeof internetAccesses)[number];
/** Long names in the cable panel, short ones written on the cable. */
export const internetAccessLabels: Record<InternetAccess, { long: string; short: string }> = {
  // Any fibre access (FTTH, FTTO, FTTE…); the stored key stays "ftth" for existing projects.
  ftth: { long: "Fibre", short: "Fibre" },
  xdsl: { long: "ADSL", short: "ADSL" },
  cable: { long: "Câble (coaxial)", short: "Câble" },
  mobile: { long: "4G / 5G", short: "4G/5G" },
  satellite: { long: "Satellite", short: "Satellite" },
  dedicated: { long: "Ligne dédiée", short: "Ligne dédiée" },
};
/**
 * A cable reaching Internet is an access link: it is described by its access technology
 * (instead of Ethernet / Fibre / VPN), its carrier and its bandwidth.
 */
export const isInternetLink = (devices: readonly { id: string; type: DeviceType }[], connection: { source: string; target: string }) =>
  [connection.source, connection.target].some((id) => devices.find((device) => device.id === id)?.type === "cloud");
/**
 * A Cloud / SaaS service linked to Internet is hosted on it: the link has no access technology
 * (nor carrier); it keeps the Internet links' colour.
 */
export const isHostedServiceLink = (devices: readonly { id: string; type: DeviceType }[], connection: { source: string; target: string }) =>
  isInternetLink(devices, connection) &&
  [connection.source, connection.target].some((id) => devices.find((device) => device.id === id)?.type === "saas");
/** An access link without a technology: a Fibre one is fibre access, any other a dedicated line. */
export const internetAccessOf = (connection: { access?: InternetAccess; type: keyof typeof cableColors }): InternetAccess =>
  connection.access ?? (connection.type === "Fibre monomode" || connection.type === "Fibre multimode" ? "ftth" : "dedicated");
/**
 * What a link is: a plain cable, an Internet access, or an online-service link (a cloud
 * service on Internet — hosted there, not cabled). Decides colour, line style and panel fields.
 */
export type LinkKind = "plain" | "access" | "service";
export const linkKind = (devices: readonly { id: string; type: DeviceType }[], connection: { source: string; target: string }): LinkKind =>
  isHostedServiceLink(devices, connection) ||
  // A domain is only linked to the services using it: a logical link, not a cable.
  [connection.source, connection.target].some((id) => devices.find((device) => device.id === id)?.type === "domain")
    ? "service"
    : isInternetLink(devices, connection)
      ? "access"
      : "plain";
/**
 * As drawn, whatever its stored type (an old VPN one too): an access link is solid by default,
 * an online-service link dotted; a line style picked by hand is kept.
 */
export const drawnLink = <T extends { type: keyof typeof cableColors; lineStyle?: LineStyle; dashed?: boolean }>(connection: T, kind: LinkKind): T =>
  kind === "plain"
    ? connection
    : {
        ...connection,
        type: "RJ45 cuivre",
        lineStyle: connection.lineStyle ?? (kind === "service" && !connection.dashed ? "dotted" : undefined),
      };

export const cableLabels: Record<keyof typeof cableColors, string> = {
  ...Object.fromEntries(physicalCableTypes.map((type) => [type, cableTypeLabel(type)])),
  "VPN site-à-site": "VPN site-à-site",
  "Liaison radio": "Liaison radio",
} as Record<keyof typeof cableColors, string>;
type LineStyle = "solid" | "dashed" | "dotted";
/** VPN and radio links are dashed unless the user picked another style: neither is a cable. */
export function lineStyleOf(connection: { type: keyof typeof cableColors; dashed?: boolean; lineStyle?: LineStyle }): LineStyle {
  if (connection.lineStyle) return connection.lineStyle;
  if (connection.dashed) return "dashed";
  return connection.type === "VPN site-à-site" || connection.type === "Liaison radio" ? "dashed" : "solid";
}
/** SVG dash pattern of a link; dotted lines are drawn with round caps. */
export function cableDash(connection: Parameters<typeof lineStyleOf>[0]): string | undefined {
  const style = lineStyleOf(connection);
  return style === "dashed" ? "9 5" : style === "dotted" ? "0.1 5" : undefined;
}
export function defaultLinkType(a: DeviceType, b: DeviceType): keyof typeof cableColors {
  if (a === "site" && b === "site") return "VPN site-à-site";
  // Two radio bridges face each other through the air.
  if (a === "radio" && b === "radio") return "Liaison radio";
  return "RJ45 cuivre";
}
// Fits the standard node rectangle, leaving routing and collision bounds unchanged.
/**
 * Internet cloud outline in a 240 × 120 box (the 2:1 proportions of a default card), stretched
 * to the card. It passes exactly through the four connection points, the middles of the sides
 * (0,60), (120,0), (240,60) and (120,120), so cables reach the outline. Union of the circles
 * (76,86,34) and (164,86,34) on the base, (36,60,36) and (204,60,36) on the sides, and
 * (78,38,28), (120,40,40), (164,40,30) on top.
 */
export const NODE_SHAPE_BOX = { width: 240, height: 120 } as const;
export const internetShape =
  "M 76 120 A 34 34 0 0 1 43.3 95.3 A 36 36 0 1 1 52 27.7 A 28 28 0 0 1 90.5 13 A 40 40 0 0 1 150 13.5 A 30 30 0 0 1 190.8 26.5 A 36 36 0 1 1 196.7 95.3 A 34 34 0 0 1 164 120 Z";
/** Outline of a site, in the same 240 × 120 box as Internet: a plain rounded rectangle. */
export const siteShape = "M 8 0 H 232 A 8 8 0 0 1 240 8 V 112 A 8 8 0 0 1 232 120 H 8 A 8 8 0 0 1 0 112 V 8 A 8 8 0 0 1 8 0 Z";
