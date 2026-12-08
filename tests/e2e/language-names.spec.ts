import { test, expect } from "@playwright/test";

test("language changes the library, properties, help and controls without translating user data", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: "Ajouter : Routeur", exact: true }).click();
  await page.getByLabel("Nom de l’équipement", { exact: true }).fill("Baie");
  await page.getByLabel("Nom de l’équipement", { exact: true }).press("Enter");
  await page.getByRole("button", { name: /^Langue/ }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: "Export", exact: true })).toBeVisible();
  await expect(page.getByLabel("Device name", { exact: true })).toHaveValue("Baie");
  await expect(page.locator(".diagram-name")).toHaveText("Baie");
  await expect(page.locator(".diagram-equipment")).toHaveAttribute("title", /^Router/);
  await page.getByLabel("Search devices").fill("server");
  await expect(page.getByRole("button", { name: "Add : Server", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Help and shortcuts", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Switch workspace: Topology, Racks, Plans, Addressing.");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByLabel("Zoom in", { exact: true })).toBeVisible();
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".diagram-name")).toHaveText("Baie");
  await page.getByRole("button", { name: /^Language/ }).press("Enter");
  await page.getByRole("menuitemradio", { name: "Français" }).press("Enter");
  await expect(page.getByRole("button", { name: "Exporter", exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
});

test("project creation rejects invalid names and creates an exact 40-character identifier", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: "Mes projets", exact: true }).click();
  await page.getByRole("button", { name: "Nouveau projet", exact: true }).click();
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("textbox", { name: "Nom du projet" });
  for (const value of ["Agence Paris", "Agence/Paris", "Siège", ""]) {
    await input.fill(value);
    await dialog.getByRole("button", { name: "Créer le projet" }).click();
    await expect(dialog).toBeVisible();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(dialog.getByRole("alert")).toContainText(value ? "sans espaces" : "Saisissez");
  }
  // Typing stops at the limit, which the counter shows.
  await input.fill("a".repeat(41));
  await expect(input).toHaveValue("a".repeat(40));
  await expect(dialog.locator("#new-project-name-counter")).toHaveText("40/40");
  await expect(dialog.locator("#new-project-name-counter")).toHaveClass(/is-full/);
  await dialog.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await page.getByRole("button", { name: "Topologie", exact: true }).click();
  await page.getByRole("button", { name: "Mes projets", exact: true }).click();
  await page.getByRole("button", { name: "Nouveau projet", exact: true }).click();
  const reopenedDialog = page.getByRole("dialog");
  const reopenedInput = reopenedDialog.getByRole("textbox", { name: "Nom du projet" });
  await expect(reopenedInput).toHaveAttribute("aria-invalid", "false");
  await expect(reopenedDialog.getByRole("alert")).toHaveCount(0);
  const valid = "Site_Paris-" + "1".repeat(40 - "Site_Paris-".length);
  await reopenedInput.fill("Agence Paris");
  await expect(reopenedDialog.getByRole("alert")).toBeVisible();
  await reopenedInput.fill(valid);
  await expect(reopenedDialog.getByRole("alert")).toHaveCount(0);
  await expect(reopenedInput).toHaveAttribute("aria-invalid", "false");
  await reopenedInput.press("Enter");
  await expect(reopenedDialog).toHaveCount(0);
  await expect(page.getByLabel("Nom du projet")).toHaveValue(valid);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(page.getByLabel("Nom du projet")).toHaveValue(valid);
});

test("English validation also protects header renaming", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: /^Langue/ }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await page.getByLabel("Project name", { exact: true }).fill("invalid name");
  await expect(page.locator("#header-project-name-error")).toContainText("without spaces");
  await expect(page.locator(".toast.error")).toHaveCount(0);
  await page.getByLabel("Project name", { exact: true }).press("Tab");
  await expect(page.locator("#header-project-name-error")).toHaveCount(0);
  await expect(page.getByLabel("Project name", { exact: true })).toHaveValue("nouveau-projet");
  await page.getByLabel("Project name", { exact: true }).focus();
  await page.getByLabel("Project name", { exact: true }).fill("new-project");
  await expect(page.locator("#header-project-name-error")).toHaveCount(0);
  await page.getByLabel("Project name", { exact: true }).press("Enter");
  await page.getByRole("button", { name: "My projects", exact: true }).click();
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Project name").fill("a".repeat(41));
  await expect(page.getByRole("dialog").getByLabel("Project name")).toHaveValue("a".repeat(40));
});
