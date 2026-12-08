import { describe, expect, it } from "vitest";
import { applyInventory, parseCsv, previewInventory } from "../../src/domain/inventoryImport";
import { blankProject, makeDevice, parseProject } from "../../src/domain/model";

describe("inventory import", () => {
  it("reads semicolons, commas and quoted cells", () => {
    expect(parseCsv("a;b\n1;2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
    expect(parseCsv('a,b\n"x, y",2')).toEqual([
      ["a", "b"],
      ["x, y", "2"],
    ]);
  });

  it("recognises French and English columns, and types by code or name", () => {
    const { rows } = previewInventory(blankProject("p"), "Nom;Type;Adresse IP;Numéro de série\nFW;Pare-feu;10.0.0.1;SN1\nSW;switch;;");
    expect(rows[0]).toMatchObject({ name: "FW", deviceType: "firewall", ip: "10.0.0.1", serial: "SN1" });
    expect(rows[1].deviceType).toBe("switch");
  });

  it("skips lines without a name, and devices already there", () => {
    const p = blankProject("p");
    p.devices.push(makeDevice("switch", "SW"));
    p.view.positions[p.devices[0].id] = { x: 0, y: 0 };
    const { rows, skipped } = previewInventory(p, "name,type\nSW,switch\n,router\nNEW,router");
    expect(rows.map((row) => row.name)).toEqual(["NEW"]);
    expect(skipped).toHaveLength(2);
  });

  it("adds devices and their sites in a project that still opens", () => {
    const p = blankProject("p");
    const { rows } = previewInventory(p, "name;type;site\nA;router;Paris\nB;Imprimante 3D;Paris");
    const next = applyInventory(p, rows);
    expect(next.devices.filter((device) => device.type === "site")).toHaveLength(1);
    expect(next.devices.find((device) => device.name === "B")).toMatchObject({ type: "custom", customType: "Imprimante 3D" });
    expect(() => parseProject(next)).not.toThrow();
  });

  it("does not let a site belong to a site", () => {
    const p = blankProject("p");
    const next = applyInventory(p, previewInventory(p, "name;type;site\nParis;site;Paris").rows);
    expect(() => parseProject(next)).not.toThrow();
  });

  it("skips a line too long for a project, and keeps the others", () => {
    const p = blankProject("p");
    const { rows, skipped } = previewInventory(p, `name;notes;site\nA;${"x".repeat(30000)};\nB;;${"y".repeat(20000)}\nC;ok;`);
    expect(rows.map((row) => row.name)).toEqual(["C"]);
    expect(skipped.map((line) => line.reason)).toEqual(["Texte trop long", "Texte trop long"]);
  });
});
