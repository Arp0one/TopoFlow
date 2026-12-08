import { z } from "zod";
import {
  blankProject,
  deviceSchema,
  floorPlanSchema,
  iconSchema,
  parseProject,
  physicalLinkSchema,
  uid,
  usesIcon,
  type FloorPlan,
  type Project,
} from "../../domain/model";
import { isTopologyDevice, onTopology } from "../../domain/catalog";
import { download, fileName } from "../../shared/lib/download";

type WorkspaceModule = "topology" | "racks" | "plan";
type PlanModuleData = z.infer<typeof planDataSchema>;
type ParsedWorkspaceModule =
  | { module: "plan"; projectName: string; data: PlanModuleData }
  | { module: "topology" | "racks"; projectName: string; data: z.infer<typeof moduleProjectSchema> };
const moduleEnvelopeSchema = z.object({
  format: z.literal("topoflow-module"),
  version: z.literal(1),
  module: z.enum(["topology", "racks", "plan"]),
  projectName: z.string().min(1).max(160),
  data: z.unknown(),
});
const moduleProjectSchema = z.object({
  devices: z.array(deviceSchema).max(1000).default([]),
  connections: z.array(z.unknown()).max(4000).default([]),
  physicalLinks: z.array(physicalLinkSchema).max(4000).default([]),
  containers: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        color: z.string(),
        width: z.number(),
        height: z.number(),
        locked: z.boolean().optional(),
      }),
    )
    .max(100)
    .default([]),
  icons: z.array(iconSchema).max(100).default([]),
  rackPlacements: z.record(z.string(), z.unknown()).default({}),
  positions: z.record(z.string(), z.object({ x: z.number(), y: z.number() })).default({}),
  viewSettings: z
    .object({
      grid: z.boolean(),
      snap: z.boolean(),
      viewport: z.object({ x: z.number(), y: z.number(), zoom: z.number() }),
    })
    .optional(),
});
const planDataSchema = z
  .object({
    plan: floorPlanSchema,
    devices: z.array(deviceSchema).max(1000).default([]),
    rackPlacements: z.record(z.string(), z.unknown()).default({}),
    physicalLinks: z.array(physicalLinkSchema).max(4000).default([]),
    positions: z.record(z.string(), z.object({ x: z.number(), y: z.number() })).default({}),
    icons: z.array(iconSchema).max(100).default([]),
  })
  .superRefine((data, ctx) => {
    const ids = new Set(data.devices.map((device) => device.id));
    if (data.plan.siteId && !data.devices.some((device) => device.id === data.plan.siteId && device.type === "site"))
      ctx.addIssue({ code: "custom", message: "Site associé au plan introuvable." });
    for (const id of Object.keys(data.plan.placements))
      if (!data.devices.some((device) => device.id === id && device.type === "rack"))
        ctx.addIssue({ code: "custom", message: "Une baie associée au plan est absente du fichier." });
    for (const device of data.devices) if (!data.positions[device.id]) ctx.addIssue({ code: "custom", message: "Position d’équipement manquante." });
    if (Object.keys(data.rackPlacements).some((id) => !ids.has(id)))
      ctx.addIssue({ code: "custom", message: "Contenu de baie incomplet dans le fichier." });
  });

function envelope(module: WorkspaceModule, project: Project, data: unknown) {
  return { format: "topoflow-module" as const, version: 1 as const, module, projectName: project.name, data };
}

