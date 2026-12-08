import { describe, expect, it } from "vitest";
import { interfaceEnds, linkSubnet } from "../../src/domain/interfaces";
import { blankProject, makeDevice, type Device } from "../../src/domain/model";
import { endLabelPoints } from "../../src/domain/routing";

function link(a: Partial<Device>, b: Partial<Device>, types: [Device["type"], Device["type"]] = ["firewall", "router"]) {
  const p = blankProject("p");
  const source = { ...makeDevice(types[0], "A"), ...a, id: "a" };
  const target = { ...makeDevice(types[1], "B"), ...b, id: "b" };
  p.devices.push(source, target);
  return { p, c: { source: "a", target: "b" } };
}

describe("networks and interfaces on links", () => {
  it("writes the network two routing devices share", () => {
    const { p, c } = link({ ip: "10.0.0.1", mask: "255.255.255.252" }, { ip: "10.0.0.2", mask: "/30" });
    expect(linkSubnet(p, c)).toBe("10.0.0.0/30");
  });

  it("finds it among a firewall's interfaces, and names them at each end", () => {
    const { p, c } = link(
      {
        interfaces: [
          { id: "lan", name: "LAN", ip: "192.168.10.1", mask: "/24", vlan: "10", primary: true },
          { id: "wan", name: "WAN", ip: "192.168.1.2", mask: "/24", vlan: "" },
        ],
      },
      { ip: "192.168.1.1", mask: "/24" },
      ["firewall", "router"],
    );
    expect(linkSubnet(p, c)).toBe("192.168.1.0/24");
    expect(interfaceEnds(p, c)).toEqual({ source: "WAN .2", target: ".1" });
  });

  it("writes no network between a switch and what it serves, nor between different networks", () => {
    expect(
      linkSubnet(link({ ip: "192.168.10.1", mask: "/24" }, { ip: "192.168.10.2", mask: "/24" }, ["router", "switch"]).p, {
        source: "a",
        target: "b",
      }),
    ).toBeUndefined();
    const { p, c } = link({ ip: "10.0.0.1", mask: "/30" }, { ip: "10.0.0.5", mask: "/30" });
    expect(linkSubnet(p, c)).toBeUndefined();
    expect(interfaceEnds(p, c)).toEqual({});
  });

  it("takes the other end's mask when one is missing", () => {
    const { p, c } = link({ ip: "10.1.1.1" }, { ip: "10.1.1.2", mask: "/30" });
    expect(linkSubnet(p, c)).toBe("10.1.1.0/30");
  });

  it("places each end text beside the cable, just out of the card", () => {
    expect(
      endLabelPoints([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
      ]),
    ).toEqual([
      { x: 16, y: -11, vertical: false },
      { x: 105, y: 84, vertical: true },
    ]);
  });
});
