import { DEFAULT_ICON_PREFIX, isDefaultIconId, usesIcon, type CustomIcon, type Project } from "../../domain/model";
import { importIcon } from "./images";

/**
 * Files live in public/logos/brands/ (SVG unless a file name is given). Projects store the key: a
 * device whose key is no longer listed simply falls back to its type icon (resolveIcon → undefined).
 */
const entries: [key: string, name: string, file?: string][] = [
  ["chatgpt", "ChatGPT", "chatgpt.png"],
  ["claude", "Claude", "claude.png"],
  ["copilot", "Copilot", "copilot.png"],
  ["deepseek", "DeepSeek", "deepseek.png"],
  ["docker", "Docker", "docker.png"],
  ["docmost", "Docmost", "docmost.png"],
  ["free", "Free", "free.png"],
  ["hp", "HP", "hp.png"],
  ["infomaniak", "Infomaniak", "infomaniak.png"],
  ["mistral", "Mistral AI", "mistral.png"],
  ["netgear", "Netgear", "netgear.png"],
  ["nextcloud", "Nextcloud", "nextcloud.png"],
  ["nginx-proxy-manager", "Nginx Proxy Manager", "nginx-proxy-manager.png"],
  ["openvpn", "OpenVPN", "openvpn.png"],
  ["orange", "Orange", "orange.png"],
  ["proxmox", "Proxmox", "proxmox.png"],
  ["raspberry-pi", "Raspberry Pi", "raspberry-pi.png"],
  ["topoflow", "TopoFlow", "topoflow.png"],
  ["truenas", "TrueNAS", "truenas.png"],
  ["tuta", "Tuta", "tuta.png"],
  ["ubiquiti", "Ubiquiti", "ubiquiti.png"],
  ["vaultwarden", "Vaultwarden", "vaultwarden.png"],
  ["wireguard", "WireGuard", "wireguard.png"],
];

/** Same shape as project logos; `dataUrl` holds the bundled file URL here. */
export const defaultLogos: CustomIcon[] = entries.map(([key, name, file]) => ({
  id: DEFAULT_ICON_PREFIX + key,
  name,
  category: "TopoFlow",
  dataUrl: `/logos/brands/${file ?? `${key}.svg`}`,
}));

/** Project logos win, so exports can substitute inlined copies of the bundled files. */
export function resolveIcon(project: Project, iconId?: string) {
  if (!iconId) return undefined;
  return project.icons.find((icon) => icon.id === iconId) ?? (isDefaultIconId(iconId) ? defaultLogos.find((icon) => icon.id === iconId) : undefined);
}

/** Standalone SVG/PNG/PDF exports cannot load site URLs, so used bundled logos are rasterized into the export copy only. */
export async function withInlinedDefaultLogos(project: Project): Promise<Project> {
  const used = defaultLogos.filter(
    (logo) => !project.icons.some((icon) => icon.id === logo.id) && project.devices.some((device) => usesIcon(device, logo.id)),
  );
  if (!used.length) return project;
  const inlined = await Promise.all(
    used.map(async (logo) => {
      try {
        const response = await fetch(logo.dataUrl);
        if (!response.ok) return undefined;
        const blob = await response.blob();
        const image = await importIcon(new File([blob], logo.name, { type: blob.type }));
        return { ...logo, dataUrl: image.dataUrl };
      } catch {
        return undefined;
      }
    }),
  );
  return {
    ...project,
    icons: [...project.icons, ...inlined.filter((icon): icon is CustomIcon => !!icon)],
  };
}

const normalizeName = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
/** Usual spellings of a brand that differ from its logo's name or key. */
const brandAliases: Record<string, string> = {
  unifi: "ubiquiti",
  ui: "ubiquiti",
  raspberry: "raspberrypi",
  hewlettpackard: "hp",
  hpe: "hp",
  hpinc: "hp",
  mistralai: "mistral",
  freebox: "free",
  freetelecom: "free",
  netgearinc: "netgear",
  proxmoxve: "proxmox",
};
/**
 * Logo matching a manufacturer, operator or provider name ("Netgear", "unifi", "Mistral"…): an
 * imported logo of the project named so, else a bundled one (by name, key or usual alias).
 */
export function logoForBrand(project: Project, brand: string): CustomIcon | undefined {
  const wanted = normalizeName(brand);
  if (!wanted) return undefined;
  const target = brandAliases[wanted] ?? wanted;
  const matches = (icon: CustomIcon) => {
    const key = isDefaultIconId(icon.id) ? normalizeName(icon.id.slice(DEFAULT_ICON_PREFIX.length)) : "";
    return [normalizeName(icon.name), key].some((name) => name && (name === wanted || name === target));
  };
  return project.icons.find(matches) ?? defaultLogos.find(matches);
}
/**
 * Logo following a device's manufacturer (or operator): set when the device has no logo or still
 * shows the one found for the previous name; a logo chosen by hand is kept.
 */
export function brandLogoPatch(project: Project, device: { iconId?: string; manufacturer: string }, brand: string) {
  if (device.iconId && device.iconId !== logoForBrand(project, device.manufacturer)?.id) return {};
  return { iconId: logoForBrand(project, brand)?.id };
}

/**
 * For a JSON export: an imported logo that copies a bundled one (same name or key, e.g. an
 * imported "proxmox") is replaced by a reference to the bundled logo, on devices and services,
 * so the file carries only the user's own logos.
 */
export function withBundledLogoReferences(project: Project): Project {
  const bundled = new Map<string, string>();
  for (const icon of project.icons) {
    const match = logoForBrand({ ...project, icons: [] }, icon.name);
    if (match) bundled.set(icon.id, match.id);
  }
  if (!bundled.size) return project;
  const swap = (id?: string) => (id && bundled.get(id)) || id;
  return {
    ...project,
    icons: project.icons.filter((icon) => !bundled.has(icon.id)),
    devices: project.devices.map((device) => ({
      ...device,
      iconId: swap(device.iconId),
      ...(device.services ? { services: device.services.map((service) => ({ ...service, iconId: swap(service.iconId) })) } : {}),
    })),
  };
}
