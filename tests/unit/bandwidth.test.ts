import { describe, expect, it } from "vitest";
import { bandwidthIssue, parseBandwidth } from "../../src/domain/bandwidth";
import { blankProject, makeDevice, makePort, type Connection, type Port, type Project } from "../../src/domain/model";

const withPort = (name: string, type: Port["type"]) => {
  const device = makeDevice("switch", name);
  device.id = name;
  device.ports = [{ ...makePort("1"), type }];
  return device;
};
const cable = (patch: Partial<Connection> = {}): Connection => ({
  id: "c",
  source: "a",
  target: "b",
  sourceSide: "right",
  targetSide: "left",
  type: "RJ45 cuivre",
  label: "",
  color: "#0ea5e9",
  width: 2,
  dashed: false,
  ...patch,
});
const project = (...connections: Connection[]): Project => {
  const p = blankProject("p");
  p.devices.push(withPort("a", "RJ45"), withPort("b", "SFP+"));
  p.connections.push(...connections);
  return p;
};

describe("cable bandwidth", () => {
  it("reads the usual ways of writing it", () => {
    expect(parseBandwidth("1 Gbit/s")).toBe(1000);
    expect(parseBandwidth("10G")).toBe(10000);
    expect(parseBandwidth("2,5 Gb/s")).toBe(2500);
    expect(parseBandwidth("500 Mbit/s")).toBe(500);
    expect(parseBandwidth("rapide")).toBeUndefined();
  });

  it("flags a bandwidth the ports cannot reach, and only then", () => {
    const fast = cable({ bandwidth: "10 Gbit/s" });
    expect(bandwidthIssue(project(fast), fast)?.device.name).toBe("a");
    const fine = cable({ bandwidth: "1 Gbit/s" });
    expect(bandwidthIssue(project(fine), fine)).toBeUndefined();
  });

  it("adds up the cables of an aggregate", () => {
    const first = cable({ id: "c1", bandwidth: "2 Gbit/s", aggregate: "LAG1" });
    const second = cable({ id: "c2", bandwidth: "2 Gbit/s", aggregate: "LAG1" });
    expect(bandwidthIssue(project(first, second), first)).toBeUndefined();
  });
});
