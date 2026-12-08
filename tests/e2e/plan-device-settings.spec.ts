import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const demo = readFileSync(new URL("../../examples/demo-en.json", import.meta.url));

test("on a plan, clicking an access point opens its settings: the announced area changes the coverage", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles({ name: "demo.json", mimeType: "application/json", buffer: demo });
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  // The scale shows with the ruler only; the view settings are in the « Affichage » menu.
  await expect(page.getByLabel("Pixels par mètre")).toHaveCount(0);
  await page.getByRole("button", { name: "Calibrer l’échelle" }).click();
  await expect(page.getByLabel("Pixels par mètre")).toHaveValue("50");
  await page.keyboard.press("Escape");
  await page.getByLabel("Affichage", { exact: true }).click();
  await page.getByRole("button", { name: "Couverture Wi-Fi" }).click();
  await expect(page.getByRole("button", { name: "Couverture Wi-Fi" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Bande Wi-Fi")).toHaveValue("5");
  await page.keyboard.press("Escape");
  const zone = page.locator(".plan-wifi-zones circle").first();
  const radius = Number(await zone.getAttribute("r"));

  await page.locator(".plan-device.plan-ap").filter({ hasText: "Open space access point" }).click();
  const settings = page.getByRole("region", { name: "Réglages : Open space access point" });
  await expect(settings).toBeVisible();
  const area = settings.getByLabel("Surface couverte annoncée (m²)");
  await expect(area).toHaveValue("250");
  await area.fill("125");
  await area.press("Enter");
  await expect(page.locator(".plan-wifi-zones text").first()).toContainText("125 m²");
  // Half the area: the radius shrinks by √2.
  await expect.poll(async () => Number(await zone.getAttribute("r"))).toBeCloseTo(radius / Math.SQRT2, 0);
  // The power is not used with an announced area.
  await expect(settings.getByLabel("Puissance d’émission (dBm)")).toHaveCount(0);

  // Cameras open from the list too; Escape closes the settings.
  await page.locator(".plan-inventory-device", { hasText: "Entrance camera" }).click();
  await expect(page.getByRole("region", { name: "Réglages : Entrance camera" }).getByLabel("Angle de vue (°)")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".plan-device-settings")).toHaveCount(0);
});
