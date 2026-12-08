import { describe, expect, it } from "vitest";
import { blankProject, makeDevice, parseProject } from "../../src/domain/model";
import { deviceTypeLabel } from "../../src/domain/catalog";
import { hasDeviceProperty } from "../../src/domain/deviceProperties";

describe("free object", () => {
  it("shows its own type, or « Objet libre » when none is given", () => {
    const thing = makeDevice("custom", "Clim salle serveur");
    expect(deviceTypeLabel(thing)).toBe("Objet libre");
    expect(deviceTypeLabel({ ...thing, customType: "Climatisation" })).toBe("Climatisation");
    // The custom type only applies to free objects.
    expect(deviceTypeLabel({ ...makeDevice("switch", "S"), customType: "x" })).toBe("Commutateur");
    expect(hasDeviceProperty("custom", "customType")).toBe(true);
    expect(hasDeviceProperty("switch", "customType")).toBe(false);
  });

  it("is saved and loaded like any device", () => {
    const p = blankProject();
    const ac = { ...makeDevice("custom", "Clim"), customType: "Climatisation" };
    const printer = { ...makeDevice("custom", "Imprimante 3D"), customType: "Imprimante 3D" };
    p.devices.push(ac, printer);
    p.view.positions[ac.id] = { x: 0, y: 0 };
    p.view.positions[printer.id] = { x: 320, y: 0 };
    const loaded = parseProject(JSON.parse(JSON.stringify(p)));
    expect(loaded.devices.map((device) => device.customType)).toEqual(["Climatisation", "Imprimante 3D"]);
  });
});
