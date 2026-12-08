import { describe, expect, it } from "vitest";
import { demoProject } from "../fixtures/demo";
import { parseProject } from "../../src/domain/model";
import { addHostedVM, hostedVMs, topologyProjection, normalizeVMPositions } from "../../src/domain/hypervisors";
import { routeConnections, segmentHits } from "../../src/domain/routing";
import { renderProjectSvg } from "../../src/features/topology/exportSvg";
import { dimensions } from "../../src/domain/racks";
import { VM_HEIGHT, VM_WIDTH } from "../../src/domain/vmGeometry";

function fixture() {
  let p = parseProject(demoProject());
  const host = p.devices.find((d) => d.type === "hypervisor")!;
  for (let i = 0; i < 10; i++) p = addHostedVM(p, host.id);
  return { p, hostId: host.id };
}
describe("Hypervisor containers", () => {
  it("bounds large inventories and displays one page of distinct VM positions", () => {
    const { p, hostId } = fixture();
    const host = p.devices.find((d) => d.id === hostId)!;
    // 438 rounded up to an even number of grid squares (7 × 64).
    expect(dimensions(host, undefined, 100).height).toBe(448);
    const shown = topologyProjection(p).devices.filter((d) => d.hostId === hostId);
    expect(shown.length).toBeLessThanOrEqual(8);
    expect(new Set(shown.map((d) => JSON.stringify(p.view.positions[d.id]))).size).toBe(shown.length);
    expect(hostedVMs(p, hostId)).toHaveLength(12);
    expect(dimensions({ ...host, width: 600, height: 600, vmCollapsed: true }, undefined, 12)).toEqual({ width: 256, height: 128 });
  });
  it("projects hidden VM cables onto the host without changing stored endpoints", () => {
    const { p, hostId } = fixture();
    const vm = hostedVMs(p, hostId)[0];
    p.connections[0] = {
      ...p.connections[0],
      source: vm.id,
      target: p.devices.find((d) => d.type === "switch")!.id,
    };
    p.devices = p.devices.map((d) => (d.id === hostId ? { ...d, vmCollapsed: true } : d));
    expect(topologyProjection(p).connections[0].source).toBe(hostId);
    expect(p.connections[0].source).toBe(vm.id);
    expect(topologyProjection(p).devices.some((d) => d.hostId === hostId)).toBe(false);
  });
  it("round-trips relationships, custom dimensions, pages, positions and cables", () => {
    const { p, hostId } = fixture();
    p.devices = p.devices.map((d) => (d.id === hostId ? { ...d, width: 480, height: 380, vmPage: 1 } : d));
    const normalized = parseProject(p);
    expect(parseProject(JSON.parse(JSON.stringify(normalized)))).toEqual(normalized);
    expect(normalizeVMPositions(normalized)).toEqual(normalized);
  });
  it("routes VM cables through grid gaps and exports visible children", () => {
    const { p, hostId } = fixture();
    p.devices = p.devices.map((d) => (d.id === hostId ? { ...d, vmPage: 0 } : d));
    const children = hostedVMs(p, hostId).slice(0, 8);
    const target = p.devices.find((d) => d.type === "switch")!;
    p.view.positions[target.id] = { x: -500, y: 0 };
    p.connections = children.map((vm, i) => ({
      ...p.connections[0],
      id: `vm-edge-${i}`,
      source: vm.id,
      target: target.id,
      sourcePort: undefined,
      targetPort: undefined,
      sourceSide: i % 2 ? "right" : "left",
      targetSide: "right",
    }));
    const shown = topologyProjection(p);
    const routes = routeConnections(shown);
    for (const [id, route] of routes) {
      expect(route, id).not.toBeNull();
      const edge = shown.connections.find((c) => c.id === id)!;
      for (const vm of children.filter((vm) => vm.id !== edge.source)) {
        const rect = { ...p.view.positions[vm.id], width: VM_WIDTH, height: VM_HEIGHT };
        expect(route!.points.slice(1).some((pt, i) => segmentHits(route!.points[i], pt, rect))).toBe(false);
      }
    }
    const svg = renderProjectSvg(p).svg;
    expect(svg).toContain(children[0].name);
    expect(svg).toContain('data-connection="vm-edge-0"');
  });
});
