import { test, expect } from "@playwright/test";

test("project management is available from every workspace", async ({ page }) => {
  await page.goto("/app/");
  for (const workspace of ["Topologie", "Baies", "Plans", "Adressage"]) {
    await page.getByRole("button", { name: workspace, exact: true }).click();
    const projectsButton = page.getByRole("button", { name: "Mes projets", exact: true });
    await expect(projectsButton).toBeVisible();
    await projectsButton.click();
    await expect(page.getByRole("heading", { name: "Mes projets", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
  }
});
