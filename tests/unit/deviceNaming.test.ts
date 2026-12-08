import { describe, expect, it } from "vitest";
import { isDefaultDeviceName, localizedDeviceName, makeDevice } from "../../src/domain/model";

describe("device names", () => {
  it("a default name follows the interface language", () => {
    const device = { ...makeDevice("saas", "Service cloud 2"), autoNamed: undefined };
    expect(isDefaultDeviceName(device)).toBe(true);
    expect(localizedDeviceName(device, "Cloud service")).toBe("Cloud service 2");
  });

  it("a name chosen by the user is kept", () => {
    const device = { ...makeDevice("saas", "Microsoft 365"), autoNamed: undefined };
    expect(localizedDeviceName(device, "Cloud")).toBe("Microsoft 365");
  });
});
