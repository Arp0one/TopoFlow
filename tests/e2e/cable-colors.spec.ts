import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { blankProject, makeDevice } from "../../src/domain/model";

const project = () => {
  const p = blankProject("couleurs-cables");
  const [a, b, c, d] = ["FW-01", "SW-01", "SITE-A", "SITE-B"].map((name, index) =>
    makeDevice(index < 2 ? (index ? "switch" : "firewall") : "site", name),
  );
  p.devices.push(a, b, c, d);
  [a, b, c, d].forEach((device, index) => (p.view.positions[device.id] = { x: (index % 2) * 420, y: Math.floor(index / 2) * 360 }));
  const link = (id: string, source: string, target: string, type: string, color: string) =>
    ({ id, source, target, sourceSide: "right", targetSide: "left", type, label: id, color, width: 2, dashed: false }) as never;
  p.connections.push(
    link("eth", a.id, b.id, "RJ45 cuivre", "#4b8293"),
    link("vpn", c.id, d.id, "VPN site-à-site", "#147d79"),
    link("custom", a.id, d.id, "Fibre monomode", "#e11d48"),
  );
  return p;
};

const stroke = (page: import("@playwright/test").Page, label: string) =>
  page
    .locator(".react-flow__edge")
    .filter({ has: page.locator(".react-flow__edge-text", { hasText: label }) })
    .locator(".react-flow__edge-path")
    .first()
    .evaluate((path) => [getComputedStyle(path).stroke, getComputedStyle(path).strokeDasharray]);

test("cable colours: new defaults per theme, custom colour kept, VPN dashed, SVG export", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project())) });
  await expect.poll(() => stroke(page, "eth")).toEqual(["rgb(14, 165, 233)", "none"]);
  const [vpnLight, vpnDash] = await stroke(page, "vpn");
  expect(vpnLight).toBe("rgb(249, 115, 22)");
  expect(vpnDash).not.toBe("none");
  expect((await stroke(page, "custom"))[0]).toBe("rgb(225, 29, 72)");

  await page.getByRole("button", { name: "Passer en mode sombre" }).click();
  await expect.poll(() => stroke(page, "eth")).toEqual(["rgb(56, 189, 248)", "none"]);
  expect((await stroke(page, "vpn"))[0]).toBe("rgb(251, 146, 60)");
  expect((await stroke(page, "custom"))[0]).toBe("rgb(225, 29, 72)");

  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Dessin SVG" }).click();
  const svg = await readFile((await (await download).path())!, "utf8");
  expect(svg).toContain('stroke="#0ea5e9"');
  expect(svg).toContain('stroke="#f97316"');
  expect(svg).toContain('stroke="#e11d48"');
});
