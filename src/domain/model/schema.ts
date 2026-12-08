import { z } from "zod";
import { physicalCableTypes } from "../cables";
export const deviceTypes = [
  "firewall",
  "router",
  "switch",
  "wifi",
  "radio",
  "server",
  "hypervisor",
  "vm",
  "nas",
  "san",
  "computer",
  "printer",
  "phone",
  "cloud",
  "saas",
  "site",
  "rack",
  "patch",
  "ups",
  "camera",
  "access",
  "mobile",
  // An operator's Internet box (router, modem and Wi-Fi in one).
  "box",
  // Solar photovoltaic panels (with their monitored inverter).
  "solar",
  // A domain name (registrar, DNS host, expiry), linked to the services using it.
  "domain",
  // A free object, for anything missing from the list (named and typed by the user).
  "custom",
  // Home and professional devices.
  "iot",
  "media",
  "nvr",
  "evcharger",
  "pbx",
  "alarm",
  "remote",
  // A tablet; "mobile" is now the smartphone only.
  "tablet",
] as const;
export type DeviceType = (typeof deviceTypes)[number];
const text = z.string().max(10000);
/** Smallest zone side: 4 squares of the 32-unit grid. */
/** Tallest rack (and tallest device). */
export const MAX_RACK_UNITS = 52;
export const ZONE_MIN_SIZE = 128;
const identifier = z
  .string()
  .min(1)
  .max(120)
  .refine((value) => !["__proto__", "constructor", "prototype"].includes(value), "Identifiant réservé.");
const portSchema = z.object({
  id: identifier,
  name: text,
  // "RJ45" is 1G.
  type: z.enum(["RJ45", "RJ45 mGig", "SFP", "SFP+", "SFP28", "QSFP+", "Virtuel", "RJ45 100M", "RJ45 2.5G", "RJ45 5G", "RJ45 10G", "Mini-SAS HD"]),
  state: z.enum(["Documenté", "Libre", "Désactivé"]),
  vlan: text,
  comment: text,
  /** Optional port role shown on rack faces: uplink to the upper level, or Internet / WAN access. */
  role: z.enum(["uplink", "wan"]).optional(),
  /** The port supplies Power over Ethernet. */
  poe: z.boolean().optional(),
});
/** A service or application running on a device (OpenVPN on a firewall, an app on TrueNAS). */
const serviceSchema = z.object({
  id: identifier,
  name: z.string().min(1).max(60),
  iconId: identifier.optional(),
});
export const SERVICES_MAX = 30;
/**
 * A network interface of a firewall or router (WAN, LAN, one per VLAN…), added after 1.0. The
 * primary one is the address shown on the card; the device's ip / mask / vlan mirror the list.
 */
