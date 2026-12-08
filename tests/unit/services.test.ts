import { describe, expect, it } from "vitest";
import { makeDevice } from "../../src/domain/model";

describe("Cards with many services", () => {
  it("widen to show every service, by even squares", async () => {
    const { dimensions, servicesWidth } = await import("../../src/domain/racks");
    const server = makeDevice("server", "SRV");
    expect(dimensions(server).width).toBe(server.width ?? 210);
    const many = {
      ...server,
      services: ["Nextcloud", "Docker", "Home Assistant", "Proxmox Backup Server", "Jellyfin"].map((name, i) => ({ id: `s${i}`, name })),
    };
    const wide = dimensions(many).width;
    expect(wide).toBeGreaterThan(server.width ?? 210);
    expect(wide % 64).toBe(0);
    expect(wide).toBe(servicesWidth(many));
  });
});
