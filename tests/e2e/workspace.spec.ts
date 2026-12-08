import { test, expect } from "@playwright/test";
import { demoProject } from "../fixtures/demo";

test("workspace expands and hand pans without moving equipment", async ({ page }) => {
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  await page.locator("input[type=file]").setInputFiles({
    name: "demo.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...demoProject(), name: "Exemple de test" })),
  });
  await expect(page.locator(".device-node")).toHaveCount(8);
  await expect(page.locator(".inspector")).toHaveCount(0);
  await expect(page.locator(".workspace-heading, .project-tag")).toHaveCount(0);
  const canvas = page.locator(".canvas");
  const wide = await canvas.boundingBox();
  const device = page.locator(".react-flow__node-device").filter({ hasText: "SW-CORE-01" });
  await device.click();
  await expect(page.getByLabel("Nom de l’équipement")).toBeVisible();
  expect((await canvas.boundingBox())!.width).toBeLessThan(wide!.width);
  await page.getByLabel("Fermer les propriétés").click();
  await expect(page.locator(".inspector")).toHaveCount(0);
  const position = await device.evaluate((el) => getComputedStyle(el).transform);
  const viewport = page.locator(".react-flow__viewport");
  const before = await viewport.getAttribute("style");
  await page.getByLabel("Outil main : déplacer la vue").click();
  await expect(page.getByLabel("Outil main : déplacer la vue")).toHaveAttribute("aria-pressed", "true");
  const box = (await device.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2 + 50, { steps: 12 });
  await page.mouse.up();
  await expect(viewport).not.toHaveAttribute("style", before!);
  await expect(device).toHaveCSS("transform", position);
  await page.getByLabel("Outil de sélection").click();
  await expect(page.getByLabel("Outil de sélection")).toHaveAttribute("aria-pressed", "true");
  await device.click();
  await expect(page.getByLabel("Nom de l’équipement")).toBeVisible();
  await page.getByLabel("Fermer les propriétés").click();
  const beforeSpace = await viewport.getAttribute("style");
  const pane = (await canvas.boundingBox())!;
  await page.keyboard.down("Space");
  await page.mouse.move(pane.x + 30, pane.y + 30);
  await page.mouse.down();
  await page.mouse.move(pane.x + 90, pane.y + 80, { steps: 12 });
  await page.mouse.up();
  await page.keyboard.up("Space");
  await expect(viewport).not.toHaveAttribute("style", beforeSpace!);
  await expect(device).toHaveCSS("transform", position);
});
