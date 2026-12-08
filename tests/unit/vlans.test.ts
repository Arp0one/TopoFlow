import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseProject, type Project } from "../../src/domain/model";
import { linkVlanMode, linkVlans, parseVlanNetwork, parseVlanNumber, projectVlans, removeVlan, setVlan, vlanCaption } from "../../src/domain/vlans";
import { routeConnections } from "../../src/domain/routing";

const demo = () => parseProject(JSON.parse(readFileSync("examples/demo-fr.json", "utf8")));
const link = (p: Project, source: string, target: string) => {
  const id = (name: string) => p.devices.find((device) => device.name === name)!.id;
  return p.connections.find((c) => c.source === id(source) && c.target === id(target))!;
};

describe("VLANs on links", () => {
  it("a link carrying several VLANs of both its ends is a trunk, one VLAN an access link", () => {
    const p = demo();
    const core = link(p, "Switch cœur", "Switch RDC");
    expect(linkVlans(p, core)).toEqual(["10", "30", "40", "50"]);
    expect(linkVlanMode(p, core)).toBe("trunk");
    expect(linkVlanMode(p, link(p, "Switch RDC", "Imprimante accueil"))).toBe("access");
    // A box has no VLAN; a VPN never carries any.
    expect(linkVlanMode(p, link(p, "Box Orange Pro", "Pare-feu FortiGate"))).toBeUndefined();
    const vpn = p.connections.find((c) => c.type === "VPN site-à-site")!;
    expect(linkVlanMode(p, { ...vpn, vlanMode: "trunk" })).toBeUndefined();
  });

  it("follows the mode set by hand, and the VLANs of a named port", () => {
    const p = demo();
    const printer = link(p, "Switch RDC", "Imprimante accueil");
    expect(linkVlanMode(p, { ...printer, vlanMode: "trunk" })).toBe("trunk");
    const rdc = p.devices.find((device) => device.name === "Switch RDC")!;
    rdc.ports[0].vlan = "40";
    expect(linkVlans(p, { ...link(p, "Switch cœur", "Switch RDC"), targetPort: rdc.ports[0].id })).toEqual(["40"]);
  });

  it("writes Trunk on the diagram for a trunk only", () => {
    const p = demo();
    const routes = routeConnections(p);
    expect(routes.get(link(p, "Switch cœur", "Switch RDC").id)?.label?.text).toMatch(/^Trunk/);
    expect(routes.get(link(p, "Switch RDC", "Imprimante accueil").id)?.label?.text ?? "").not.toContain("Trunk");
  });
});

describe("The project's VLAN list", () => {
  it("joins the declared VLANs and those found on devices, by number", () => {
    const p = demo();
    const rows = projectVlans({ ...p, vlans: [{ number: 99, name: "Labo", network: "" }] });
    expect(rows.map((row) => row.number)).toEqual([10, 20, 30, 40, 50, 99, 110]);
    expect(rows.find((row) => row.number === 99)).toMatchObject({ declared: true, devices: 0 });
    expect(rows.find((row) => row.number === 10)).toMatchObject({ declared: false, name: "" });
  });

  it("names, renames and removes VLANs, kept in order; an emptied VLAN stays until removed", () => {
    let p: Project = { ...demo(), vlans: [] };
    p = setVlan(p, 20, { name: "Serveurs" });
    p = setVlan(p, 10, { network: "192.168.10.0/24" });
    expect(p.vlans.map((vlan) => vlan.number)).toEqual([10, 20]);
    // The list is the addressing plan's: emptying a VLAN keeps it.
    p = setVlan(p, 10, { network: "" });
    expect(p.vlans.map((vlan) => vlan.number)).toEqual([10, 20]);
    expect(removeVlan(removeVlan(p, 10), 20).vlans).toEqual([]);
    expect(vlanCaption({ number: 20, name: "Serveurs", network: "192.168.20.0/24" })).toBe("20 · Serveurs · 192.168.20.0/24");
  });

  it("reads numbers and networks typed by hand, and refuses a duplicate on import", () => {
    expect(parseVlanNumber("VLAN 30")).toBe(30);
    expect(parseVlanNumber("0")).toBeUndefined();
    expect(parseVlanNumber("4095")).toBeUndefined();
    expect(parseVlanNetwork("192.168.10.7/24")).toBe("192.168.10.0/24");
    expect(parseVlanNetwork("")).toBe("");
    expect(parseVlanNetwork("192.168.10.0")).toBeUndefined();
    const p = demo();
    expect(() => parseProject({ ...p, vlans: [...p.vlans, p.vlans[0]] })).toThrow("VLAN en double.");
  });
});
