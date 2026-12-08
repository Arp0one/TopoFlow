import { describe, expect, it } from "vitest";
import { makeDevice } from "../../src/domain/model";
import { dimensions } from "../../src/domain/racks";

describe("site drawn as a building", () => {
  it("a new site has the size of Internet", () => {
    expect(dimensions(makeDevice("site", "Paris"))).toEqual({ width: 256, height: 128 });
  });

  it("an older site keeps its stored size", () => {
    const site = { ...makeDevice("site", "Paris"), autoHeight: undefined, width: 210, height: 88 };
    expect(dimensions(site)).toEqual({ width: 210, height: 88 });
  });
});
