import type { Device, Point, Project } from "./model";
import { makeDevice } from "./model";
import { dimensions } from "./racks";
import { onTopology } from "./catalog";

import { VM_PAGE_SIZE, VM_WIDTH, VM_HEIGHT, VM_GAP, VM_INSET, VM_HEADER, VM_COLUMNS } from "./vmGeometry";
export { VM_PAGE_SIZE } from "./vmGeometry";

/** Stable two-column slots inside an expanded hypervisor. */
export function vmSlot(hostPosition: Point, index: number): Point {
  index %= VM_PAGE_SIZE;
  return {
    x: hostPosition.x + VM_INSET + (index % VM_COLUMNS) * (VM_WIDTH + VM_GAP),
    y: hostPosition.y + VM_HEADER + Math.floor(index / VM_COLUMNS) * (VM_HEIGHT + VM_GAP),
  };
}

export function arrangeVMs(project: Project, hostId: string): Project {
  const hostPosition = project.view.positions[hostId];
  if (!hostPosition) return project;
  const vms = hostedVMs(project, hostId);
  const positions = { ...project.view.positions };
  vms.forEach((vm, index) => {
    positions[vm.id] = vmSlot(hostPosition, index);
  });
  return { ...project, view: { ...project.view, positions } };
}

/** Keep hosted VM coordinates aligned with the shared paginated layout. */
export function normalizeVMPositions(project: Project): Project {
  let positions = project.view.positions;
  for (const host of project.devices.filter((device) => device.type === "hypervisor")) {
    const vms = hostedVMs(project, host.id);
    if (!vms.length) continue;
    const hostPosition = positions[host.id];
    for (const [index, vm] of vms.entries()) {
      const desired = vmSlot(hostPosition, index);
      const current = positions[vm.id];
      if (current?.x === desired.x && current?.y === desired.y) continue;
      if (positions === project.view.positions) positions = { ...positions };
      positions[vm.id] = desired;
    }
  }
  return positions === project.view.positions ? project : { ...project, view: { ...project.view, positions } };
}

export function hostedVMs(p: Project, hostId: string) {
  return p.devices
    .filter((d) => d.hostId === hostId)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || a.id.localeCompare(b.id));
}
export function vmPage(p: Project, host: Device) {
  return Math.min(host.vmPage ?? 0, Math.max(0, Math.ceil(hostedVMs(p, host.id).length / VM_PAGE_SIZE) - 1));
}
/** Display-only projection: hidden endpoints attach to their host; stored cables remain intact. */
export function topologyProjection(p: Project): Project {
  const hidden = new Map<string, string>();
  for (const host of p.devices.filter((d) => d.type === "hypervisor")) {
    const page = vmPage(p, host);
    hostedVMs(p, host.id).forEach((vm, i) => {
      if (host.vmCollapsed || Math.floor(i / VM_PAGE_SIZE) !== page) hidden.set(vm.id, host.id);
    });
  }
  const devices = p.devices
    .filter((d) => onTopology(d) && !hidden.has(d.id))
    .map((d) => (d.type === "hypervisor" ? { ...d, ...dimensions(d, undefined, hostedVMs(p, d.id).length) } : d));
  const visibleIds = new Set(devices.map((d) => d.id));
  return {
    ...p,
    rackPlacements: {},
    devices,
    connections: p.connections
      .map((c) => ({
        ...c,
        source: hidden.get(c.source) ?? c.source,
        target: hidden.get(c.target) ?? c.target,
      }))
      .filter((c) => c.source !== c.target && visibleIds.has(c.source) && visibleIds.has(c.target)),
  };
}

export function revealVM(p: Project, vmId: string): Project {
  const vm = p.devices.find((d) => d.id === vmId);
  if (!vm?.hostId) return p;
  const page = Math.floor(hostedVMs(p, vm.hostId).findIndex((d) => d.id === vmId) / VM_PAGE_SIZE);
  return {
    ...p,
    devices: p.devices.map((d) => (d.id === vm.hostId ? { ...d, vmCollapsed: false, vmPage: page } : d)),
  };
}
export function addHostedVM(p: Project, hostId: string): Project {
  if (p.devices.length >= 1000) throw Error("Limite de 1 000 équipements atteinte.");
  let number = 1;
  while (p.devices.some((d) => d.name === `VM-${number}`)) number++;
  const vm = { ...makeDevice("vm", `VM-${number}`), hostId };
  const next = {
    ...p,
    devices: [...p.devices, vm],
    view: {
      ...p.view,
      positions: {
        ...p.view.positions,
        [vm.id]: vmSlot(p.view.positions[hostId], hostedVMs(p, hostId).length),
      },
    },
  };
  return revealVM(arrangeVMs(next, hostId), vm.id);
}

export function hypervisorAt(p: Project, point: Point, positions = p.view.positions) {
  return p.devices.find((d) => {
    if (d.type !== "hypervisor") return false;
    const origin = positions[d.id];
    const size = dimensions(d, undefined, hostedVMs(p, d.id).length);
    return point.x >= origin.x && point.x <= origin.x + size.width && point.y >= origin.y && point.y <= origin.y + size.height;
  });
}