export function downloadWorkspaceModule(project: Project, module: WorkspaceModule, targetId?: string) {
  let data: unknown;
  let label: string;
  if (module === "topology") {
    const devices = project.devices.filter(onTopology);
    const ids = new Set(devices.map((device) => device.id));
    const containerIds = new Set(project.containers.map((container) => container.id));
    data = {
      devices,
      connections: project.connections.filter((link) => ids.has(link.source) && ids.has(link.target)),
      physicalLinks: [],
      containers: project.containers,
      icons: project.icons.filter((icon) => devices.some((device) => usesIcon(device, icon.id))),
      rackPlacements: {},
      positions: Object.fromEntries(Object.entries(project.view.positions).filter(([id]) => ids.has(id) || containerIds.has(id))),
      viewSettings: { grid: project.view.grid, snap: project.view.snap, viewport: project.view.viewport },
    };
    label = "topologie";
  } else if (module === "racks") {
    const selectedRackIds = targetId
      ? new Set([targetId])
      : new Set(project.devices.filter((device) => device.type === "rack").map((device) => device.id));
    const memberIds = new Set([
      ...selectedRackIds,
      ...Object.entries(project.rackPlacements)
        .filter(([, placement]) => selectedRackIds.has(placement.rackId))
        .map(([id]) => id),
    ]);
    const devices = project.devices.filter((device) => memberIds.has(device.id));
    data = {
      devices,
      connections: [],
      physicalLinks: project.physicalLinks.filter((link) => memberIds.has(link.sourceDeviceId) && memberIds.has(link.targetDeviceId)),
      containers: [],
      icons: project.icons.filter((icon) => devices.some((device) => usesIcon(device, icon.id))),
      rackPlacements: Object.fromEntries(Object.entries(project.rackPlacements).filter(([id]) => memberIds.has(id))),
      positions: Object.fromEntries(Object.entries(project.view.positions).filter(([id]) => memberIds.has(id))),
      viewSettings: { grid: project.view.grid, snap: project.view.snap, viewport: project.view.viewport },
    };
    label = targetId ? fileName(project.devices.find((device) => device.id === targetId)?.name || "baie") : "baies";
  } else {
    const plan = project.plans.find((item) => item.id === targetId) ?? project.plans[0];
    if (!plan) throw Error("Aucun plan à exporter.");
    const rackIds = new Set(Object.keys(plan.placements));
    const memberIds = new Set([
      ...rackIds,
      ...Object.entries(project.rackPlacements)
        .filter(([, placement]) => rackIds.has(placement.rackId))
        .map(([id]) => id),
      ...(plan.siteId ? [plan.siteId] : []),
    ]);
    const devices = project.devices.filter((device) => memberIds.has(device.id));
    data = {
      plan,
      devices,
      rackPlacements: Object.fromEntries(Object.entries(project.rackPlacements).filter(([id]) => memberIds.has(id))),
      physicalLinks: project.physicalLinks.filter((link) => memberIds.has(link.sourceDeviceId) && memberIds.has(link.targetDeviceId)),
      positions: Object.fromEntries(Object.entries(project.view.positions).filter(([id]) => memberIds.has(id))),
      icons: project.icons.filter((icon) => devices.some((device) => usesIcon(device, icon.id))),
    };
    label = fileName(plan.name);
  }
  const payload = envelope(module, project, data);
  download(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `${fileName(project.name)}-${label}.topoflow.json`);
}

export function parseWorkspaceModule(input: unknown, expectedModule: "plan"): Extract<ParsedWorkspaceModule, { module: "plan" }>;
export function parseWorkspaceModule(input: unknown, expectedModule?: WorkspaceModule): ParsedWorkspaceModule;
export function parseWorkspaceModule(input: unknown, expectedModule?: WorkspaceModule): ParsedWorkspaceModule {
  const envelopeValue = moduleEnvelopeSchema.parse(input);
  if (expectedModule && envelopeValue.module !== expectedModule) throw Error("Ce fichier JSON n’est pas un export du module attendu.");
  if (envelopeValue.module === "plan") {
    const data = planDataSchema.parse(envelopeValue.data);
    parseProject({
      ...blankProject(envelopeValue.projectName),
      devices: data.devices,
      physicalLinks: data.physicalLinks,
      icons: data.icons,
      rackPlacements: data.rackPlacements,
      plans: [data.plan],
      view: { ...blankProject().view, positions: data.positions },
    });
    return { ...envelopeValue, module: "plan", data };
  }
  const data = moduleProjectSchema.parse(envelopeValue.data);
  const candidate = {
    ...blankProject(envelopeValue.projectName),
    devices: data.devices,
    connections: data.connections,
    physicalLinks: data.physicalLinks,
    containers: data.containers,
    icons: data.icons,
    rackPlacements: data.rackPlacements,
    view: { ...blankProject().view, ...data.viewSettings, positions: data.positions },
  };
  parseProject(candidate);
  if (envelopeValue.module === "topology" && data.devices.some((device) => !isTopologyDevice(device.type)))
    throw Error("L’export Topologie contient un équipement non topologique.");
  if (envelopeValue.module === "racks" && data.devices.some((device) => device.type !== "rack" && !data.rackPlacements[device.id]))
    throw Error("L’export Baies contient un équipement sans baie associée.");
  return { ...envelopeValue, module: envelopeValue.module, data } as ParsedWorkspaceModule;
}

