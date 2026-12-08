import { test, expect } from "@playwright/test";

test("locks a topology zone without preventing selection or property access", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: "Topologie", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter : Zone", exact: true }).click();

  const zone = page.locator(".container-node");
  await expect(zone).toHaveCount(1);
  const flowNode = page.locator(".react-flow__node-container");
  await expect(flowNode).toHaveClass(/draggable/);
  const lock = page.getByRole("switch", { name: "Verrouiller la position" });
  await expect(page.getByLabel("Nom de la zone")).toHaveValue("Nouvelle zone");
  await lock.click();
  await expect(lock).toHaveAttribute("aria-checked", "true");
  await expect(flowNode).not.toHaveClass(/draggable/);
  await expect(page.getByLabel("Nom de la zone")).toBeVisible();
  await expect(page.getByLabel("Largeur")).toHaveAttribute("readonly", "");

  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await page.getByRole("button", { name: "Topologie", exact: true }).click();
  await zone.click();
  await expect(page.getByRole("switch", { name: "Verrouiller la position" })).toHaveAttribute("aria-checked", "true");
  await expect(page.locator(".react-flow__node-container")).not.toHaveClass(/draggable/);
});
