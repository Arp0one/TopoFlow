import { describe, expect, it } from "vitest";
import { blankProject, makeDevice, parseProject } from "../../src/domain/model";
import { cardMetric, deviceInterfaces, interfacesPatch } from "../../src/domain/interfaces";
import { analyzeAddressing } from "../../src/domain/addressing";
import { renderProjectSvg } from "../../src/features/topology/exportSvg";

const firewall = () => {
  const fw = makeDevice("firewall", "OPNsense");
  return fw;
};

describe("Interfaces des pare-feu et routeurs", () => {
  it("lit l'IP d'un ancien pare-feu comme une interface principale", () => {
    const fw = { ...firewall(), ip: "192.168.1.1", mask: "/24", vlan: "10" };
    expect(deviceInterfaces(fw)).toEqual([{ id: "lan", name: "LAN", ip: "192.168.1.1", mask: "/24", vlan: "10", primary: true }]);
    expect(deviceInterfaces(firewall())).toEqual([]);
  });
  it("carries the primary interface and all VLANs over to the device", () => {
    const patch = interfacesPatch([
      { id: "wan", name: "WAN", ip: "82.64.1.2", mask: "/24", vlan: "" },
      { id: "lan", name: "LAN", ip: "192.168.10.1", mask: "/24", vlan: "10", primary: true },
      { id: "iot", name: "IoT", ip: "192.168.20.1", mask: "/24", vlan: "20" },
    ]);
    expect(patch).toMatchObject({ ip: "192.168.10.1", mask: "/24", vlan: "10, 20" });
    // A firewall shows its VLANs, like a switch; a router how it routes; a box its model (its mode is a flag).
    expect(cardMetric({ ...firewall(), ...patch })).toBe("VLAN 10, 20");
    expect(cardMetric({ ...makeDevice("router", "R"), ...patch, routing: "ospf" })).toBe("OSPF");
    expect(cardMetric({ ...makeDevice("router", "R"), model: "ER605" })).toBe("ER605");
    expect(cardMetric({ ...makeDevice("box", "Box"), model: "Freebox Pop", boxMode: "bridge" })).toBe("Freebox Pop");
    expect(cardMetric({ ...firewall(), vlan: "30" })).toBe("VLAN 30");
    // No VLAN: the model takes the bottom right; the VLAN wins when both are set.
    expect(cardMetric({ ...makeDevice("box", "Box"), model: "Freebox Pop" })).toBe("Freebox Pop");
    expect(cardMetric({ ...makeDevice("switch", "SW"), model: "GS308", vlan: "10" })).toBe("VLAN 10");
  });
  it("gives the addressing plan one row per interface, checks included", () => {
    const p = blankProject();
    const fw = {
      ...firewall(),
      ...interfacesPatch([
        { id: "lan", name: "LAN", ip: "192.168.10.1", mask: "/24", vlan: "10", primary: true },
        { id: "iot", name: "IoT", ip: "192.168.20.1", mask: "/24", vlan: "20" },
      ]),
    };
    const pc = { ...makeDevice("computer", "PC"), ip: "192.168.20.1", mask: "/24", vlan: "20" };
    p.devices.push(fw, pc);
    const rows = analyzeAddressing(p);
    expect(rows.filter((row) => row.device.id === fw.id).map((row) => row.iface?.name)).toEqual(["LAN", "IoT"]);
    // The PC reuses the IoT gateway address: both are flagged, the interface by its name.
    const pcRow = rows.find((row) => row.device.id === pc.id)!;
    expect(pcRow.issues).toContainEqual({ kind: "duplicate", others: ["OPNsense · IoT"] });
  });
  it("validates imported interfaces and shows them on the exported card", () => {
    const p = blankProject();
    const fw = {
      ...firewall(),
      ...interfacesPatch([
        { id: "a", name: "LAN", ip: "10.0.0.1", mask: "/24", vlan: "10", primary: true },
        { id: "b", name: "WAN", ip: "", mask: "", vlan: "" },
      ]),
    };
    p.devices.push(fw);
    p.view.positions[fw.id] = { x: 0, y: 0 };
    expect(parseProject(JSON.parse(JSON.stringify(p))).devices[0].interfaces).toHaveLength(2);
    expect(() => parseProject({ ...p, devices: [{ ...fw, interfaces: [fw.interfaces![0], fw.interfaces![0]] }] })).toThrow("Interfaces dupliquées.");
    expect(renderProjectSvg(p).svg).toContain(">VLAN 10</text>");
  });
});

