/** Bundled logos are stored on devices as a reference ("default:<key>") instead of being copied into project.icons. */
export const DEFAULT_ICON_PREFIX = "default:";
export const isDefaultIconId = (id: string) => id.startsWith(DEFAULT_ICON_PREFIX);

/** A logo is in use when a device shows it or one of its services does. */
export const usesIcon = (device: { iconId?: string; services?: { iconId?: string }[] }, iconId: string) =>
  device.iconId === iconId || !!device.services?.some((service) => service.iconId === iconId);
