import { describe, expect, it } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";
import { connectDevices } from "../../src/domain/topologyEditing";
import { physicalProjection } from "../../src/domain/physicalView";
import { routeConnections } from "../../src/domain/routing";
import { cableDash } from "../../src/domain/catalog";

function twoBuildings() {
  const p = blankProject("radio");
  const [a, b, sw] = [makeDevice("radio", "Antenne bâtiment A"), makeDevice("radio", "Antenne bâtiment B"), makeDevice("switch", "Switch B")];
  p.devices.push(a, b, sw);
  p.view.positions[a.id] = { x: 0, y: 0 };
  p.view.positions[b.id] = { x: 640, y: 0 };
  p.view.positions[sw.id] = { x: 640, y: 320 };
  return { p, a, b, sw };
}

describe("Radio bridges", () => {
  it("two radio bridges are joined by a radio link, dashed and named on the diagram", () => {
    const { p, a, b, sw } = twoBuildings();
    const air = connectDevices(p, { source: a.id, target: b.id })!;
    const link = air.project.connections[0];
    expect(link.type).toBe("Liaison radio");
    expect(cableDash(link)).toBe("9 5");
    expect(routeConnections(air.project).get(air.id)?.label?.text).toBe("Liaison radio");
    // Its antenna's own cable to the switch is an ordinary link.
    const wired = connectDevices(air.project, { source: b.id, target: sw.id })!;
    expect(wired.project.connections[1].type).toBe("RJ45 cuivre");
  });

  it("the physical view draws the radio link as it is, and does not ask a cable for it", () => {
    const { p, a, b, sw } = twoBuildings();
    let project = connectDevices(p, { source: a.id, target: b.id })!.project;
    project = connectDevices(project, { source: b.id, target: sw.id })!.project;
    const physical = physicalProjection(project);
    const radio = physical.connections.filter((c) => c.type === "Liaison radio");
    expect(radio).toHaveLength(1);
    expect(radio[0].noCable).toBeUndefined();
    // The antenna and the switch, linked but not cabled yet: that one is missing.
    expect(physical.connections.filter((c) => c.noCable)).toHaveLength(1);
  });
});