describe("Box Internet", () => {
  it("is created like a carrier router: a public IP and no interfaces, 4 ports, carrier and offer", async () => {
    const { hasDeviceProperty } = await import("../../src/domain/deviceProperties");
    const { hasInterfaces } = await import("../../src/domain/interfaces");
    const box = makeDevice("box", "Box salon");
    expect(box.ports).toHaveLength(4);
    expect(hasInterfaces("box")).toBe(false);
    expect(hasDeviceProperty("box", "publicIp")).toBe(true);
    expect(hasDeviceProperty("box", "ip")).toBe(false);
    expect(hasDeviceProperty("box", "provider")).toBe(true);
    expect(hasDeviceProperty("box", "offer")).toBe(true);
    expect(hasDeviceProperty("box", "manufacturer")).toBe(false);
    const p = blankProject();
    p.devices.push(box);
    p.view.positions[box.id] = { x: 0, y: 0 };
    expect(parseProject(JSON.parse(JSON.stringify(p))).devices[0].type).toBe("box");
  });
  it("fits in 2 squares with only its model, in 3 as soon as it has an IP", async () => {
    const { dimensions } = await import("../../src/domain/racks");
    const box = { ...makeDevice("box", "Box"), model: "Freebox Pop" };
    expect(dimensions(box).height).toBe(64);
    expect(dimensions({ ...box, ip: "192.168.1.254" }).height).toBe(96);
    const p = blankProject();
    p.devices.push(box);
    p.view.positions[box.id] = { x: 0, y: 0 };
    expect(renderProjectSvg(p).svg).toMatch(/<g text-anchor="end"><text x="225" y="49"[^>]*>Freebox Pop<\/text>/);
  });
});

describe("Wi-Fi, panneaux photovoltaïques et VM", () => {
  it("offers Wi-Fi connection to end devices, not to infrastructure, and shows it in exports", async () => {
    const { hasDeviceProperty } = await import("../../src/domain/deviceProperties");
    expect(["computer", "mobile", "printer", "camera", "nas"].every((type) => hasDeviceProperty(type as never, "wireless"))).toBe(true);
    expect(["firewall", "router", "switch", "cloud"].some((type) => hasDeviceProperty(type as never, "wireless"))).toBe(false);
    const p = blankProject();
    const pc = { ...makeDevice("computer", "PC"), wireless: true };
    p.devices.push(pc);
    p.view.positions[pc.id] = { x: 0, y: 0 };
    expect(parseProject(JSON.parse(JSON.stringify(p))).devices[0].wireless).toBe(true);
    expect(renderProjectSvg(p).svg).toContain('<circle cx="54" cy="17" r="8"');
  });
  it("ajoute les panneaux photovoltaïques, hors baie", async () => {
    const { rackable } = await import("../../src/domain/racks");
    const solar = makeDevice("solar", "Toiture");
    expect(solar.ports).toHaveLength(1);
    expect(rackable("solar")).toBe(false);
  });
  it("shows the IP and VLAN of a hosted VM in exports", async () => {
    const p = blankProject();
    const host = makeDevice("hypervisor", "Proxmox");
    const vm = { ...makeDevice("vm", "web"), hostId: host.id, ip: "10.0.0.5", vlan: "20" };
    p.devices.push(host, vm);
    p.view.positions[host.id] = { x: 0, y: 0 };
    p.view.positions[vm.id] = { x: 12, y: 88 };
    expect(renderProjectSvg(parseProject(JSON.parse(JSON.stringify(p)))).svg).toContain(">10.0.0.5 · VLAN 20</text>");
  });
});

describe("A box's public IP", () => {
  it("is the address its card shows, left out of the customer version", async () => {
    const { cardAddress } = await import("../../src/domain/addressing");
    const { redactProject } = await import("../../src/domain/redaction");
    const box = { ...makeDevice("box", "Box"), publicIp: "203.0.113.10" };
    expect(cardAddress(box)).toBe("203.0.113.10");
    expect(cardAddress({ ...makeDevice("switch", "SW"), ip: "192.168.1.2", mask: "/24" })).toBe("192.168.1.2/24");
    const p = blankProject();
    p.devices.push(box);
    p.view.positions[box.id] = { x: 0, y: 0 };
    expect(redactProject(p).devices[0].publicIp).toBeUndefined();
  });
});
