import { describe, expect, it } from "vitest";
import { lifecycleAlert } from "../../src/domain/lifecycle";

const today = new Date(2026, 10, 7);

describe("lifecycle alerts", () => {
  it("stays quiet when nothing ends soon", () => {
    expect(lifecycleAlert({}, today)).toBeUndefined();
    expect(lifecycleAlert({ warrantyEnd: "2028-01-01" }, today)).toBeUndefined();
  });

  it("warns within 90 days, and once the date has passed", () => {
    expect(lifecycleAlert({ supportEnd: "2026-12-01" }, today)).toMatchObject({ kind: "support", state: "soon" });
    expect(lifecycleAlert({ warrantyEnd: "2026-10-01" }, today)).toMatchObject({ kind: "warranty", state: "expired" });
  });

  it("shows the nearest of the two ends", () => {
    expect(lifecycleAlert({ warrantyEnd: "2026-12-20", supportEnd: "2026-11-20" }, today)?.kind).toBe("support");
  });
});
