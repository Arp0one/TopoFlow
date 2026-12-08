import { blankProject, makeDevice, type Connection } from "../../src/domain/model";
import { INTERNET_ACCESS_COLOR, internetAccessOf, isHostedServiceLink, isInternetLink } from "../../src/domain/catalog";
import { routeConnections } from "../../src/domain/routing";
import { renderProjectSvg } from "../../src/features/topology/exportSvg";
import { describe, expect, it } from "vitest";
import { cableColors, cableDisplayColor, usesDefaultCableColor } from "../../src/domain/catalog";

describe("cable colours", () => {
  it("uses the new palette per type and theme", () => {
    expect(cableColors).toMatchObject({ "RJ45 cuivre": "#0ea5e9", "Fibre monomode": "#eab308", "VPN site-à-site": "#f97316" });
    expect(cableDisplayColor({ type: "RJ45 cuivre", color: "#0ea5e9" }, true)).toBe("#38bdf8");
    expect(cableDisplayColor({ type: "Fibre monomode", color: "#eab308" }, true, "plain", true)).toBe("#facc15");
    // A fibre cable still on the former violet default turns yellow.
    expect(cableDisplayColor({ type: "Fibre monomode", color: "#8b5cf6" }, false, "plain", true)).toBe("#eab308");
    expect(cableDisplayColor({ type: "VPN site-à-site", color: "#f97316" }, true)).toBe("#fb923c");
  });

  it("draws every plain link of the logical view in one colour: cable types belong to the physical view", () => {
    expect(cableDisplayColor({ type: "Fibre monomode", color: "#eab308" })).toBe(cableColors["RJ45 cuivre"]);
    expect(cableDisplayColor({ type: "DAC / Twinax", color: cableColors["DAC / Twinax"] })).toBe(cableColors["RJ45 cuivre"]);
    expect(cableDisplayColor({ type: "Liaison radio", color: cableColors["Liaison radio"] })).toBe(cableColors["Liaison radio"]);
  });

  it("moves cables still on an old default colour to the new palette", () => {
    expect(cableDisplayColor({ type: "RJ45 cuivre", color: "#4b8293" })).toBe("#0ea5e9");
    // A former "Fibre opérateur" default, now a Fibre link.
    expect(cableDisplayColor({ type: "Fibre monomode", color: "#BA6B16" }, false, "plain", true)).toBe("#eab308");
    expect(cableDisplayColor({ type: "VPN site-à-site", color: "#147d79" }, true)).toBe("#fb923c");
  });

  it("keeps a colour chosen by the user", () => {
    expect(usesDefaultCableColor("#e11d48")).toBe(false);
    expect(cableDisplayColor({ type: "RJ45 cuivre", color: "#e11d48" }, true)).toBe("#e11d48");
  });
});

describe("Internet access links", () => {
  const setup = (link: Partial<Connection> = {}) => {
    const p = blankProject("acces");
    const internet = makeDevice("cloud", "Internet");
    const box = makeDevice("router", "FreeBox");
    p.devices.push(internet, box);
    p.view.positions[internet.id] = { x: 0, y: 0 };
    p.view.positions[box.id] = { x: 0, y: 320 };
    const c: Connection = {
      id: "acces",
      source: box.id,
      target: internet.id,
      sourceSide: "top",
      targetSide: "bottom",
      type: "RJ45 cuivre",
      label: "",
      color: "#0ea5e9",
      width: 2,
      dashed: false,
      ...link,
    };
    p.connections.push(c);
    return { p, c };
  };
  it("recognises a link to Internet and deduces the access of older links", () => {
    const { p, c } = setup();
    expect(isInternetLink(p.devices, c)).toBe(true);
    expect(internetAccessOf({ type: "Fibre monomode" })).toBe("ftth");
    expect(internetAccessOf({ type: "RJ45 cuivre" })).toBe("dedicated");
    expect(internetAccessOf({ type: "VPN site-à-site" })).toBe("dedicated");
    expect(internetAccessOf({ type: "RJ45 cuivre", access: "mobile" })).toBe("mobile");
  });
  it("writes the technology, carrier and bandwidth on the cable", () => {
    const { p } = setup({ access: "ftth", provider: "Free", bandwidth: "1 Gbit/s" });
    expect(routeConnections(p).get("acces")?.label?.text).toBe("Fibre · Free · 1 Gbit/s");
  });
  it("colours an access link as an access, by its technology in the physical view, as a solid line, even a former VPN link", () => {
    const { p } = setup({ type: "VPN site-à-site", color: "#f97316", access: "xdsl" });
    const svg = renderProjectSvg(p).svg;
    expect(svg).toContain(`stroke="${INTERNET_ACCESS_COLOR.light}"`);
    // The logical view gives every access one colour; its technology shows in the physical view,
    // fibre yellow like any fibre, a dedicated line blue like Ethernet.
    expect(renderProjectSvg(setup({ access: "ftth" }).p).svg).toContain(`stroke="${INTERNET_ACCESS_COLOR.light}"`);
    expect(cableDisplayColor({ type: "Fibre monomode", color: cableColors["Fibre monomode"], access: "ftth" }, false, "access", true)).toBe(
      cableColors["Fibre monomode"],
    );
    expect(cableDisplayColor({ type: "RJ45 cuivre", color: cableColors["RJ45 cuivre"], access: "dedicated" }, false, "access", true)).toBe(
      cableColors["RJ45 cuivre"],
    );
    expect(svg).not.toMatch(/data-connection="acces"[^>]*stroke-dasharray/);
    // A colour picked by the user is kept.
    expect(renderProjectSvg(setup({ color: "#123456" }).p).svg).toContain('stroke="#123456"');
  });
  it("gives no access technology to an online service connected to Internet", () => {
    const { p, c } = setup({ bandwidth: "1 Gbit/s" });
    p.devices[1] = { ...p.devices[1], type: "saas" };
    expect(isHostedServiceLink(p.devices, c)).toBe(true);
    expect(routeConnections(p).get("acces")?.label?.text).toBe("1 Gbit/s");
  });
  it("draws an online service connected to Internet as purple dots", async () => {
    const { ONLINE_SERVICE_COLOR } = await import("../../src/domain/catalog");
    const { p } = setup({ type: "Fibre monomode", color: "#eab308" });
    p.devices[1] = { ...p.devices[1], type: "saas" };
    const svg = renderProjectSvg(p).svg;
    expect(svg).toContain(`stroke="${ONLINE_SERVICE_COLOR.light}"`);
    expect(svg).toMatch(/data-connection="acces"[^>]*stroke-linecap="round"[^>]*stroke-dasharray="0\.1 5"/);
  });
});
