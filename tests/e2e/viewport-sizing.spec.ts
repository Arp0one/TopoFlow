import { test, expect } from "@playwright/test";

test("new diagrams keep 75% zoom, exact zoom persists and fitting stays restrained", async ({ page }) => {
  await page.goto("/app/");
  await expect(page.getByLabel("Zoom (%)")).toHaveValue("75");
  await page.getByRole("button", { name: "Ajouter : Commutateur", exact: true }).click();
  await expect(page.getByLabel("Zoom (%)")).toHaveValue("75");
  await page.getByLabel("Zoom (%)").fill("60");
  await page.getByLabel("Zoom (%)").press("Enter");
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(page.getByLabel("Zoom (%)")).toHaveValue("60");
  await page.getByLabel("Ajuster à la vue").click();
  await expect(page.getByLabel("Zoom (%)")).toHaveValue("100");
  await page.getByRole("button", { name: "Mes projets", exact: true }).click();
  await page.getByRole("button", { name: "Nouveau projet", exact: true }).click();
  await page.getByRole("button", { name: "Créer le projet", exact: true }).click();
  await expect(page.getByLabel("Zoom (%)")).toHaveValue("75");
});

test("pixel size matches the actual rendered bounds", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: "Ajouter : Serveur", exact: true }).click();
  await page.getByText("Taille sur le schéma").click();
  await page.getByLabel("Largeur (px)").fill("360");
  await page.getByLabel("Largeur (px)").press("Enter");
  await page.getByLabel("Hauteur (px)").fill("160");
  await page.getByLabel("Hauteur (px)").press("Enter");
  const server = page.locator(".device-kind-server");
  await expect(server).toHaveCSS("width", "360px");
  await expect(server).toHaveCSS("height", "160px");
});
