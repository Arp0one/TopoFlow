import { describe, expect, it } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";
import { routeConnections, zoneTitleRect } from "../../src/domain/routing";

const crosses = (points: { x: number; y: number }[], r: { x: number; y: number; width: number; height: number }) =>
  points.slice(1).some((b, i) => {
    const a = points[i];
    const [x1, x2] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
    const [y1, y2] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
    return x2 >= r.x && x1 <= r.x + r.width && y2 >= r.y && y1 <= r.y + r.height;
  });

describe("zone names", () => {
  it("are not crossed by a cable that can go around them", () => {
    const p = blankProject("p");
    const a = makeDevice("router", "A");
    const b = makeDevice("router", "B");
    p.devices.push(a, b);
    p.view.positions[a.id] = { x: 0, y: 192 };
    p.view.positions[b.id] = { x: 960, y: 192 };
    const zone = { id: "zone", name: "VLAN 20 · Serveurs", color: "#7c3aed", width: 480, height: 352 };
    p.containers.push(zone);
    // The zone's name sits right on the straight line between the two routers.
    p.view.positions.zone = { x: 352, y: 220 };
    p.connections.push({
      id: "c",
      source: a.id,
      target: b.id,
      sourceSide: "right",
      targetSide: "left",
      type: "RJ45 cuivre",
      label: "",
      color: "#0ea5e9",
      width: 2,
      dashed: false,
    });
    const route = routeConnections(p).get("c");
    expect(route).toBeTruthy();
    expect(crosses(route!.points, zoneTitleRect(zone, p.view.positions.zone))).toBe(false);
  });
});
