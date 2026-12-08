import { describe, expect, it } from "vitest";
import { blankProject, makeDevice } from "../../src/domain/model";
import { redundancyPeers } from "../../src/domain/redundancy";

describe("redundancy groups", () => {
  it("finds the other members of the same group and mode, whatever the case", () => {
    const p = blankProject("p");
    const a = { ...makeDevice("firewall", "A"), redundancy: { mode: "ha" as const, group: "FW" } };
    const b = { ...makeDevice("firewall", "B"), redundancy: { mode: "ha" as const, group: " fw " } };
    const stack = { ...makeDevice("switch", "C"), redundancy: { mode: "stack" as const, group: "FW" } };
    p.devices.push(a, b, stack, makeDevice("switch", "D"));
    expect(redundancyPeers(p, a).map((device) => device.name)).toEqual(["B"]);
  });

  it("gives nothing for a device outside any group", () => {
    const p = blankProject("p");
    const device = makeDevice("switch", "D");
    p.devices.push(device);
    expect(redundancyPeers(p, device)).toEqual([]);
  });
});
