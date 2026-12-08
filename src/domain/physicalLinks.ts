import { physicalCableTypes } from "./cables";
import { makePort, uid, type Device, type PhysicalLink, type Port, type Project } from "./model";
import { portKinds } from "./ports";

export function supportsPhysicalCable(port: Port, cableType: PhysicalLink["cableType"]) {
  if (port.type === "Virtuel") return false;
  const { family } = portKinds[port.type];
  if (cableType === "RJ45 cuivre") return family === "copper";
  if (cableType === "SAS cuivre") return family === "sas";
  return family === "optic";
}

/** Physical patch cords are separate from logical topology connections. */
export function validatePhysicalLinks(project: Project) {
  const linkIds = new Set<string>();
  const occupied = new Set<string>();
  for (const link of project.physicalLinks) {
    if (linkIds.has(link.id)) throw Error("Identifiants dupliqués.");
    linkIds.add(link.id);
    const source = project.devices.find((device) => device.id === link.sourceDeviceId);
    const target = project.devices.find((device) => device.id === link.targetDeviceId);
    if (!source || !target || source.id === target.id) throw Error("Liaison physique invalide.");
    const sourcePort = source.ports.find((port) => port.id === link.sourcePortId);
    const targetPort = target.ports.find((port) => port.id === link.targetPortId);
    if (!sourcePort || !targetPort) throw Error("Port de liaison physique introuvable.");
    if (
      source.type === "vm" ||
      target.type === "vm" ||
      !supportsPhysicalCable(sourcePort, link.cableType) ||
      !supportsPhysicalCable(targetPort, link.cableType)
    )
      throw Error("Type de câble incompatible avec les ports sélectionnés.");
    if ((link.sourceRear && source.type !== "patch") || (link.targetRear && target.type !== "patch")) throw Error("Liaison physique invalide.");
    // A patch panel port has two sides, each taking its own cable.
    const endpoints = [
      JSON.stringify([link.sourceDeviceId, link.sourcePortId, !!link.sourceRear]),
      JSON.stringify([link.targetDeviceId, link.targetPortId, !!link.targetRear]),
    ];
    if (endpoints.some((endpoint) => occupied.has(endpoint))) throw Error("Un port ne peut être raccordé qu’à un seul câble physique.");
    endpoints.forEach((endpoint) => occupied.add(endpoint));
  }
}

/** One port of one device, as clicked on a rack face. */
export type PortRef = { deviceId: string; portId: string };

/** The device and port a reference points to (either may be missing). */
export function findPort(p: Project, ref: PortRef) {
  const device = p.devices.find((item) => item.id === ref.deviceId);
  return { device, port: device?.ports.find((item) => item.id === ref.portId) };
}

/** The cable plugged into a port, on its front unless `rear` is set (only patch panels have one). */
export function linkOnPort(p: Project, ref: PortRef, rear = false) {
  return p.physicalLinks.find(
    (link) =>
      (link.sourceDeviceId === ref.deviceId && link.sourcePortId === ref.portId && !!link.sourceRear === rear) ||
      (link.targetDeviceId === ref.deviceId && link.targetPortId === ref.portId && !!link.targetRear === rear),
  );
}

/**
 * The side of a patch panel port for a new cable to `otherId`: the back for what is outside a rack
 * or another panel (the building's cabling), the front otherwise, and whichever is left when that
 * one is taken. Undefined when both sides are. A device other than a panel only has a front.
 */
export function panelSide(p: Project, ref: PortRef, otherId: string): boolean | undefined {
  const device = p.devices.find((item) => item.id === ref.deviceId);
  if (device?.type !== "patch") return linkOnPort(p, ref) ? undefined : false;
  const other = p.devices.find((item) => item.id === otherId);
  const rear = other?.type === "patch" || !p.rackPlacements[otherId];
  if (!linkOnPort(p, ref, rear)) return rear;
  return linkOnPort(p, ref, !rear) ? undefined : !rear;
}

/** Where a cable leads, patch panels crossed from one side to the other: each port reached, in order. */
export function followCable(p: Project, start: PortRef, rear = false): PortRef[] {
  const reached: PortRef[] = [];
  let at = start;
  let side = rear;
  while (reached.length < p.physicalLinks.length) {
    const link = linkOnPort(p, at, side);
    if (!link) break;
    const fromSource = link.sourceDeviceId === at.deviceId && link.sourcePortId === at.portId && !!link.sourceRear === side;
    const next = fromSource
      ? { deviceId: link.targetDeviceId, portId: link.targetPortId, rear: !!link.targetRear }
      : { deviceId: link.sourceDeviceId, portId: link.sourcePortId, rear: !!link.sourceRear };
    at = { deviceId: next.deviceId, portId: next.portId };
    reached.push(at);
    if (p.devices.find((device) => device.id === at.deviceId)?.type !== "patch") break;
    side = !next.rear;
  }
  return reached;
}

