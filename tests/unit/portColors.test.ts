import { describe, expect, it } from "vitest";
import { contrast, portSpeedPalette, portSpeedVariables, readableText } from "../../src/domain/portColors";
import { portSpeed } from "../../src/domain/ports";

describe("port colours by speed", () => {
  it("numbers read at 4.5:1 or more on every fill, dark or white as needed", () => {
    for (const { fill } of Object.values(portSpeedPalette)) expect(contrast(fill, readableText(fill))).toBeGreaterThanOrEqual(4.5);
    expect(readableText(portSpeedPalette["10g"].fill)).toBe("#ffffff");
    expect(readableText(portSpeedPalette["1g"].fill)).toBe("#0b1f14");
  });
  it("same fills in both themes; pale borders darkened by 15 % on the light theme only", () => {
    const light = portSpeedVariables(false);
    const dark = portSpeedVariables(true);
    expect(light["--speed-1g"]).toBe("#27f53c");
    expect(dark["--speed-1g"]).toBe("#27f53c");
    expect(light["--speed-100m-edge"]).toBe("#ced911");
    expect(dark["--speed-100m-edge"]).toBe("#f2ff14");
    expect(light["--speed-10g-edge"]).toBe("#be14ff");
  });
  it("SFP28 is 25G, QSFP+ 40G, SFP+ and RJ45 10G are 10G", () => {
    expect([portSpeed("SFP28"), portSpeed("QSFP+"), portSpeed("SFP+"), portSpeed("RJ45 10G"), portSpeed("RJ45 100M")]).toEqual([
      "25g",
      "40g",
      "10g",
      "10g",
      "100m",
    ]);
  });
});

describe("cable colours", () => {
  it("a cable takes the slower port's colour, outlined in a dark version of it", async () => {
    const { linkSpeed, cableColors } = await import("../../src/domain/portColors");
    expect(linkSpeed("10g", "1g")).toBe("1g");
    expect(linkSpeed("100m", "40g")).toBe("100m");
    expect(linkSpeed("25g", undefined)).toBe("25g");
    // Cords keep the hue of their speed, in the tones of real patch cords.
    expect(cableColors("10g").stroke).toBe("#9363d6");
    expect(cableColors("1g").outline).toBe("#265b30");
  });
});
