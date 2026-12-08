import { describe, it, expect } from "vitest";
import { demoProject } from "../fixtures/demo";
import { blankProject, makeDevice, parseProject, replaceDeviceType, defaultDeviceName } from "../../src/domain/model";

describe("equipment replacement", () => {
  it("renames a device only while it keeps its automatic name", () => {
    const p = blankProject("renommage");
    const automatic = makeDevice("patch", defaultDeviceName(p, "patch", "a"));
    automatic.id = "a";
    const custom = makeDevice("patch", "Panneau baie A");
    p.devices.push(automatic, custom);
    p.view.positions = { [automatic.id]: { x: 0, y: 0 }, [custom.id]: { x: 300, y: 0 } };
    const renamed = replaceDeviceType(p, automatic.id, "firewall").devices.find((d) => d.id === automatic.id)!;
    expect(renamed.name).toBe(defaultDeviceName(p, "firewall", automatic.id));
    const kept = replaceDeviceType(p, custom.id, "firewall").devices.find((d) => d.id === custom.id)!;
    expect(kept.name).toBe("Panneau baie A");
  });
  it("retains identity, position, ports, links, lock and documentation", () => {
    const p = demoProject();
    const d = p.devices.find((d) => d.type === "switch")!;
    d.locked = true;
    d.notes = "Configuration conservée";
    const next = replaceDeviceType(p, d.id, "firewall");
    expect(next.devices.find((item) => item.id === d.id)).toEqual({
      ...d,
      type: "firewall",
    });
    expect(next.connections).toEqual(p.connections);
    expect(next.view.positions).toEqual(p.view.positions);
    expect(parseProject(next).devices).toHaveLength(p.devices.length);
    expect(p.devices.find((item) => item.id === d.id)?.type).toBe("switch");
  });
  it("detaches virtual machines without deleting them when replacing a hypervisor", () => {
    const p = demoProject();
    const host = p.devices.find((d) => d.type === "hypervisor")!;
    const next = replaceDeviceType(p, host.id, "server");
    expect(next.devices).toHaveLength(p.devices.length);
    expect(next.devices.some((d) => d.hostId === host.id)).toBe(false);
    expect(() => parseProject(next)).not.toThrow();
  });
  it("detaches site members and keeps their links when replacing a site", () => {
    const p = blankProject();
    const site = makeDevice("site", "Paris"),
      router = makeDevice("router", "R1");
    router.siteId = site.id;
    p.devices.push(site, router);
    p.view.positions[site.id] = { x: 0, y: 0 };
    p.view.positions[router.id] = { x: 400, y: 0 };
    const next = replaceDeviceType(p, site.id, "cloud");
    expect(next.devices[1].siteId).toBeUndefined();
    expect(next.devices[0].name).toBe("Paris");
    expect(() => parseProject(next)).not.toThrow();
  });
});