export function importPlanModule(project: Project, input: unknown): { project: Project; planId: string } {
  const parsed = parseWorkspaceModule(input, "plan");
  const data = planDataSchema.parse(parsed.data);
  const idMap = new Map<string, string>();
  const iconIdMap = new Map<string, string>();
  const devices = [...project.devices];
  const icons = [...project.icons];
  for (const icon of data.icons) {
    const existing = icons.find((item) => item.id === icon.id);
    if (!existing || JSON.stringify(existing) === JSON.stringify(icon)) {
      iconIdMap.set(icon.id, icon.id);
      if (!existing) icons.push(icon);
    } else {
      const id = uid();
      iconIdMap.set(icon.id, id);
      icons.push({ ...icon, id });
    }
  }
  for (const importedDevice of data.devices) {
    const existing = devices.find((item) => item.id === importedDevice.id);
    if (existing) {
      if (
        JSON.stringify(existing) === JSON.stringify(importedDevice) &&
        (!importedDevice.iconId || iconIdMap.get(importedDevice.iconId) === existing.iconId)
      )
        idMap.set(importedDevice.id, existing.id);
      else {
        const id = uid();
        idMap.set(importedDevice.id, id);
        devices.push({
          ...importedDevice,
          id,
          ...(importedDevice.iconId ? { iconId: iconIdMap.get(importedDevice.iconId) ?? importedDevice.iconId } : {}),
          ...(importedDevice.hostId ? { hostId: idMap.get(importedDevice.hostId) ?? importedDevice.hostId } : {}),
        });
      }
    } else {
      idMap.set(importedDevice.id, importedDevice.id);
      devices.push({
        ...importedDevice,
        ...(importedDevice.iconId ? { iconId: iconIdMap.get(importedDevice.iconId) ?? importedDevice.iconId } : {}),
      });
    }
  }
  const rackPlacements = Object.fromEntries(
    Object.entries(data.rackPlacements).map(([id, placement]) => [
      idMap.get(id) ?? id,
      {
        ...(placement as Project["rackPlacements"][string]),
        rackId: idMap.get((placement as Project["rackPlacements"][string]).rackId) ?? (placement as Project["rackPlacements"][string]).rackId,
      },
    ]),
  );
  const plan: FloorPlan = {
    ...data.plan,
    id: uid(),
    name: project.plans.some((item) => item.name === data.plan.name) ? `${data.plan.name} (importé ${project.plans.length + 1})` : data.plan.name,
    siteId: data.plan.siteId ? (idMap.get(data.plan.siteId) ?? data.plan.siteId) : undefined,
    placements: Object.fromEntries(Object.entries(data.plan.placements).map(([id, point]) => [idMap.get(id) ?? id, point])),
  };
  const physicalLinks = data.physicalLinks.flatMap((link) => {
    const sourceDeviceId = idMap.get(link.sourceDeviceId) ?? link.sourceDeviceId;
    const targetDeviceId = idMap.get(link.targetDeviceId) ?? link.targetDeviceId;
    if (
      project.physicalLinks.some(
        (existing) =>
          existing.sourceDeviceId === sourceDeviceId &&
          existing.sourcePortId === link.sourcePortId &&
          existing.targetDeviceId === targetDeviceId &&
          existing.targetPortId === link.targetPortId &&
          !!existing.sourceRear === !!link.sourceRear &&
          !!existing.targetRear === !!link.targetRear &&
          existing.cableType === link.cableType &&
          existing.label === link.label,
      )
    )
      return [];
    return [
      {
        ...link,
        id: project.physicalLinks.some((existing) => existing.id === link.id) ? uid() : link.id,
        sourceDeviceId,
        targetDeviceId,
      },
    ];
  });
  const imported = parseProject({
    ...project,
    devices,
    physicalLinks: [...project.physicalLinks, ...physicalLinks],
    rackPlacements: { ...project.rackPlacements, ...rackPlacements },
    icons,
    plans: [...project.plans, plan],
    view: {
      ...project.view,
      positions: Object.fromEntries([
        ...Object.entries(project.view.positions),
        ...data.devices
          .filter((device) => !project.view.positions[idMap.get(device.id) ?? device.id])
          .map((device) => [idMap.get(device.id) ?? device.id, data.positions[device.id]]),
      ]),
    },
  });
  return { project: imported, planId: plan.id };
}

export function workspaceModuleProject(input: unknown): Project {
  const parsed = parseWorkspaceModule(input);
  const suffix = { topology: "Topologie", racks: "Baies", plan: "Plans" }[parsed.module];
  const project = blankProject(`${parsed.projectName} · ${suffix}`);
  if (parsed.module === "plan") return importPlanModule(project, input).project;
  return parseProject({
    ...project,
    devices: parsed.data.devices,
    connections: parsed.module === "topology" ? (parsed.data.connections as Project["connections"]) : [],
    physicalLinks: parsed.data.physicalLinks,
    containers: parsed.data.containers,
    icons: parsed.data.icons,
    rackPlacements: parsed.data.rackPlacements,
    view: { ...project.view, ...parsed.data.viewSettings, positions: parsed.data.positions },
  });
}
