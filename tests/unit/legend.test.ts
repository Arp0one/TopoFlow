import { describe, expect, it } from "vitest";
import { linkLegend, linkLegendLabel } from "../../src/domain/legend";
import { topologyProjection } from "../../src/domain/hypervisors";
import { physicalProjection } from "../../src/domain/physicalView";
import { routeConnections } from "../../src/domain/routing";
import { parseProject } from "../../src/domain/model";
import { readFileSync } from "node:fs";
import { legendFor } from "../../src/features/workspace/titleBlock";
import { redactProject } from "../../src/domain/redaction";

const demo = () => parseProject(JSON.parse(readFileSync("examples/demo-fr.json", "utf8")));

describe("Diagram legend", () => {
  it("lists each kind of link once: the logical view tells links apart by role, the physical one by cable", () => {
    const view = topologyProjection(demo());
    // Cable types belong to the physical view: the logical one has a single "link" line.
    expect(linkLegend(view)).toEqual(["link", "VPN site-à-site", "internet", "service"]);
    // There, the demo's fibre accesses join the fibre line.
    expect(linkLegend(physicalProjection(demo()), undefined, true)).toEqual(["RJ45 cuivre", "Fibre monomode", "DAC / Twinax"]);
    expect(linkLegendLabel("link")).toBe("Liaison");
    expect(linkLegendLabel("service")).toBe("Service en ligne");
    expect(linkLegendLabel("internet")).toBe("Accès Internet");
  });

  it("lists only the links given, and follows the physical view", () => {
    const view = topologyProjection(demo());
    const vpn = view.connections.filter((connection) => connection.type === "VPN site-à-site");
    expect(linkLegend(view, vpn)).toEqual(["VPN site-à-site"]);
    expect(linkLegend(view, [])).toEqual([]);
    expect(linkLegend(physicalProjection(demo()), undefined, true)).not.toContain("VPN site-à-site");
  });

  it("gives exports the legend of the view exported, VLANs named, their network left out of the customer version", () => {
    const vlans = (items: ReturnType<typeof legendFor>) => items.flatMap((item) => (item.kind === "vlan" ? [item.caption] : []));
    const logical = legendFor(demo(), "topology", { layer: "logical" });
    expect(vlans(logical)).toContain("VLAN 10 · Administration · 192.168.10.0/24");
    expect(vlans(legendFor(redactProject(demo()), "topology", { layer: "logical" }))).toContain("VLAN 10 · Administration");
    expect(vlans(legendFor(redactProject(demo()), "topology", {})).join(" ")).not.toMatch(/192\.168/);
    const physical = legendFor(demo(), "topology", { layer: "physical" });
    expect(vlans(physical)).toEqual([]);
    expect(physical.some((item) => item.kind === "link" && item.type === "VPN site-à-site")).toBe(false);
    expect(physical.some((item) => item.kind === "device" && item.type === "patch")).toBe(true);
  });
});

describe("Generated cable labels", () => {
  it("are written in the language given, the person's own labels kept", () => {
    const english: Record<string, string> = { Monomode: "Single-mode", "VPN site-à-site": "Site-to-site VPN", "Ligne dédiée": "Dedicated line" };
    const translate = (text: string) => english[text] ?? text;
    const p = demo();
    p.physicalLinks[1].cableType = "Fibre monomode";
    const physical = physicalProjection(p, "", translate);
    expect(physical.connections.some((c) => c.label.startsWith("Single-mode · "))).toBe(true);
    expect(physical.connections.some((c) => c.label.startsWith("Monomode"))).toBe(false);
    const vpn = p.connections.find((c) => c.type === "VPN site-à-site")!;
    vpn.label = "";
    const routes = routeConnections(topologyProjection(p), undefined, false, translate);
    expect(routes.get(vpn.id)?.label?.text).toBe("Site-to-site VPN");
    expect(routeConnections(topologyProjection(p)).get(vpn.id)?.label?.text).toBe("VPN site-à-site");
  });
});