/** Whether cables join two devices, directly or through patch panels. */
export const cabledTogether = (p: Project, a: string, b: string) =>
  p.physicalLinks.some((link) =>
    [
      { deviceId: link.sourceDeviceId, portId: link.sourcePortId, rear: link.sourceRear },
      { deviceId: link.targetDeviceId, portId: link.targetPortId, rear: link.targetRear },
    ].some((end) => end.deviceId === a && followCable(p, end, end.rear).some((port) => port.deviceId === b)),
  );

/**
 * The cable types offered between two ports: copper between two RJ45 ports, fibre or DAC between
 * two SFP cages, none when the ports do not match.
 */
export function cableTypesBetween(a: Port, b: Port) {
  return physicalCableTypes.filter((type) => supportsPhysicalCable(a, type) && supportsPhysicalCable(b, type));
}

/** A new patch cord between two ports. Returns undefined when one of the ports does not exist. */
export function addPhysicalLink(
  p: Project,
  source: PortRef,
  target: PortRef,
  cableType: PhysicalLink["cableType"],
): { project: Project; id: string } | undefined {
  const from = findPort(p, source);
  const to = findPort(p, target);
  if (!from.device || !from.port || !to.device || !to.port) return undefined;
  const sourceRear = panelSide(p, source, to.device.id);
  const targetRear = panelSide(p, target, from.device.id);
  if (sourceRear === undefined || targetRear === undefined) return undefined;
  const link: PhysicalLink = {
    id: uid(),
    sourceDeviceId: from.device.id,
    sourcePortId: from.port.id,
    targetDeviceId: to.device.id,
    targetPortId: to.port.id,
    cableType,
    label: "",
    ...(sourceRear ? { sourceRear } : {}),
    ...(targetRear ? { targetRear } : {}),
  };
  return { project: { ...p, physicalLinks: [...p.physicalLinks, link] }, id: link.id };
}

/** Changes the type of a patch cord. Returns undefined when one of its ports does not accept it. */
export function setPhysicalLinkType(p: Project, linkId: string, cableType: PhysicalLink["cableType"]): Project | undefined {
  const link = p.physicalLinks.find((item) => item.id === linkId);
  if (!link) return undefined;
  const source = findPort(p, { deviceId: link.sourceDeviceId, portId: link.sourcePortId }).port;
  const target = findPort(p, { deviceId: link.targetDeviceId, portId: link.targetPortId }).port;
  if (!source || !target || !supportsPhysicalCable(source, cableType) || !supportsPhysicalCable(target, cableType)) return undefined;
  return { ...p, physicalLinks: p.physicalLinks.map((item) => (item.id === linkId ? { ...item, cableType } : item)) };
}

/** Unplugs a patch cord. */
export function removePhysicalLink(p: Project, linkId: string): Project {
  return { ...p, physicalLinks: p.physicalLinks.filter((link) => link.id !== linkId) };
}

/** Stands for a port still to create, in the place of a port id. */
export const NEW_PORT = "new-port";

/** The ports of a device that can still take a cable to `otherId`. */
export const freePorts = (p: Project, device: Device, otherId: string) =>
  device.ports.filter((port) => port.type !== "Virtuel" && panelSide(p, { deviceId: device.id, portId: port.id }, otherId) !== undefined);

/** The port a new cable needs on a device that has none free. */
const portKindFor = (cableType: PhysicalLink["cableType"]): Port["type"] =>
  cableType === "RJ45 cuivre" ? "RJ45" : cableType === "SAS cuivre" ? "Mini-SAS HD" : "SFP+";

/**
 * A cable between two devices, from the diagram: a device outside the racks may not have its ports
 * documented, so an end can be `NEW_PORT`. Undefined when the cable does not fit the ports.
 */
export function plugDevices(p: Project, source: PortRef, target: PortRef, cableType: PhysicalLink["cableType"]) {
  let next = p;
  const resolve = (end: PortRef): PortRef => {
    if (end.portId !== NEW_PORT) return end;
    const port: Port = {
      ...makePort(String((next.devices.find((d) => d.id === end.deviceId)?.ports.length ?? 0) + 1)),
      type: portKindFor(cableType),
    };
    next = { ...next, devices: next.devices.map((d) => (d.id === end.deviceId ? { ...d, ports: [...d.ports, port] } : d)) };
    return { deviceId: end.deviceId, portId: port.id };
  };
  const from = resolve(source);
  const to = resolve(target);
  const a = findPort(next, from).port;
  const b = findPort(next, to).port;
  if (!a || !b || !supportsPhysicalCable(a, cableType) || !supportsPhysicalCable(b, cableType)) return undefined;
  return addPhysicalLink(next, from, to, cableType);
}