const interfaceSchema = z.object({
  id: identifier,
  name: z.string().max(60),
  ip: text,
  mask: text.default(""),
  vlan: text,
  ipv6: text.optional(),
  primary: z.boolean().optional(),
});
export const INTERFACES_MAX = 64;
export const SSIDS_MAX = 16;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const deviceSchema = z.object({
  id: identifier,
  type: z.enum(deviceTypes),
  name: text,
  locked: z.boolean().default(false),
  autoNamed: z.boolean().optional(),
  width: z.number().int().min(210).max(800).optional(),
  height: z.number().int().min(88).max(600).optional(),
  /** The card height follows its content (see `cardHeight`); a typed height turns it off. */
  autoHeight: z.boolean().optional(),
  rackUnits: z.number().int().min(1).max(MAX_RACK_UNITS).optional(),
  description: text,
  manufacturer: text,
  model: text,
  serial: text,
  location: text,
  ip: text,
  /** Subnet mask ("255.255.255.0" or "/24"). */
  mask: text.default(""),
  mac: text,
  vlan: text,
  notes: z.string().max(20002),
  adminUrl: text,
  extra: text,
  ports: z.array(portSchema).max(256),
  iconId: identifier.optional(),
  hostId: identifier.optional(),
  vmPage: z.number().int().min(0).optional(),
  vmCollapsed: z.boolean().optional(),
  siteId: identifier.optional(),
  services: z.array(serviceSchema).max(SERVICES_MAX).optional(),
  /** A domain's expiry date ("YYYY-MM-DD"). */
  expires: isoDate.optional(),
  /** IPv6 address, with its prefix if any ("2001:db8::1/64"). */
  ipv6: text.optional(),
  firmware: z.string().max(80).optional(),
  purchaseDate: isoDate.optional(),
  warrantyEnd: isoDate.optional(),
  supportEnd: isoDate.optional(),
  /** Member of a stack or a high-availability pair, named by `group`. */
  redundancy: z.object({ mode: z.enum(["stack", "ha"]), group: z.string().max(40) }).optional(),
  /** Absent means in service. */
  status: z.enum(["active", "planned", "retiring"]).optional(),
  /** Wi-Fi networks of an access point. */
  ssids: z
    .array(z.object({ id: identifier, name: z.string().max(32), vlan: text }))
    .max(SSIDS_MAX)
    .optional(),
  /** Connected over Wi-Fi (shown as a badge; Wi-Fi devices are not linked). */
  wireless: z.boolean().optional(),
  /** Wi-Fi access point transmit power (EIRP, dBm) for the plan coverage; absent = band default. */
  wifiPower: z.number().int().min(1).max(36).optional(),
  /** The type shown for a free object (« Climatisation », « Imprimante 3D »…). */
  customType: z.string().max(40).optional(),
  /** How a router or firewall learns its routes; `routes` details them ("0.0.0.0/0 → 192.168.1.1"). */
  routing: z.enum(["static", "ospf", "bgp", "rip"]).optional(),
  routes: z.string().max(2000).optional(),
  /** An Internet box routes (NAT) or only passes the line on (bridge) to the firewall behind it. */
  boxMode: z.enum(["nat", "bridge"]).optional(),
  /** An Internet box's public address, given by the carrier (its LAN side is not documented). */
  publicIp: z.string().max(45).optional(),
  /** A camera's field of view on floor plans: direction (°, clockwise from the right), angle (°), range (m). */
  cameraDirection: z.number().finite().min(-360).max(720).optional(),
  cameraFov: z.number().finite().min(10).max(360).optional(),
  cameraRange: z.number().finite().min(1).max(100).optional(),
  /** How a Wi-Fi access point or a camera is fixed (absent = ceiling for an access point, wall for a camera). */
  mounting: z.enum(["ceiling", "dropCeiling", "wall", "mast", "desk"]).optional(),
  /** Height above the floor (m), instead of the usual one of its mounting. */
  mountHeight: z.number().min(0.1).max(30).optional(),
  /** Area an access point covers according to its maker (m²); sets the coverage map instead of `wifiPower`. */
  wifiCoverageArea: z.number().finite().min(5).max(5000).optional(),
  /** Depth in millimetres, for the 3D rack view: the cabinet's for a rack, the body's for its equipment. */
  rackDepth: z.number().int().min(20).max(1400).optional(),
  /** Firewalls and routers only; absent, their ip / mask / vlan stand for one interface. */
  interfaces: z.array(interfaceSchema).max(INTERFACES_MAX).optional(),
  /** false: kept in the shared inventory (racks, plans) but not drawn on the diagram. */
  inTopology: z.boolean().optional(),
});
const sideSchema = z.enum(["top", "right", "bottom", "left"]);
/** Link types kept for basic use. */
const linkTypes = [...physicalCableTypes, "VPN site-à-site", "Liaison radio"] as const;
const lineStyles = ["solid", "dashed", "dotted"] as const;
/**
 * Access technology of a cable reaching Internet (optional): fibre ("ftth":
 * any FTTx),
 * ADSL, coaxial cable, 4G / 5G, satellite, dedicated line. Absent: derived from the type.
 */
