import { describe, expect, it } from "vitest";
import { blankProject, makeDevice, parseProject } from "../../src/domain/model";
import { domainExpiry } from "../../src/domain/domains";
import { linkKind } from "../../src/domain/catalog";
import { dimensions } from "../../src/domain/racks";
import { renderProjectSvg } from "../../src/features/topology/exportSvg";

describe("Nom de domaine", () => {
  const today = new Date(2026, 10, 4);
  it("flags an expiry that is near (30 days) or past", () => {
    const domain = (expires?: string) => ({ ...makeDevice("domain", "example.com"), expires });
    expect(domainExpiry(domain(), today)).toBeUndefined();
    expect(domainExpiry(domain("2027-05-12"), today)?.state).toBe("ok");
    expect(domainExpiry(domain("2026-11-20"), today)).toMatchObject({ state: "soon", days: 16 });
    expect(domainExpiry(domain("2026-11-01"), today)?.state).toBe("expired");
  });
  it("relie un domaine aux services par un lien logique", () => {
    const domain = makeDevice("domain", "example.com");
    const tuta = makeDevice("saas", "Tuta");
    expect(linkKind([domain, tuta], { source: domain.id, target: tuta.id })).toBe("service");
  });
  it("loads, shows its expiry and grows by one row when it is set", () => {
    const p = blankProject();
    const domain = { ...makeDevice("domain", "example.com"), manufacturer: "OVH", model: "Infomaniak DNS", expires: "2027-05-12" };
    p.devices.push(domain);
    p.view.positions[domain.id] = { x: 0, y: 0 };
    expect(parseProject(JSON.parse(JSON.stringify(p))).devices[0].expires).toBe("2027-05-12");
    expect(() => parseProject({ ...p, devices: [{ ...domain, expires: "12/05/2027" }] })).toThrow();
    expect(dimensions(domain).height).toBe(96);
    expect(renderProjectSvg(p).svg).toContain(">Expire le 12/05/2027</text>");
  });
});
