import { test, expect } from "@playwright/test";
import { demoProject } from "../fixtures/demo";

test("starts empty and reopens the last saved project", async ({ page }) => {
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  await expect(page.locator(".device-node")).toHaveCount(0);
  await expect(page.locator(".react-flow__edge")).toHaveCount(0);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.locator(".brand").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".brand")).not.toHaveAttribute("href");
  await expect(page.getByRole("button", { name: "Enregistrer", exact: true })).toHaveCount(0);
  await expect(page.locator(".save-status")).toHaveClass(/is-saved/);
  await expect(page.locator(".app-header")).toHaveCSS("border-top-width", "0px");
  const demo = demoProject();
  await page.evaluate(async (project) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("topoflow", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["projects", "settings"], "readwrite");
      tx.objectStore("projects").put(project);
      tx.objectStore("settings").put(project.id, "active");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, demo);
  await page.reload();
  await expect(page.getByLabel("Nom du projet")).toHaveValue(demo.name);
  await expect(page.locator(".device-node").first()).toBeVisible();
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.getByLabel("Mes projets", { exact: true }).click();
  await expect(page.getByRole("dialog").getByText(demo.name, { exact: true })).toBeVisible();
});
