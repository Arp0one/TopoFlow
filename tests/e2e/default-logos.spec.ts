import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { blankProject, makeDevice } from "../../src/domain/model";

test("default logos are chosen in one click, referenced in JSON and inlined in SVG exports", async ({ page }) => {
  const project = blankProject("logos-par-defaut");
  const firewall = makeDevice("firewall", "FW-01");
  project.devices.push(firewall);
  project.view.positions[firewall.id] = { x: 100, y: 100 };
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "logos.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
  await page.locator(".react-flow__node").filter({ hasText: "FW-01" }).click();
  // The logos open from the properties, and close on the one chosen.
  await page.getByRole("button", { name: "Choisir un logo" }).click();
  await page.getByRole("radio", { name: "Ubiquiti" }).click();
  await expect(page.getByRole("radio", { name: "Ubiquiti" })).toHaveCount(0);
  await expect(page.locator(".logo-field-name")).toHaveText("Ubiquiti");
  await expect(page.locator(".diagram-equipment.has-brand-logo img[src='/logos/brands/ubiquiti.png']")).toHaveCount(1);

  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const json = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger le projet" }).click();
  const saved = JSON.parse(await readFile(await (await json).path(), "utf8"));
  expect(saved.icons).toEqual([]);
  expect(saved.devices[0].iconId).toBe("default:ubiquiti");

  const svg = page.waitForEvent("download");
  await page.getByRole("button", { name: "Dessin SVG" }).click();
  const drawing = await readFile(await (await svg).path(), "utf8");
  expect(drawing).toContain('href="data:image/png;base64,');
  expect(drawing).not.toContain("/logos/brands/");

  await page.keyboard.press("Escape");
  await page.locator(".react-flow__node").filter({ hasText: "FW-01" }).click();
  await page.getByRole("button", { name: "Changer le logo" }).click();
  await page.getByRole("radio", { name: "Aucun logo" }).click();
  await expect(page.locator(".diagram-equipment.has-brand-logo")).toHaveCount(0);
});

test("a device referencing a removed default logo falls back to its type icon", async ({ page }) => {
  const project = blankProject("ancien-logo");
  const firewall = makeDevice("firewall", "FW-01");
  firewall.iconId = "default:operateur-fibre";
  project.devices.push(firewall);
  project.view.positions[firewall.id] = { x: 100, y: 100 };
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "logos.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
  const node = page.locator(".react-flow__node").filter({ hasText: "FW-01" });
  await expect(node).toBeVisible();
  await expect(page.locator(".diagram-equipment.has-brand-logo")).toHaveCount(0);
  await expect(node.locator(".network-symbol")).toBeVisible();
});
