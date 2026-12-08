import { daysUntil } from "./domains";
import type { Device } from "./model";

/** A warranty or support end shows a warning this many days before it comes. */
const LIFECYCLE_WARNING_DAYS = 90;

/** Where a device stands, shown on its card. Absent means in service. */
export const deviceStatusLabels = {
  active: "En service",
  planned: "Prévu",
  retiring: "À retirer",
} as const;
export type DeviceStatus = keyof typeof deviceStatusLabels;

/**
 * The nearest end of warranty or support that needs attention, or undefined. "soon" within
 * LIFECYCLE_WARNING_DAYS, "expired" once the date has passed.
 */
export function lifecycleAlert(d: Pick<Device, "warrantyEnd" | "supportEnd">, today = new Date()) {
  const ends = [
    { kind: "warranty" as const, date: d.warrantyEnd },
    { kind: "support" as const, date: d.supportEnd },
  ].flatMap(({ kind, date }) => (date ? [{ kind, date, days: daysUntil(date, today) }] : []));
  const nearest = ends.sort((a, b) => a.days - b.days)[0];
  if (!nearest || nearest.days > LIFECYCLE_WARNING_DAYS) return undefined;
  return { ...nearest, state: nearest.days < 0 ? ("expired" as const) : ("soon" as const) };
}