export const internetAccesses = ["ftth", "xdsl", "cable", "mobile", "satellite", "dedicated"] as const;
const connectionSchema = z.object({
  id: identifier,
  source: identifier,
  target: identifier,
  sourcePort: identifier.optional(),
  targetPort: identifier.optional(),
  sourceSide: sideSchema,
  targetSide: sideSchema,
  type: z.enum(linkTypes),
  label: text,
  provider: text.optional(),
  bandwidth: text.optional(),
  /** Name of the LACP aggregate this cable belongs to. */
  aggregate: z.string().max(40).optional(),
  /** Points the cable must pass through, placed by hand; none means an automatic route. */
  waypoints: z
    .array(z.object({ x: z.number().finite(), y: z.number().finite() }))
    .max(12)
    .optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  width: z.number().min(1).max(6),
  dashed: z.boolean(),
  /** Explicit line style; absent means the link type's default (or `dashed`). */
  lineStyle: z.enum(lineStyles).optional(),
  access: z.enum(internetAccesses).optional(),
  /** A link type named by the person ("MPLS", "CPL"…), on a plain link: shown on the cable when it has no label. */
  customType: z.string().max(40).optional(),
  /** This end stays on its stored side (`sourceSide` / `targetSide`), chosen by dropping it on that connection point. */
  sourceSideFixed: z.boolean().optional(),
  targetSideFixed: z.boolean().optional(),
  /** Set by hand; absent, a link carrying several VLANs of both its ends is a trunk (`linkVlanMode`). */
  vlanMode: z.enum(["trunk", "access"]).optional(),
});
export const physicalLinkSchema = z.object({
  id: identifier,
  sourceDeviceId: identifier,
  sourcePortId: identifier,
  targetDeviceId: identifier,
  targetPortId: identifier,
  cableType: z.enum(physicalCableTypes),
  label: text.default(""),
  /** This end is on the back of a patch panel: the building's cabling, not a patch cord. */
  sourceRear: z.boolean().optional(),
  targetRear: z.boolean().optional(),
});
const pointSchema = z.object({
  x: z.number().finite().min(-100000).max(100000),
  y: z.number().finite().min(-100000).max(100000),
});
export const iconSchema = z.object({
  id: identifier,
  name: text,
  category: text,
  dataUrl: z
    .string()
    .max(3000000)
    .regex(/^data:image\/(png|jpeg|webp);base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
});
/** A VLAN of the project, named once: shown in the diagram legend and the addressing plan. */
const vlanSchema = z.object({
  number: z.number().int().min(1).max(4094),
  name: z.string().max(40),
  /** Its IPv4 network, "192.168.10.0/24"; empty when not given. */
  network: z.string().max(18).default(""),
  description: z.string().max(200).optional(),
  /** Its gateway; absent means the address a router or firewall has in the VLAN (`vlanPlan`). */
  gateway: z.string().max(15).optional(),
  /** The DHCP range given to clients (first and last address). */
  dhcpStart: z.string().max(15).optional(),
  dhcpEnd: z.string().max(15).optional(),
  /** DNS servers of the VLAN, shown on each of its hosts unless a host has its own. */
  dns1: z.string().max(45).optional(),
  dns2: z.string().max(45).optional(),
  /** The Wi-Fi networks it carries, as written ("Invités, Pro"). */
  ssid: z.string().max(200).optional(),
});
/**
 * A line of the addressing plan: its own data, independent of the diagram. An import from the
 * topology copies devices into such lines (`sourceDeviceId`, `sourceInterfaceId` say which, to
 * flag a second import), then each lives its own life.
 */
const addressEntrySchema = z.object({
  id: identifier,
  hostname: z.string().max(160).default(""),
  description: z.string().max(200).default(""),
  /** The kind of host, as written ("Serveur", "Imprimante"…). */
  type: z.string().max(60).default(""),
  /** The device type it was imported as, for its pictogram. */
  deviceType: z.enum(deviceTypes).optional(),
  os: z.string().max(80).optional(),
  ip: z.string().max(15).default(""),
  /** "/24" or "255.255.255.0"; empty when not given. */
  mask: z.string().max(18).default(""),
  /** The VLAN it is in; absent means the VLAN whose network holds its address, if any. */
  vlan: z.number().int().min(1).max(4094).optional(),
  mac: z.string().max(40).default(""),
  location: z.string().max(160).default(""),
  /** Its own DNS servers; absent means its VLAN's. */
  dns1: z.string().max(45).optional(),
  dns2: z.string().max(45).optional(),
  sourceDeviceId: identifier.optional(),
  sourceInterfaceId: identifier.optional(),
});
/** Walls accepted on one floor plan. */
export const PLAN_WALLS_MAX = 2000;
const planWallSchema = z.object({
  x1: z.number().finite().min(0).max(10000),
  y1: z.number().finite().min(0).max(10000),
  x2: z.number().finite().min(0).max(10000),
  y2: z.number().finite().min(0).max(10000),
  thicknessMeters: z.number().finite().min(0.01).max(2).default(0.12),
});
/**
 * A wall outlet drawn on a floor plan: an electrical socket (on a UPS or not) or a network RJ45
 * socket, with its label ("P01", "R01") and how many sockets the block has. It belongs to the
 * plan alone: no device of the inventory, no link to the racks or the topology.
 */
const planOutletSchema = z.object({
  id: identifier,
  kind: z.enum(["power", "network"]),
  /** Its centre, in plan pixels. */
  x: z.number().finite(),
  y: z.number().finite(),
  /** The direction it faces, away from the wall it is fixed on (degrees, clockwise from the right). */
  facing: z.number().finite().min(0).max(360).optional(),
  label: z.string().max(20).default(""),
  /** Sockets in the block: 1 for a single socket, 2 for a double one… */
  count: z.number().int().min(1).max(8).default(1),
  /** An electrical socket fed by a UPS. */
  ups: z.boolean().optional(),
});
export const floorPlanSchema = z
  .object({
    id: identifier,
    name: text,
    building: text,
    siteId: identifier.optional(),
    width: z.number().finite().min(240).max(10000),
    height: z.number().finite().min(160).max(10000),
    pixelsPerMeter: z.number().finite().min(1).max(5000).default(50),
    showDimensions: z.boolean().default(true),
    backgroundType: z.enum(["none", "image", "pdf"]).default("none"),
    backgroundDataUrl: z.string().max(17000000).optional(),
    backgroundPreviewDataUrl: z.string().max(8000000).optional(),
    walls: z.array(planWallSchema).max(PLAN_WALLS_MAX).default([]),
    placements: z.record(identifier, pointSchema).default({}),
    outlets: z.array(planOutletSchema).max(2000).optional(),
  })
  .superRefine((plan, ctx) => {
    if (
      plan.backgroundDataUrl &&
      !/^data:(image\/(png|jpeg);base64,[A-Za-z0-9+/=]+|application\/pdf;base64,[A-Za-z0-9+/=]+)$/.test(plan.backgroundDataUrl)
    )
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Fond de plan invalide.",
      });
    if (plan.backgroundType !== "none" && !plan.backgroundDataUrl)
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Fond de plan manquant.",
      });
    if (plan.backgroundType === "none" && plan.backgroundDataUrl)
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Type de fond invalide.",
      });
    if (
      (plan.backgroundType === "image" && plan.backgroundDataUrl && !/^data:image\/(png|jpeg|webp);base64,/.test(plan.backgroundDataUrl)) ||
      (plan.backgroundType === "pdf" && plan.backgroundDataUrl && !plan.backgroundDataUrl.startsWith("data:application/pdf;"))
    )
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Le format du fond ne correspond pas à son type.",
      });
    if (plan.backgroundPreviewDataUrl && (!plan.backgroundPreviewDataUrl.startsWith("data:image/png;base64,") || plan.backgroundType !== "pdf"))
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Aperçu du fond de plan invalide.",
      });
    for (const wall of plan.walls)
      if (wall.x1 > plan.width || wall.x2 > plan.width || wall.y1 > plan.height || wall.y2 > plan.height) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Un mur dépasse les limites du plan.",
        });
        break;
      }
    if (Object.values(plan.placements).some((point) => point.x > plan.width || point.y > plan.height))
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Un équipement est placé hors du plan.",
      });
  });
