import { catalog } from "./catalog";
import { GRID_SIZE } from "./layout";
import { deviceSchema, makeDevice, type Device, type DeviceType, type Project } from "./model";

/** What the import can fill in on a device. */
type Field = "name" | "type" | "ip" | "mask" | "vlan" | "mac" | "serial" | "manufacturer" | "model" | "site" | "location" | "notes";
export type InventoryRow = Partial<Record<Field, string>> & { name: string; deviceType: DeviceType };
export type InventoryPreview = { rows: InventoryRow[]; skipped: { line: number; reason: string }[] };

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Column titles understood, in French and in English. */
const headers: Record<string, Field> = {
  nom: "name",
  name: "name",
  equipement: "name",
  device: "name",
  hostname: "name",
  type: "type",
  ip: "ip",
  adresseip: "ip",
  ipaddress: "ip",
  address: "ip",
  masque: "mask",
  mask: "mask",
  netmask: "mask",
  vlan: "vlan",
  mac: "mac",
  adressemac: "mac",
  macaddress: "mac",
  serie: "serial",
  numerodeserie: "serial",
  serial: "serial",
  serialnumber: "serial",
  fabricant: "manufacturer",
  manufacturer: "manufacturer",
  marque: "manufacturer",
  brand: "manufacturer",
  vendor: "manufacturer",
  modele: "model",
  model: "model",
  site: "site",
  emplacement: "location",
  location: "location",
  notes: "notes",
  note: "notes",
  commentaire: "notes",
};

/** The device type from what a file says: its code, its French name, or a free object. */
function typeOf(text: string | undefined): { deviceType: DeviceType; customType?: string } {
  const wanted = normalize(text ?? "");
  const match = (Object.keys(catalog) as DeviceType[]).find((type) => wanted === normalize(type) || wanted === normalize(catalog[type].label));
  if (match) return { deviceType: match };
  return text?.trim() ? { deviceType: "custom", customType: text.trim().slice(0, 40) } : { deviceType: "server" };
}

/** Lines and cells of a CSV file: comma, semicolon or tab, with quoted cells. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const separator = [";", "\t", ","].find((candidate) => firstLine.includes(candidate)) ?? ",";
  const lines: string[][] = [];
  let line: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < clean.length; index++) {
    const char = clean[index];
    if (quoted) {
      if (char === '"' && clean[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === separator) {
      line.push(cell);
      cell = "";
    } else if (char === "\n") {
      lines.push([...line, cell.replace(/\r$/, "")]);
      line = [];
      cell = "";
    } else cell += char;
  }
  if (cell || line.length) lines.push([...line, cell]);
  return lines;
}

/** Whether a line stays within what a project accepts: one line must not make the whole import fail. */
function fits({ type: _type, site, ...fields }: Partial<Record<Field, string>>) {
  const name = fields.name ?? "";
  return deviceSchema.safeParse({ ...makeDevice("server", name), ...fields }).success && deviceSchema.shape.name.safeParse(site ?? "").success;
}

/** What a file would add, without changing anything: lines kept, and lines skipped with why. */
export function previewInventory(project: Project, text: string): InventoryPreview {
  const [titles, ...lines] = parseCsv(text);
  const columns = (titles ?? []).map((title) => headers[normalize(title)]);
  const rows: InventoryRow[] = [];
  const skipped: InventoryPreview["skipped"] = [];
  const taken = new Set(project.devices.map((device) => device.name.toLowerCase()));
  lines.forEach((cells, index) => {
    if (cells.every((cell) => !cell.trim())) return;
    const values: Partial<Record<Field, string>> = {};
    columns.forEach((field, column) => {
      if (field && cells[column]?.trim()) values[field] = cells[column].trim();
    });
    const line = index + 2;
    if (!values.name) skipped.push({ line, reason: "Nom manquant" });
    else if (taken.has(values.name.toLowerCase())) skipped.push({ line, reason: "Équipement déjà présent" });
    else if (!fits(values)) skipped.push({ line, reason: "Texte trop long" });
    else {
      taken.add(values.name.toLowerCase());
      rows.push({ ...values, name: values.name, ...typeOf(values.type) });
    }
  });
  return { rows, skipped };
}

/** Columns of cards when devices are laid out in a free area. */
const ROW_LENGTH = 6;
const CELL = { width: GRID_SIZE * 10, height: GRID_SIZE * 6 };

/** Adds the rows under the diagram, and the sites they name. */
export function applyInventory(project: Project, rows: InventoryRow[]): Project {
  const positions = { ...project.view.positions };
  const bottom = Math.max(0, ...Object.values(positions).map((point) => point.y));
  const devices: Device[] = [...project.devices];
  let placed = 0;
  const place = (device: Device) => {
    positions[device.id] = {
      x: (placed % ROW_LENGTH) * CELL.width,
      y: bottom + CELL.height * (1 + Math.floor(placed / ROW_LENGTH)),
    };
    placed++;
    devices.push(device);
  };
  const siteId = (name: string) => {
    const existing = devices.find((device) => device.type === "site" && device.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing.id;
    const site = makeDevice("site", name);
    place(site);
    return site.id;
  };
  for (const { name, deviceType, type: _type, site, customType, ...fields } of rows as (InventoryRow & { customType?: string })[]) {
    // A site cannot belong to another one.
    place({ ...makeDevice(deviceType, name), ...fields, customType, siteId: site && deviceType !== "site" ? siteId(site) : undefined });
  }
  return { ...project, devices, view: { ...project.view, positions } };
}
