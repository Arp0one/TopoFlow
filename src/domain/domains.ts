import type { Device } from "./model";

/** A domain shows a warning this many days before it expires. */
const DOMAIN_EXPIRY_WARNING_DAYS = 30;

/** Whole days from `today` to a "YYYY-MM-DD" date, negative once it has passed. */
export function daysUntil(date: string, today = new Date()) {
  const [year, month, day] = date.split("-").map(Number);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((new Date(year, month - 1, day).getTime() - start.getTime()) / 86400000);
}

/**
 * Expiry of a domain name: "soon" within DOMAIN_EXPIRY_WARNING_DAYS, "expired" once the date
 * has passed. Undefined when no date is set.
 */
export function domainExpiry(d: Pick<Device, "type" | "expires">, today = new Date()) {
  if (d.type !== "domain" || !d.expires) return undefined;
  const days = daysUntil(d.expires, today);
  const [year, month, day] = d.expires.split("-").map(Number);
  const end = new Date(year, month - 1, day);
  return {
    date: end,
    days,
    state: days < 0 ? ("expired" as const) : days <= DOMAIN_EXPIRY_WARNING_DAYS ? ("soon" as const) : ("ok" as const),
  };
}