export type FloorPlan = z.infer<typeof floorPlanSchema>;
export type PlanOutlet = z.infer<typeof planOutletSchema>;
export const projectSchema = z.object({
  version: z.literal(1),
  id: identifier,
  name: z.string().min(1).max(160),
  updatedAt: text,
  devices: z.array(deviceSchema).max(1000),
  connections: z.array(connectionSchema).max(4000),
  physicalLinks: z.array(physicalLinkSchema).max(4000).default([]),
  vlans: z.array(vlanSchema).max(4094).default([]),
  /** The addressing plan's lines, independent of the diagram (filled by hand or imported from it). */
  addressing: z.array(addressEntrySchema).max(5000).default([]),
  /** Optional title block drawn under PNG/PDF exports; an empty title falls back to the project name. */
  titleBlock: z
    .object({
      enabled: z.boolean().default(false),
      title: text.default(""),
      author: text.default(""),
      version: text.default(""),
      legend: z.boolean().default(true),
    })
    .default({ enabled: false, title: "", author: "", version: "", legend: true }),
  containers: z
    .array(
      z.object({
        id: identifier,
        name: text,
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        // Down to 4 × 4 grid squares.
        width: z.number().min(ZONE_MIN_SIZE).max(10000),
        height: z.number().min(ZONE_MIN_SIZE).max(10000),
        locked: z.boolean().optional(),
        /** Devices standing in the zone follow it when it moves. */
        moveContent: z.boolean().optional(),
      }),
    )
    .max(100),
  icons: z.array(iconSchema).max(100),
  rackPlacements: z
    .record(
      identifier,
      z.object({
        rackId: identifier,
        start: z.number().int().min(1).max(MAX_RACK_UNITS),
        height: z.number().int().min(1).max(MAX_RACK_UNITS),
      }),
    )
    .default({}),
  plans: z.array(floorPlanSchema).max(100).default([]),
  view: z.object({
    positions: z.record(identifier, pointSchema),
    grid: z.boolean(),
    snap: z.boolean(),
    /** Traffic moving along the cables of the diagram, on screen only. */
    animateCables: z.boolean().optional(),
    /** Interface and address at each end of the logical links ("WAN .2"). */
    showInterfaces: z.boolean().optional(),
    /** The legend of the kinds of link, in a corner of the diagram. */
    showLegend: z.boolean().optional(),
    viewport: z.object({
      x: z.number().finite(),
      y: z.number().finite(),
      zoom: z.number().min(0.1).max(4),
    }),
  }),
});
export type Project = z.infer<typeof projectSchema>;
export type RackPlacement = Project["rackPlacements"][string];
export type Device = z.infer<typeof deviceSchema>;
export type Port = z.infer<typeof portSchema>;
export type Vlan = z.infer<typeof vlanSchema>;
export type AddressEntry = z.infer<typeof addressEntrySchema>;
export type Connection = z.infer<typeof connectionSchema>;
export type DeviceService = z.infer<typeof serviceSchema>;
export type DeviceInterface = z.infer<typeof interfaceSchema>;
export type PhysicalLink = z.infer<typeof physicalLinkSchema>;
export type CustomIcon = z.infer<typeof iconSchema>;
export type Point = z.infer<typeof pointSchema>;
export type Side = z.infer<typeof sideSchema>;
