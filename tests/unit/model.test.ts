import { describe, it, expect } from "vitest";
import { blankProject, makeDevice, parseProject, removeEntities, duplicateDevices } from "../../src/domain/model";
import { demoProject } from "../fixtures/demo";
import { renderProjectSvg } from "../../src/features/topology/exportSvg";
import { dimensions } from "../../src/domain/racks";
import { GRID_SIZE } from "../../src/domain/layout";
describe("Project integrity", () => {
  it("fully re-imports devices, ports, relations, VMs and positions", () => {
    const p = parseProject(JSON.parse(JSON.stringify(demoProject())));
    const serialized = JSON.parse(JSON.stringify(p));
    expect(parseProject(serialized)).toEqual(serialized);
  });
  it("restores the data of the four workspaces from the full JSON export", () => {
    const p = demoProject();
    const sw = p.devices.find((device) => device.type === "switch")!;
    const nas = p.devices.find((device) => device.type === "nas")!;
    const rack = makeDevice("rack", "Baie-01");
    rack.rackUnits = 18;
    p.devices.push(rack);
    p.view.positions[rack.id] = { x: 100, y: 100 };
    p.rackPlacements[sw.id] = { rackId: rack.id, start: 4, height: 2 };
    p.physicalLinks.push({
      id: "cable-physique-01",
      sourceDeviceId: sw.id,
      sourcePortId: sw.ports[0].id,
      targetDeviceId: nas.id,
      targetPortId: nas.ports[0].id,
      cableType: "RJ45 cuivre",
      label: "Brassage 01",
    });
    const logo = {
      id: "logo-test",
      name: "Constructeur",
      category: "Réseau",
      dataUrl: "data:image/png;base64,AAAA",
    };
    p.icons.push(logo);
    sw.iconId = logo.id;
    p.plans.push({
      id: "plan-01",
      name: "Salle serveur",
      building: "Bâtiment A",
      width: 800,
      height: 600,
      pixelsPerMeter: 80,
      showDimensions: false,
      backgroundType: "image",
      backgroundDataUrl: "data:image/png;base64,AAAA",
      walls: [{ x1: 0, y1: 0, x2: 400, y2: 0, thicknessMeters: 0.15 }],
      placements: { [rack.id]: { x: 220, y: 180 } },
    });

    const restored = parseProject(JSON.parse(JSON.stringify(p)));
    expect(restored.connections).toEqual(p.connections);
    expect(restored.physicalLinks).toEqual(p.physicalLinks);
    expect(restored.rackPlacements).toEqual(p.rackPlacements);
    expect(restored.plans).toEqual(p.plans);
    expect(restored.icons).toEqual(p.icons);
    expect(restored.view.grid).toBe(p.view.grid);
    expect(restored.view.snap).toBe(p.view.snap);
    expect(restored.view).not.toHaveProperty("showPorts");
  });
  it("refuse les connexions pendantes et les versions inconnues", () => {
    const p = demoProject();
    p.connections[0].target = "missing";
    expect(() => parseProject(p)).toThrow();
    expect(() => parseProject({ ...blankProject(), version: 2 })).toThrow();
  });
  it("refuse les ports, logos et positions invalides", () => {
    const p = demoProject();
    p.connections[0].targetPort = "missing";
    expect(() => parseProject(p)).toThrow();
    const q = demoProject();
    delete q.view.positions[q.devices[0].id];
    expect(() => parseProject(q)).toThrow();
    const r = demoProject();
    r.icons.push({
      id: "x",
      name: "x",
      category: "",
      dataUrl: "https://evil.invalid/icon",
    });
    expect(() => parseProject(r)).toThrow();
    const hostile = demoProject();
    hostile.icons.push({
      id: "unsafe",
      name: "unsafe",
      category: "",
      dataUrl: 'data:image/png;base64,AAAA" onload="alert(1)',
    });
    expect(() => parseProject(hostile)).toThrow();
  });
  it("deletes a device's cables and detaches VMs from their hypervisor", () => {
    const p = demoProject();
    const host = p.devices.find((d) => d.type === "hypervisor")!;
    const q = removeEntities(p, [host.id]);
    expect(q.connections.some((c) => c.source === host.id || c.target === host.id)).toBe(false);
    expect(q.devices.some((d) => d.hostId === host.id)).toBe(false);
    expect(q.view.positions[host.id]).toBeUndefined();
    expect(() => parseProject(q)).not.toThrow();
  });
  it("duplicates a selection with its internal cables and remaps the ports", () => {
    const p = demoProject(),
      c = p.connections[1];
    const result = duplicateDevices(p, [c.source, c.target]);
    expect(result.ids).toHaveLength(2);
    expect(result.project.connections).toHaveLength(p.connections.length + 1);
    const copy = result.project.connections.at(-1)!;
    expect(copy.sourcePort).not.toBe(c.sourcePort);
    expect(result.ids).toContain(copy.source);
    expect(() => parseProject(result.project)).not.toThrow();
  });
  it("prevents duplicate IDs and wrong hosts", () => {
    const p = blankProject();
    const d = makeDevice("vm", "VM");
    p.devices = [d, { ...d }];
    p.view.positions[d.id] = { x: 0, y: 0 };
    expect(() => parseProject(p)).toThrow();
    p.devices = [d];
    d.hostId = "none";
    expect(() => parseProject(p)).toThrow();
  });
  it("exports the whole diagram and escapes user content", () => {
    const p = demoProject();
    p.name = "<script>alert(1)</script>";
    const result = renderProjectSvg(p);
    expect(result.svg).toContain("&lt;script&gt;");
    expect(result.svg).not.toContain("<script>");
    expect(result.svg).toContain("FW-PAR-01");
    expect(result.svg).toContain("VM-GLPI");
    expect(result.width).toBeGreaterThan(1000);
  });
});

