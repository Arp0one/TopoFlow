import { describe, it, expect } from "vitest";
import { blankProject, makeDevice, parseProject, removeEntities, duplicateDevices } from "../../src/domain/model";
import { cableDash, cableColors, defaultLinkType, internetShape } from "../../src/domain/catalog";
import { renderProjectSvg } from "../../src/features/topology/exportSvg";
function fixture() {
  const p = blankProject();
  for (const [type, name] of [
    ["site", "Paris"],
    ["site", "Lyon"],
    ["router", "Routeur"],
    ["cloud", "Internet"],
    ["saas", "Microsoft 365"],
  ] as const) {
    const d = makeDevice(type, name);
    d.id = name;
    p.devices.push(d);
    p.view.positions[d.id] = { x: (p.devices.length - 1) * 320, y: 0 };
  }
  p.devices[2].siteId = "Paris";
  p.connections.push({
    id: "vpn",
    source: "Paris",
    target: "Lyon",
    sourceSide: "right",
    targetSide: "left",
    type: "VPN site-à-site",
    color: cableColors["VPN site-à-site"],
    width: 2,
    dashed: false,
    label: "",
    provider: "Opérateur",
    bandwidth: "1 Gbit/s",
  });
  return p;
}
describe("multi-site documentation", () => {
  it("roundtrips sites, membership and WAN metadata", () => {
    const p = parseProject(JSON.parse(JSON.stringify(fixture())));
    expect(p.devices[2].siteId).toBe("Paris");
    expect(p.connections[0].bandwidth).toBe("1 Gbit/s");
    expect(() =>
      parseProject({
        ...p,
        devices: p.devices.map((d) => (d.id === "Routeur" ? { ...d, siteId: "missing" } : d)),
      }),
    ).toThrow(/Site/);
  });
  it("deleting a site retains its equipment and duplication remaps membership", () => {
    const p = fixture();
    const next = removeEntities(p, ["Paris"]);
    expect(next.devices.find((d) => d.id === "Routeur")?.siteId).toBeUndefined();
    expect(next.connections).toHaveLength(0);
    const copied = duplicateDevices(p, ["Paris", "Routeur"]).project;
    expect(copied.devices.find((d) => d.name === "Routeur — copie")?.siteId).toBe(copied.devices.find((d) => d.name === "Paris — copie")?.id);
    expect(() => parseProject(copied)).not.toThrow();
  });
  it("offers three basic link types and keeps their appearance in SVG", () => {
    expect(defaultLinkType("site", "site")).toBe("VPN site-à-site");
    expect(defaultLinkType("site", "cloud")).toBe("RJ45 cuivre");
    expect(defaultLinkType("router", "switch")).toBe("RJ45 cuivre");
    expect(cableDash({ type: "RJ45 cuivre" })).toBeUndefined();
    expect(cableDash({ type: "VPN site-à-site" })).toBe("9 5");
    expect(cableDash({ type: "RJ45 cuivre", dashed: true })).toBe("9 5");
    expect(cableDash({ type: "VPN site-à-site", lineStyle: "solid" })).toBeUndefined();
    const svg = renderProjectSvg(fixture()).svg;
    expect(svg).toContain(internetShape);
    expect(svg).toContain('stroke-dasharray="9 5"');
    expect(svg).toContain('stroke-dasharray="5 4"');
  });
});
