import { fitRackHeights, validateRacks } from "../racks";
import { normalizeLayout } from "../layout";
import { validatePhysicalLinks } from "../physicalLinks";
import { projectSchema, type FloorPlan, type Project } from "./schema";
import { isDefaultIconId } from "./icons";
/** Combined length of every plan background (data URLs), checked on load and when adding one. */
export const PLAN_BACKGROUNDS_MAX = 24000000;
export const planBackgroundsSize = (plans: Pick<FloorPlan, "backgroundDataUrl" | "backgroundPreviewDataUrl">[]) =>
  plans.reduce((size, plan) => size + (plan.backgroundDataUrl?.length ?? 0) + (plan.backgroundPreviewDataUrl?.length ?? 0), 0);

export function parseProject(input: unknown): Project {
  const p = projectSchema.parse(input);
  const ids = [...p.devices.map((d) => d.id), ...p.containers.map((c) => c.id)];
  if (
    new Set(ids).size !== ids.length ||
    new Set(p.connections.map((c) => c.id)).size !== p.connections.length ||
    new Set(p.physicalLinks.map((c) => c.id)).size !== p.physicalLinks.length ||
    new Set(p.icons.map((i) => i.id)).size !== p.icons.length
  )
    throw Error("Identifiants dupliqués.");
  for (const id of ids) if (!p.view.positions[id]) throw Error("Position manquante.");
  for (const [deviceId, placement] of Object.entries(p.rackPlacements)) {
    if (!p.devices.some((device) => device.id === deviceId)) throw Error("Équipement de baie introuvable.");
    if (!p.devices.some((device) => device.id === placement.rackId && device.type === "rack")) throw Error("Baie de rattachement introuvable.");
  }
  for (const floor of p.plans) {
    if (floor.siteId && !p.devices.some((d) => d.id === floor.siteId && d.type === "site")) throw Error("Site du plan introuvable.");
    for (const deviceId of Object.keys(floor.placements))
      if (!p.devices.some((d) => d.id === deviceId)) throw Error("Équipement du plan introuvable.");
  }
  if (new Set(p.plans.map((floor) => floor.id)).size !== p.plans.length) throw Error("Identifiants de plans dupliqués.");
  if (new Set(p.vlans.map((vlan) => vlan.number)).size !== p.vlans.length) throw Error("VLAN en double.");
  if (planBackgroundsSize(p.plans) > PLAN_BACKGROUNDS_MAX) throw Error("Les fonds des plans dépassent la taille autorisée.");
  for (const d of p.devices) {
    if (d.siteId && (d.type === "site" || !p.devices.some((site) => site.type === "site" && site.id === d.siteId)))
      throw Error("Site de rattachement introuvable ou invalide.");
    if (new Set(d.ports.map((x) => x.id)).size !== d.ports.length) throw Error("Ports dupliqués.");
    const interfaces = d.interfaces ?? [];
    if (new Set(interfaces.map((x) => x.id)).size !== interfaces.length) throw Error("Interfaces dupliquées.");
    const services = d.services ?? [];
    if (new Set(services.map((x) => x.id)).size !== services.length) throw Error("Services dupliqués.");
    if (services.some((service) => service.iconId && !isDefaultIconId(service.iconId) && !p.icons.some((i) => i.id === service.iconId)))
      throw Error("Logo introuvable.");
    if (d.iconId && !isDefaultIconId(d.iconId) && !p.icons.some((i) => i.id === d.iconId)) throw Error("Logo introuvable.");
    if (d.hostId && !p.devices.some((h) => h.id === d.hostId && h.type === "hypervisor" && h.id !== d.id)) throw Error("Hyperviseur introuvable.");
  }
  for (const c of p.connections) {
    const a = p.devices.find((d) => d.id === c.source),
      b = p.devices.find((d) => d.id === c.target);
    if (!a || !b || a.id === b.id) throw Error("Connexion invalide.");
    if ((c.sourcePort && !a.ports.some((x) => x.id === c.sourcePort)) || (c.targetPort && !b.ports.some((x) => x.id === c.targetPort)))
      throw Error("Port de connexion introuvable.");
  }
  validatePhysicalLinks(p);
  validateRacks(p);
  // Mounted devices grow to their readable minimum height when free units allow it.
  return normalizeLayout(fitRackHeights(p));
}

/**
 * Device ids listed more than once under "rackPlacements" in raw JSON text. JSON.parse silently
 * keeps the last entry, so a hand-edited file placing one device in two racks would otherwise be
 * corrected without a word: the import reports these ids.
 */
export function duplicateRackPlacementIds(text: string): string[] {
  const head = /"rackPlacements"\s*:\s*\{/.exec(text);
  if (!head) return [];
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  let depth = 1;
  for (let index = head.index + head[0].length; index < text.length && depth > 0; index++) {
    const char = text[index];
    if (char === "{" || char === "[") depth++;
    else if (char === "}" || char === "]") depth--;
    else if (char === '"') {
      let end = index + 1;
      while (end < text.length && text[end] !== '"') end += text[end] === "\\" ? 2 : 1;
      if (depth === 1 && /^\s*:/.test(text.slice(end + 1, end + 40))) {
        const key = JSON.parse(text.slice(index, end + 1)) as string;
        if (seen.has(key)) duplicates.add(key);
        seen.add(key);
      }
      index = end;
    }
  }
  return [...duplicates];
}
