import { describe, expect, it } from "vitest";
import { blankProject, makeDevice, makePort, type Project } from "../../src/domain/model";
import { physicalProjection, shownInView } from "../../src/domain/physicalView";

function network(): Project {
  const p = blankProject("p");
  const sw = makeDevice("switch", "SW");
  const panel = makeDevice("patch", "Panel");
  const ap = makeDevice("wifi", "AP");
  const cloud = makeDevice("saas", "Mail");
  sw.id = "sw";
  panel.id = "panel";
  ap.id = "ap";
  cloud.id = "mail";
  sw.ports = [makePort("1")];
  panel.ports = [makePort("1")];
  p.devices.push(sw, panel, ap, cloud);
  p.view.positions = { sw: { x: 0, y: 0 }, panel: { x: 0, y: 6000 }, ap: { x: 400, y: 0 }, mail: { x: 800, y: 0 } };
  p.containers.push({ id: "zone", name: "DMZ", color: "#5b879a", width: 576, height: 352 });
  p.view.positions.zone = { x: 0, y: 0 };
  p.physicalLinks.push({
    id: "link",
    sourceDeviceId: "sw",
    sourcePortId: sw.ports[0].id,
    targetDeviceId: "panel",
    targetPortId: panel.ports[0].id,
    cableType: "RJ45 cuivre",
    label: "",
  });
  p.connections.push({
    id: "logical",
    source: "sw",
    target: "ap",
    sourceSide: "right",
    targetSide: "left",
    type: "RJ45 cuivre",
    label: "",
    color: "#0ea5e9",
    width: 3,
    dashed: false,
  });
  return p;
}

describe("physical view", () => {
  it("shows the cables with their ports, and the patch panels in use", () => {
    const view = physicalProjection(network());
    expect(view.devices.map((device) => device.id)).toContain("panel");
    expect(view.connections.find((cable) => cable.id === "link")?.label).toBe("RJ45 · 1 ↔ 1");
  });

  it("leaves out zones and services", () => {
    const view = physicalProjection(network());
    expect(view.containers).toEqual([]);
    expect(view.devices.map((device) => device.id)).not.toContain("mail");
  });

  it("brings a patch panel near what it is cabled to", () => {
    const view = physicalProjection(network());
    expect(view.view.positions.panel.y).toBeLessThan(1000);
  });

  it("frames the equipment by site, room and rack, the top unit first", () => {
    const p = network();
    const site = { ...makeDevice("site", "Paris"), id: "site" };
    const rack = { ...makeDevice("rack", "Rack A"), id: "rack", siteId: "site", location: "Server room" };
    p.devices.push(site, rack);
    p.rackPlacements.sw = { rackId: "rack", start: 10, height: 1 };
    p.rackPlacements.panel = { rackId: "rack", start: 20, height: 1 };
    p.devices.find((device) => device.id === "ap")!.siteId = "site";
    p.devices.find((device) => device.id === "ap")!.location = "Office";
    const view = physicalProjection(p);
    expect(view.containers.map((frame) => frame.name)).toEqual(["Paris", "Server room", "Rack A", "Office"]);
    expect(view.view.positions.panel.y).toBeLessThan(view.view.positions.sw.y);
    expect(view.view.positions.panel.x).toBe(view.view.positions.sw.x);
  });

  it("leaves a site shown alone at its place among the others", () => {
    const p = network();
    p.devices.push({ ...makeDevice("site", "Paris"), id: "paris" }, { ...makeDevice("site", "Lyon"), id: "lyon" });
    p.devices.find((device) => device.id === "sw")!.siteId = "paris";
    p.devices.find((device) => device.id === "ap")!.siteId = "lyon";
    const alone = physicalProjection(p, "lyon");
    expect(alone.view.positions.ap).toEqual(physicalProjection(p).view.positions.ap);
    expect(alone.containers.map((frame) => frame.name)).toEqual(["Lyon"]);
  });

  it("keeps one site when asked", () => {
    const p = network();
    p.devices.find((device) => device.id === "ap")!.siteId = "lyon";
    expect(physicalProjection(p, "lyon").devices.map((device) => device.id)).toEqual(["ap"]);
  });

  it("shows what a device is and where it stands, not its addresses", () => {
    const p = network();
    const sw = p.devices.find((device) => device.id === "sw")!;
    Object.assign(sw, { ip: "10.0.0.1", vlan: "10", model: "USW", services: [] });
    p.devices.push({ ...makeDevice("rack", "Rack A"), id: "rack" });
    p.rackPlacements.sw = { rackId: "rack", start: 21, height: 2 };
    expect(physicalProjection(p).devices.find((device) => device.id === "sw")).toMatchObject({ ip: "", vlan: "", model: "USW", location: "U21–22" });
  });

  it("leaves virtual machines and sites out", () => {
    const p = network();
    p.devices.push({ ...makeDevice("vm", "VM"), id: "vm" }, { ...makeDevice("site", "Paris"), id: "paris" });
    const ids = physicalProjection(p).devices.map((device) => device.id);
    expect(ids).not.toContain("vm");
    expect(ids).not.toContain("paris");
  });

  it("keeps Internet above the sites, with the carrier's line", () => {
    const p = network();
    p.devices.push({ ...makeDevice("cloud", "Internet"), id: "net" });
    p.view.positions.net = { x: 0, y: -400 };
    p.connections.push({ ...p.connections[0], id: "access", source: "sw", target: "net", label: "", provider: "Orange" });
    const view = physicalProjection(p, "elsewhere");
    expect(view.devices.map((device) => device.id)).toContain("net");
    expect(physicalProjection(p).connections.map((cable) => cable.id)).toContain("access");
    const layout = physicalProjection(p).view.positions;
    expect(layout.net.y).toBeLessThan(layout.sw.y);
  });

  it("names a port by its interface when it has one, and the site frame after its address", () => {
    const p = network();
    p.devices.find((device) => device.id === "sw")!.ports[0].name = "Gi0/24";
    p.devices.push({ ...makeDevice("site", "Paris"), id: "paris", description: "12 rue des Lilas" });
    p.devices.find((device) => device.id === "sw")!.siteId = "paris";
    const view = physicalProjection(p);
    expect(view.connections.find((cable) => cable.id === "link")?.label).toBe("RJ45 · Gi0/24 ↔ 1");
    expect(view.containers.map((frame) => frame.name)).toContain("Paris · 12 rue des Lilas");
  });

  it("tells what each view shows: zones and services in the logical one, panels in the physical one", () => {
    const p = network();
    expect(shownInView(p, "sw", "physical")).toBe(true);
    expect(shownInView(p, "panel", "physical")).toBe(true);
    expect(shownInView(p, "panel", "logical")).toBe(false);
    expect(shownInView(p, "mail", "physical")).toBe(false);
    expect(shownInView(p, "zone", "logical")).toBe(true);
    expect(shownInView(p, "zone", "physical")).toBe(false);
  });

  it("marks a wired link with no cable behind it", () => {
    const missing = physicalProjection(network()).connections.find((cable) => cable.id === "no-cable-logical");
    expect(missing).toMatchObject({ source: "sw", target: "ap" });
  });

  it("does not change the project", () => {
    const p = network();
    const before = JSON.stringify(p);
    physicalProjection(p);
    expect(JSON.stringify(p)).toBe(before);
  });
});
