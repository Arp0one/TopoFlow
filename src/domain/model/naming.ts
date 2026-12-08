import { catalog } from "../catalog";
import { type Device, type DeviceType, type Project } from "./schema";
const cleanName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
export function isDefaultDeviceName(d: Device): boolean {
  if (d.autoNamed !== undefined) return d.autoNamed;
  const value = cleanName(d.name);
  const label = cleanName(catalog[d.type].label);
  return value === label || (value.startsWith(label) && /^\d+$/.test(value.slice(label.length)));
}
export function defaultDeviceName(p: Project, type: DeviceType, exclude?: string, localizedBase?: string) {
  const base = localizedBase || catalog[type].label;
  let candidate = base,
    index = 2;
  while (
    p.devices.some(
      (d) =>
        d.id !== exclude && (d.name === candidate || (d.type === type && localizedDeviceName(d, localizedBase || catalog[type].label) === candidate)),
    )
  )
    candidate = `${base} ${index++}`;
  return candidate;
}
export function localizedDeviceName(d: Device, localizedBase: string): string {
  if (!isDefaultDeviceName(d)) return d.name;
  const number = d.name.match(/\s+\d+$/)?.[0] ?? "";
  return `${localizedBase}${number}`;
}
