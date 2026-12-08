import { describe, expect, it } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";
import { diffProjects } from "../../src/domain/projectDiff";
import { redactProject } from "../../src/domain/redaction";

describe("version comparison", () => {
  it("names the devices added, removed and changed", () => {
    const before = blankProject("p");
    const kept = makeDevice("switch", "Kept");
    const gone = makeDevice("switch", "Gone");
    before.devices.push(kept, gone);
    const after = { ...before, devices: [{ ...kept, ip: "10.0.0.1" }, makeDevice("router", "New")] };
    expect(diffProjects(before, after)).toMatchObject({ added: ["New"], removed: ["Gone"], changed: ["Kept"] });
  });
});

describe("customer version", () => {
  it("removes addresses, serial numbers and notes, not the diagram", () => {
    const p = blankProject("p");
    p.devices.push({ ...makeDevice("switch", "SW"), ip: "10.0.0.1", serial: "SN", notes: "secret", mac: "AA" });
    const device = redactProject(p).devices[0];
    expect(device).toMatchObject({ name: "SW", ip: "", serial: "", notes: "", mac: "" });
  });

  it("leaves out free text too, but keeps a site's address", () => {
    const p = blankProject("p");
    p.devices.push(
      { ...makeDevice("switch", "SW"), description: "core, admin/admin", extra: "secret" },
      { ...makeDevice("site", "Paris"), description: "12 rue des Lilas" },
    );
    const [device, site] = redactProject(p).devices;
    expect(device).toMatchObject({ description: "", extra: "" });
    expect(site.description).toBe("12 rue des Lilas");
  });
});
