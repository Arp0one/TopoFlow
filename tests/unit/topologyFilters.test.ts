import { describe, expect, it } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";
import { filterOptions, filterView, noFilters } from "../../src/domain/topologyFilters";

describe("topology filters", () => {
  const project = () => {
    const p = blankProject("filtres");
    const sw = makeDevice("switch", "SW-01");
    sw.vlan = "10";
    sw.ports[0].vlan = "30";
    const fw = makeDevice("firewall", "FW-01");
    const cam = makeDevice("camera", "CAM-01");
    cam.vlan = "VLAN 20";
    const sw2 = makeDevice("switch", "SW-02");
    p.devices.push(sw, fw, cam, sw2);
    return { p, sw, fw, cam, sw2 };
  };

  it("counts devices per type and lists VLANs of devices and ports", () => {
    const { p } = project();
    const options = filterOptions(p);
    expect(options.counts.get("switch")).toBe(2);
    expect(options.counts.get("camera")).toBe(1);
    expect(options.vlans).toEqual(["10", "20", "30"]);
  });

  it("highlights devices carrying the VLAN, on themselves or on a port", () => {
    const { p, sw, fw, cam } = project();
    expect(filterView(p, { ...noFilters, vlan: "30" }).highlighted).toEqual(new Set([sw.id]));
    expect(filterView(p, { ...noFilters, vlan: "20" }).highlighted).toEqual(new Set([cam.id]));
    expect(filterView(p, { ...noFilters, vlan: "20" }).highlighted?.has(fw.id)).toBe(false);
    expect(filterView(p, noFilters).highlighted).toBeUndefined();
  });

  it("hides every device of a hidden type", () => {
    const { p, sw, sw2, fw } = project();
    const { hidden } = filterView(p, { ...noFilters, hiddenTypes: ["switch"] });
    expect(hidden).toEqual(new Set([sw.id, sw2.id]));
    expect(hidden.has(fw.id)).toBe(false);
  });
});

describe("one site shown alone", () => {
  it("hides the other sites and tells where its devices are linked outside", () => {
    const p = blankProject("p");
    const paris = makeDevice("site", "Paris");
    const lyon = makeDevice("site", "Lyon");
    const a = { ...makeDevice("router", "A"), siteId: paris.id };
    const b = { ...makeDevice("router", "B"), siteId: lyon.id };
    p.devices.push(paris, lyon, a, b);
    p.connections.push({
      id: "wan",
      source: a.id,
      target: b.id,
      sourceSide: "right",
      targetSide: "left",
      type: "VPN site-à-site",
      label: "",
      color: "#f97316",
      width: 2,
      dashed: false,
    });
    const view = filterView(p, { ...noFilters, onlySite: paris.id });
    expect(view.hidden.has(b.id)).toBe(true);
    expect(view.hidden.has(a.id)).toBe(false);
    expect([...(view.outside.get(a.id) ?? [])]).toEqual(["Lyon"]);
  });

  it("keeps Internet with a site shown alone, not the online services", () => {
    const p = blankProject("p");
    const paris = makeDevice("site", "Paris");
    const internet = makeDevice("cloud", "Internet");
    const mail = makeDevice("saas", "Mail");
    p.devices.push(paris, internet, mail);
    const view = filterView(p, { ...noFilters, onlySite: paris.id });
    expect(view.hidden.has(internet.id)).toBe(false);
    expect(view.hidden.has(mail.id)).toBe(true);
  });

  it("hides a zone whose devices are all hidden, not an empty one", () => {
    const p = blankProject("p");
    const paris = makeDevice("site", "Paris");
    const lyon = makeDevice("site", "Lyon");
    const b = { ...makeDevice("router", "B"), siteId: lyon.id };
    p.devices.push(paris, lyon, b);
    p.view.positions = {
      [paris.id]: { x: 2000, y: 0 },
      [lyon.id]: { x: 3000, y: 0 },
      [b.id]: { x: 64, y: 64 },
      lyonZone: { x: 0, y: 0 },
      empty: { x: 1000, y: 0 },
    };
    p.containers.push(
      { id: "lyonZone", name: "Lyon", color: "#5b879a", width: 576, height: 352 },
      { id: "empty", name: "Empty", color: "#5b879a", width: 576, height: 352 },
    );
    const view = filterView(p, { ...noFilters, onlySite: paris.id });
    expect([...view.hiddenZones]).toEqual(["lyonZone"]);
    expect(filterView(p, noFilters).hiddenZones.size).toBe(0);
  });
});
