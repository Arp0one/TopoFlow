import { describe, it, expect } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";
import { analyzeAddressing, formatIpMask, parseIPv4, parseIPv6, parseIpMask, parseMask, vlanTokens } from "../../src/domain/addressing";

const project = (rows: [string, string, string, string][]) => {
  const p = blankProject("adressage");
  for (const [name, ip, mask, vlan] of rows) {
    const device = makeDevice("server", name);
    Object.assign(device, { ip, mask, vlan });
    p.devices.push(device);
  }
  return p;
};
const issuesOf = (p: ReturnType<typeof project>, name: string) =>
  analyzeAddressing(p)
    .find((row) => row.device.name === name)!
    .issues.map((issue) => issue.kind);

describe("Plan d’adressage", () => {
  it("parses IPv4 addresses, masks and VLAN lists", () => {
    expect(parseIPv4("192.168.1.10")).toBe(0xc0a8010a);
    expect(parseIPv4("192.168.1.256")).toBeUndefined();
    expect(parseIPv4("10.0.0")).toBeUndefined();
    expect(parseMask("255.255.255.0")).toBe(24);
    expect(parseMask("/16")).toBe(16);
    expect(parseMask("0.0.0.0")).toBe(0);
    expect(parseMask("255.0.255.0")).toBeUndefined();
    expect(vlanTokens("VLAN 10, 20 / 30")).toEqual(["10", "20", "30"]);
  });

  it("flags duplicate IPs on every device involved", () => {
    const p = project([
      ["A", "10.0.0.1", "", ""],
      ["B", "10.0.0.1", "", ""],
      ["C", "10.0.0.2", "", ""],
    ]);
    expect(issuesOf(p, "A")).toEqual(["duplicate"]);
    expect(issuesOf(p, "B")).toEqual(["duplicate"]);
    expect(issuesOf(p, "C")).toEqual([]);
  });

  it("flags addresses outside their VLAN's reference subnet, CIDR in the IP field included", () => {
    const p = project([
      ["SW", "192.168.10.1", "255.255.255.0", "10"],
      ["SRV", "192.168.10.20/24", "", "VLAN 10"],
      ["PC", "192.168.11.5", "", "10"],
      ["OTHER", "10.1.0.5", "/16", "20"],
    ]);
    expect(issuesOf(p, "SW")).toEqual([]);
    expect(issuesOf(p, "SRV")).toEqual([]);
    expect(issuesOf(p, "PC")).toEqual(["outside"]);
    expect(issuesOf(p, "OTHER")).toEqual([]);
    const outside = analyzeAddressing(p).find((row) => row.device.name === "PC")!.issues[0];
    expect(outside).toMatchObject({ subnet: "192.168.10.0/24", vlan: "10" });
  });

  it("reports invalid values and skips subnet checks without any mask", () => {
    const p = project([
      ["X", "300.1.1.1", "255.0.255.0", ""],
      ["Y", "172.16.0.1", "", ""],
      ["Z", "10.0.0.1", "", ""],
    ]);
    expect(issuesOf(p, "X")).toEqual(["invalid-ip", "invalid-mask"]);
    expect(issuesOf(p, "Y")).toEqual([]);
    expect(issuesOf(p, "Z")).toEqual([]);
  });
});

describe("IP / mask field", () => {
  it("shows IP and mask as one CIDR value", () => {
    expect(formatIpMask("192.168.1.1", "255.255.255.0")).toBe("192.168.1.1/24");
    expect(formatIpMask("10.0.0.5", "/16")).toBe("10.0.0.5/16");
    expect(formatIpMask("10.0.0.5", "")).toBe("10.0.0.5");
    expect(formatIpMask("", "/24")).toBe("");
    expect(formatIpMask("10.0.0.5", "255.0.255.0")).toBe("10.0.0.5 255.0.255.0");
  });
  it("validates and splits a typed value", () => {
    expect(parseIpMask(" 192.168.1.1 / 24 ")).toEqual({ ip: "192.168.1.1", mask: "/24" });
    expect(parseIpMask("10.0.0.5")).toEqual({ ip: "10.0.0.5", mask: "" });
    expect(parseIpMask("")).toEqual({ ip: "", mask: "" });
    for (const wrong of ["192.168.1", "192.168.1.300/24", "10.0.0.1/33", "abc", "10.0.0.1/24/8", "10.0.0.1 255.255.255.0"])
      expect(parseIpMask(wrong)).toBeUndefined();
  });
});

describe("addressing across sites", () => {
  it("compares subnets site by site: Lyon's untagged WAN is not checked against Paris's", async () => {
    const { blankProject, makeDevice } = await import("../../src/domain/model");
    const { analyzeAddressing } = await import("../../src/domain/addressing");
    const p = blankProject();
    const paris = makeDevice("site", "Paris");
    const lyon = makeDevice("site", "Lyon");
    const box = (name: string, ip: string, siteId: string) => ({ ...makeDevice("switch", name), ip, mask: "255.255.255.0", siteId });
    p.devices.push(
      paris,
      lyon,
      box("Box Paris", "192.168.1.1", paris.id),
      box("Modem Paris", "192.168.1.2", paris.id),
      box("Box Lyon", "192.168.2.1", lyon.id),
      box("Intrus Paris", "10.0.0.1", paris.id),
    );
    const issues = Object.fromEntries(analyzeAddressing(p).map((row) => [row.device.name, row.issues.map((issue) => issue.kind)]));
    expect(issues["Box Lyon"]).toEqual([]);
    expect(issues["Intrus Paris"]).toEqual(["outside"]);
  });
});

describe("IPv6", () => {
  it("reads the usual forms and refuses the others", () => {
    expect(parseIPv6("2001:DB8::1/64")).toBe("2001:db8:0:0:0:0:0:1");
    expect(parseIPv6("::1")).toBe("0:0:0:0:0:0:0:1");
    expect(parseIPv6("2001:db8::1::2")).toBeUndefined();
    expect(parseIPv6("2001:db8::1/200")).toBeUndefined();
    expect(parseIPv6("192.168.1.1")).toBeUndefined();
  });

  it("flags a bad address, and duplicates written differently", () => {
    const p = blankProject("p");
    const a = { ...makeDevice("server", "A"), ipv6: "2001:db8::1/64" };
    const b = { ...makeDevice("server", "B"), ipv6: "2001:0db8:0::1" };
    const c = { ...makeDevice("server", "C"), ipv6: "pas une adresse" };
    p.devices.push(a, b, c);
    const rows = analyzeAddressing(p);
    expect(rows[0].issues.some((issue) => issue.kind === "duplicate")).toBe(true);
    expect(rows[2].issues[0].kind).toBe("invalid-ipv6");
  });
});
