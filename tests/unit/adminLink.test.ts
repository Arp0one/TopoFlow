import { describe, expect, it } from "vitest";
import { adminLink } from "../../src/domain/deviceProperties";

describe("administration link", () => {
  it("accepts http and https addresses", () => {
    expect(adminLink({ adminUrl: "https://192.168.1.1" })).toBe("https://192.168.1.1");
    expect(adminLink({ adminUrl: "  http://nas.local:5000/ui " })).toBe("http://nas.local:5000/ui");
  });

  it("never makes a link of anything else, as an imported project could hold", () => {
    for (const adminUrl of ["", "javascript:alert(1)", "data:text/html,x", "192.168.1.1", "https://a b"])
      expect(adminLink({ adminUrl })).toBeUndefined();
  });
});
