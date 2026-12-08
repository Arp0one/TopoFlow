import { portPresets } from "../portPresets";
import { type CustomIcon, type Device, type DeviceType, type Port, type Project } from "./schema";
export const uid = () => crypto.randomUUID();
export const makePort = (name: string): Port => ({
  id: uid(),
  name,
  type: "RJ45",
  state: "Libre",
  vlan: "",
  comment: "",
});
/**
 * Size of a full diagram card: 8 × 4 squares of the 32-unit grid. A new card is 8 squares wide
 * and its height follows its content (`autoHeight`, 2 to 4 squares); `dimensions` falls back on 210 × 88
 * for a device without a stored size.
 */
export const DEFAULT_DEVICE_SIZE = { width: 256, height: 128 } as const;
/** Racks and patch panels have no card; a hypervisor's size follows its VMs. */
const ownSize = (type: DeviceType) => type === "rack" || type === "patch" || type === "hypervisor";

export function makeDevice(type: DeviceType, name: string): Device {
  return {
    id: uid(),
    type,
    name,
    // The Internet cloud keeps the full 2:1 size its outline is drawn for.
    ...(ownSize(type) ? {} : type === "cloud" ? DEFAULT_DEVICE_SIZE : { width: DEFAULT_DEVICE_SIZE.width, autoHeight: true }),
    locked: false,
    description: "",
    manufacturer: "",
    model: "",
    serial: "",
    location: "",
    ip: "",
    mask: "",
    mac: "",
    vlan: "",
    notes: "",
    adminUrl: "",
    extra: "",
    // Realistic default port count per type (see portPresets). Ports are known by their number:
    // the name is an optional label.
    ports: Array.from({ length: portPresets[type].default }, () => makePort("")),
  };
}
export function blankProject(name = "nouveau-projet", icons: CustomIcon[] = []): Project {
  return {
    version: 1,
    id: uid(),
    name,
    updatedAt: new Date().toISOString(),
    devices: [],
    connections: [],
    physicalLinks: [],
    vlans: [],
    addressing: [],
    titleBlock: { enabled: false, title: "", author: "", version: "", legend: true },
    containers: [],
    icons,
    rackPlacements: {},
    plans: [],
    view: {
      positions: {},
      grid: true,
      snap: true,
      viewport: { x: 0, y: 0, zoom: 0.75 },
    },
  };
}
/** Import is transactional: reject dangling references and duplicate IDs before replacing a project. */
