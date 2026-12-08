import { test, expect } from "@playwright/test";

test("help is a visual guide: a screenshot with numbered markers, short steps, topics and shortcuts", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: "Aide et raccourcis", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Prendre en main TopoFlow" });
  await expect(dialog.getByRole("heading", { name: "Démarrer" })).toBeVisible();
  // The screenshot of the topic is served and loaded.
  const picture = dialog.locator(".help-figure img");
  await expect(picture).toHaveAttribute("src", "/help/fr/start.jpg");
  await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(0);
  // One marker per step, numbered the same way.
  await expect(dialog.locator(".help-marker")).toHaveCount(4);
  await expect(dialog.locator(".help-steps li")).toHaveCount(4);
  await dialog.locator(".help-steps li").nth(2).hover();
  await expect(dialog.locator(".help-marker").nth(2)).toHaveClass(/is-highlighted/);

  await dialog.getByRole("button", { name: "Suivant" }).click();
  await expect(dialog.getByRole("heading", { name: "Topologie" })).toBeVisible();
  await expect(picture).toHaveAttribute("src", "/help/fr/topology.jpg");

  await dialog.getByRole("button", { name: "Raccourcis" }).click();
  await expect(dialog.locator(".help-figure")).toHaveCount(0);
  await expect(dialog.locator(".help-shortcuts")).toContainText("Annuler");
  await dialog.getByRole("button", { name: "Terminer" }).click();
  await expect(dialog).toHaveCount(0);
});
