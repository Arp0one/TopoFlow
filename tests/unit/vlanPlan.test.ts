import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseProject, type Device } from "../../src/domain/model";
import {
  addAddressEntry,
  hostDns,
  importAddressing,
  newAddressEntry,
  rangeSize,
  removeAddressEntry,
  subnetFacts,
  updateAddressEntry,
  vlanPlan,
} from "../../src/domain/vlanPlan";
import { setVlan } from "../../src/domain/vlans";
import { sheetNames } from "../../src/shared/lib/xlsx";

const demo = () => parseProject(JSON.parse(readFileSync("examples/demo-fr.json", "utf8")));
const label = (device: Device) => device.type;
const imported = () => importAddressing(demo(), label).project;

describe("addressing plan", () => {
  it("computes a subnet's mask, host range, broadcast and host count", () => {
    expect(subnetFacts("192.168.10.0/24")).toEqual({
      network: "192.168.10.0",
      prefix: 24,
      mask: "255.255.255.0",
      first: "192.168.10.1",
      last: "192.168.10.254",
      broadcast: "192.168.10.255",
      hosts: 254,
    });
    expect(subnetFacts("10.0.0.0/30")).toMatchObject({ first: "10.0.0.1", last: "10.0.0.2", broadcast: "10.0.0.3", hosts: 2 });
    // A point-to-point /31 uses both addresses, without a broadcast.
    expect(subnetFacts("10.0.0.0/31")).toMatchObject({ first: "10.0.0.0", last: "10.0.0.1", broadcast: "", hosts: 2 });
    expect(subnetFacts("")).toBeUndefined();
    expect(rangeSize("192.168.10.100", "192.168.10.199")).toBe(100);
    expect(rangeSize("192.168.10.200", "192.168.10.100")).toBeUndefined();
  });

  it("starts empty, independent of the diagram, and is filled by hand", () => {
    let p = demo();
    expect(p.addressing).toEqual([]);
    expect(vlanPlan(p).all).toEqual([]);
    p = setVlan(p, 10, { name: "Admin", network: "192.168.10.0/24" });
    const line = { ...newAddressEntry(10), hostname: "SRV-01", ip: "192.168.10.20", mask: "/24" };
    p = addAddressEntry(p, line);
    expect(vlanPlan(p).sheets[0].hosts.map((host) => host.entry.hostname)).toEqual(["SRV-01"]);
    // Changing the line leaves the diagram as it was.
    p = updateAddressEntry(p, line.id, { ip: "192.168.10.21" });
    expect(p.devices).toEqual(demo().devices);
    p = removeAddressEntry(p, line.id);
    expect(p.addressing).toEqual([]);
    // An emptied VLAN stays in the plan's list until removed.
    p = setVlan(p, 99, { name: "Labo" });
    expect(setVlan(p, 99, { name: "" }).vlans.some((vlan) => vlan.number === 99)).toBe(true);
  });

  it("imports the diagram's addresses and VLANs once, and files the lines by VLAN", () => {
    const first = importAddressing(demo(), label);
    expect(first.added).toBeGreaterThan(10);
    const again = importAddressing(first.project, label);
    expect(again).toMatchObject({ added: 0, duplicates: first.added });
    const { sheets, outside } = vlanPlan(first.project);
    const admin = sheets.find((sheet) => sheet.vlan.number === 10)!;
    // The VLAN's network comes from its lines when the plan had none.
    expect(admin.facts?.network).toBe("192.168.10.0");
    expect(admin.hosts.every((host) => host.entry.ip.startsWith("192.168.10."))).toBe(true);
    // The firewall's interface in the VLAN is its gateway, unless one is typed.
    expect(admin).toMatchObject({ gateway: "192.168.10.1", gatewayFound: true });
    // WAN interfaces belong to no VLAN.
    expect(outside.some((host) => host.entry.ip === "192.168.1.2")).toBe(true);
    // An access point's SSIDs are noted on the VLAN they carry.
    expect(sheets.find((sheet) => sheet.vlan.number === 30)?.vlan.ssid).toBeTruthy();
  });

  it("flags a duplicate address and an address outside its VLAN's network", () => {
    let p = imported();
    const [a, b] = p.addressing;
    p = updateAddressEntry(p, b.id, { ip: a.ip });
    const hosts = vlanPlan(p).all;
    expect(hosts.find((host) => host.entry.id === b.id)?.issues.map((issue) => issue.kind)).toContain("duplicate");
    const line = { ...newAddressEntry(10), hostname: "X", ip: "10.0.0.5", mask: "/24" };
    p = addAddressEntry(p, line);
    expect(vlanPlan(p).all.find((host) => host.entry.id === line.id)?.issues).toContainEqual({
      kind: "outside",
      subnet: "192.168.10.0/24",
      vlan: "10",
    });
  });

  it("gives a line its VLAN's DNS unless it has its own, and counts the DHCP range", () => {
    const p = setVlan(imported(), 10, { gateway: "192.168.10.254", dhcpStart: "192.168.10.100", dhcpEnd: "192.168.10.199", dns1: "192.168.10.5" });
    const admin = vlanPlan(p).sheets.find((sheet) => sheet.vlan.number === 10)!;
    expect(admin).toMatchObject({ gateway: "192.168.10.254", gatewayFound: false, dhcp: { count: 100 } });
    const entry = admin.hosts[0].entry;
    expect(hostDns(entry, admin)).toEqual({ dns1: "192.168.10.5", dns2: "" });
    expect(hostDns({ ...entry, dns1: "1.1.1.1" }, admin).dns1).toBe("1.1.1.1");
  });

  it("names the Excel sheets as Excel accepts: 31 characters at most, no [ ] : * ? / \\, each once", () => {
    expect(sheetNames(["VLAN 10 Administration", "VLAN 20 Serveurs/Stockage [Paris]", "VLAN", "vlan"])).toEqual([
      "VLAN 10 Administration",
      "VLAN 20 Serveurs Stockage Paris",
      "VLAN",
      "vlan 2",
    ]);
    expect(sheetNames(["VLAN 300 Un nom de VLAN beaucoup trop long pour Excel"])[0]).toHaveLength(31);
  });
});
