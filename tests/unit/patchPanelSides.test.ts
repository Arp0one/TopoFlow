import { describe, expect, it } from "vitest";
import { blankProject, makeDevice, makePort, parseProject, type Project } from "../../src/domain/model";
import { addPhysicalLink, cabledTogether, followCable, freePorts, panelSide, removePhysicalLink } from "../../src/domain/physicalLinks";
import { physicalProjection } from "../../src/domain/physicalView";
import { routeConnections } from "../../src/domain/routing";

const rackedAt = (start: number) => ({ rackId: "rack", start, height: 1 });

function building() {
  const p = blankProject("p");
  const withPort = (type: Parameters<typeof makeDevice>[0], name: string) => ({ ...makeDevice(type, name), ports: [makePort("1"), makePort("2")] });
  const panel = withPort("patch", "Panel");
  const sw = withPort("switch", "Switch");
  const ap = withPort("wifi", "Access point");
  const rack = { ...makeDevice("rack", "Rack"), id: "rack" };
  p.devices.push(rack, panel, sw, ap);
  p.rackPlacements[panel.id] = rackedAt(1);
  p.rackPlacements[sw.id] = rackedAt(2);
  for (const [index, device] of p.devices.entries()) p.view.positions[device.id] = { x: index * 400, y: 0 };
  p.connections.push({
    id: "wired",
    source: sw.id,
    target: ap.id,
    sourceSide: "bottom",
    targetSide: "top",
    type: "RJ45 cuivre",
    label: "",
    color: "#000000",
    width: 2,
    dashed: false,
  });
  const port = (device: typeof panel, index = 0) => ({ deviceId: device.id, portId: device.ports[index].id });
  const cable = (project: Project, a: typeof panel, b: typeof panel) => addPhysicalLink(project, port(a), port(b), "RJ45 cuivre")!.project;
  return { p, panel, sw, ap, port, cable };
}

describe("patch panel sides", () => {
  it("plugs a rack device in front and what is outside the rack behind", () => {
    const { p, panel, sw, ap, cable } = building();
    const next = cable(cable(p, sw, panel), panel, ap);
    expect(next.physicalLinks).toHaveLength(2);
    expect(next.physicalLinks[0].targetRear).toBeUndefined();
    expect(next.physicalLinks[1].sourceRear).toBe(true);
    expect(() => parseProject(next)).not.toThrow();
  });

  it("takes the side left, then refuses a third cable on a port", () => {
    const { p, panel, sw, ap, port, cable } = building();
    const next = cable(cable(p, sw, panel), panel, ap);
    expect(panelSide(next, port(panel), ap.id)).toBeUndefined();
    expect(addPhysicalLink(next, port(panel), port(ap, 1), "RJ45 cuivre")).toBeUndefined();
    expect(freePorts(next, panel, ap.id).map((item) => item.id)).toEqual([panel.ports[1].id]);
  });

  it("still gives a device's port one cable", () => {
    const { p, panel, sw, ap, port, cable } = building();
    expect(addPhysicalLink(cable(p, sw, ap), port(sw), port(panel), "RJ45 cuivre")).toBeUndefined();
  });

  it("refuses a rear side on anything but a panel", () => {
    const { p, sw, ap, cable } = building();
    const next = cable(p, sw, ap);
    next.physicalLinks[0].sourceRear = true;
    expect(() => parseProject(next)).toThrow();
  });

  it("follows a cable through a panel, in both directions", () => {
    const { p, panel, sw, ap, port, cable } = building();
    const next = cable(cable(p, sw, panel), panel, ap);
    expect(followCable(next, port(sw))).toEqual([port(panel), port(ap)]);
    expect(followCable(next, port(ap))).toEqual([port(panel), port(sw)]);
    expect(cabledTogether(next, sw.id, ap.id)).toBe(true);
  });

  it("routes the cables reaching a panel in the physical view", () => {
    const { p, panel, sw, ap, cable } = building();
    const view = physicalProjection(cable(cable(p, sw, panel), panel, ap));
    const routes = routeConnections(view, view.view.positions, true);
    expect(view.connections).toHaveLength(2);
    expect(view.connections.every((item) => routes.get(item.id))).toBe(true);
  });

  it("draws many cables of a kind between two devices as one line, named after their ports", () => {
    const { p, panel, sw } = building();
    const ports = [0, 1, 2].map((index) => ({ panel: panel.ports[index] ?? makePort(""), sw: sw.ports[index] ?? makePort("") }));
    panel.ports = ports.map((item) => item.panel);
    sw.ports = ports.map((item) => item.sw);
    const next = ports.reduce(
      (project, item) =>
        addPhysicalLink(project, { deviceId: sw.id, portId: item.sw.id }, { deviceId: panel.id, portId: item.panel.id }, "RJ45 cuivre")!.project,
      p,
    );
    const lines = physicalProjection(next).connections.filter((item) => !item.noCable);
    expect(lines).toHaveLength(1);
    expect(lines[0].label).toBe("RJ45 · 1–3 ↔ 1–3");
  });

  it("counts a logical link as cabled only when the whole path exists", () => {
    const { p, panel, sw, ap, cable } = building();
    const front = cable(p, sw, panel);
    const missing = (project: Project) => physicalProjection(project).connections.filter((item) => item.noCable).length;
    expect(missing(front)).toBe(1);
    const whole = cable(front, panel, ap);
    expect(missing(whole)).toBe(0);
    expect(missing(removePhysicalLink(whole, whole.physicalLinks[0].id))).toBe(1);
  });
});
