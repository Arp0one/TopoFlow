import { test, expect } from "@playwright/test";

test("The erase-all button says it only touches TopoFlow, asks first, then starts afresh", async ({ page }) => {
  await page.goto("/app/");
  await page.evaluate(() => localStorage.setItem("unrelated-site-key", "kept"));
  await page
    .getByRole("button", { name: /Mes projets/ })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "Mes projets" });
  const erase = dialog.getByRole("button", { name: "Supprimer toutes les données" });
  await expect(erase).toHaveAttribute("title", /le reste du navigateur n’est pas touché/);
  await erase.click();
  const confirm = dialog.getByRole("alertdialog", { name: "Confirmer la suppression" });
  await expect(confirm).toContainText("Vous êtes sur le point de tout effacer. Projets, logos et préférences seront supprimés.");
  // The confirmation takes the button's place.
  await expect(erase).toHaveCount(0);
  // Cancelling keeps everything.
  await confirm.getByRole("button", { name: "Annuler" }).click();
  await expect(confirm).toHaveCount(0);
  await erase.click();
  await dialog.getByRole("button", { name: "Tout effacer", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Toutes les données TopoFlow de ce navigateur ont été effacées.");
  // Only TopoFlow's own keys are removed.
  expect(await page.evaluate(() => localStorage.getItem("unrelated-site-key"))).toBe("kept");
});