describe("Default device size", () => {
  it("fits a new card's height to its content, in whole squares", () => {
    const fw = makeDevice("firewall", "FW");
    // Header alone: 2 squares; with IP / VLAN: 3; with services: 4.
    expect(dimensions(fw)).toEqual({ width: 256, height: 64 });
    expect(dimensions({ ...fw, ip: "192.168.1.1" })).toEqual({ width: 256, height: 96 });
    expect(dimensions({ ...fw, vlan: "10" }).height).toBe(96);
    expect(dimensions({ ...fw, services: [{ id: "s1", name: "OpenVPN" }] }).height).toBe(128);
    expect(dimensions({ ...fw, ip: "192.168.1.1", services: [{ id: "s1", name: "OpenVPN" }] }).height).toBe(128);
    // Top and bottom points stay on the grid; side ones too at 2 and 4 squares.
    expect((256 / 2) % GRID_SIZE).toBe(0);
    expect([64, 128].map((height) => (height / 2) % GRID_SIZE)).toEqual([0, 0]);
  });
  it("garde au nuage Internet sa taille pleine", () => {
    expect(dimensions(makeDevice("cloud", "Internet"))).toEqual({ width: 256, height: 128 });
  });
  it("respecte une hauteur saisie et agrandit seulement si le contenu l'exige", () => {
    const fw = { ...makeDevice("firewall", "DR7"), autoHeight: undefined, width: 256, height: 128 };
    fw.ip = "192.168.0.1";
    fw.vlan = "10";
    fw.services = [{ id: "s1", name: "OpenVPN" }];
    expect(dimensions(fw)).toEqual({ width: 256, height: 128 });
    const legacy = { ...fw, width: undefined, height: undefined };
    // Former 88-high card: the services row takes it to 4 squares (128).
    expect(dimensions(legacy).height).toBe(128);
    expect(dimensions({ ...legacy, services: undefined }).height).toBe(88);
    // Without IP or VLAN, the bottom row stays reserved under the services.
    expect(dimensions({ ...legacy, ip: "", vlan: "" }).height).toBe(128);
  });
  it("keeps the size of older devices with no stored size", () => {
    const legacy = makeDevice("switch", "SW");
    delete legacy.width;
    delete legacy.height;
    delete legacy.autoHeight;
    expect(dimensions(legacy)).toEqual({ width: 210, height: 88 });
  });
});

describe("Services et applications", () => {
  it("validates imported services and their logos", () => {
    const p = blankProject();
    const nas = makeDevice("nas", "TrueNAS");
    nas.services = [
      { id: "s1", name: "Nextcloud" },
      { id: "s2", name: "Plex", iconId: "default:ubiquiti" },
    ];
    p.devices.push(nas);
    p.view.positions[nas.id] = { x: 0, y: 0 };
    expect(parseProject(JSON.parse(JSON.stringify(p))).devices[0].services).toHaveLength(2);
    const missingLogo = { ...nas, services: [{ id: "s1", name: "Plex", iconId: "absent" }] };
    expect(() => parseProject({ ...p, devices: [missingLogo] })).toThrow("Logo introuvable.");
    const twice = {
      ...nas,
      services: [
        { id: "s1", name: "A" },
        { id: "s1", name: "B" },
      ],
    };
    expect(() => parseProject({ ...p, devices: [twice] })).toThrow("Services dupliqués.");
  });
  it("places the IP bottom left and the VLAN bottom right in the SVG export, even alone", () => {
    const p = blankProject();
    const sw = makeDevice("switch", "SW");
    sw.vlan = "10";
    p.devices.push(sw);
    p.view.positions[sw.id] = { x: 0, y: 0 };
    const svg = renderProjectSvg(p).svg;
    // VLAN alone: 3-square card, VLAN on the bottom row, on the right.
    expect(svg).toMatch(/<g text-anchor="end"><text x="225" y="78"[^>]*>VLAN 10<\/text>/);
  });
  it("affiche les services en badges dans l'export SVG", () => {
    const p = blankProject();
    const fw = makeDevice("firewall", "FW");
    fw.services = [
      { id: "s1", name: "OpenVPN" },
      { id: "s2", name: "WireGuard" },
    ];
    p.devices.push(fw);
    p.view.positions[fw.id] = { x: 0, y: 0 };
    const svg = renderProjectSvg(p).svg;
    expect(svg).toContain(">OpenVPN</text>");
    expect(svg).toContain(">WireGuard</text>");
  });
});
