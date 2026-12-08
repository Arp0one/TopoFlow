import { test, expect, type Page } from "@playwright/test";

/**
 * The file picker is a window of the system, out of reach of the tests: it is replaced by a real
 * file handle from the browser's private file system, which behaves like a file of the computer.
 */
async function fakePickers(page: Page) {
  await page.addInitScript(() => {
    const handle = async () => (await navigator.storage.getDirectory()).getFileHandle("projet.topoflow.json", { create: true });
    Object.assign(window, { showSaveFilePicker: handle, showOpenFilePicker: async () => [await handle()] });
  });
}
const fileContent = (page: Page) =>
  page.evaluate(async () => {
    const dir = await navigator.storage.getDirectory();
    return (await (await dir.getFileHandle("projet.topoflow.json")).getFile()).text();
  });

test("a project is saved in its file, follows the changes and finds its file again after a reload", async ({ page }) => {
  await fakePickers(page);
  await page.goto("/app/");
  const status = page.locator(".save-status");
  await expect(status).toHaveText("Enregistrer sous…");
  await status.click();
  await expect(status).toHaveText("Enregistré");
  await expect(status).toHaveAttribute("title", "Enregistré dans projet.topoflow.json");

  const width = (await status.boundingBox())!.width;
  await page.getByRole("button", { name: "Ajouter : Commutateur", exact: true }).click();
  await expect(status).toHaveText("En cours…");
  // The header does not move at each save.
  expect((await status.boundingBox())!.width).toBe(width);
  await expect(status).toHaveText("Enregistré");
  await expect.poll(async () => JSON.parse(await fileContent(page)).devices.length).toBe(1);

  await page.reload();
  await expect(page.locator(".save-status")).toHaveText("Enregistré");
});

test("Ctrl S asks where to save a project that has no file yet", async ({ page }) => {
  await fakePickers(page);
  await page.goto("/app/");
  await expect(page.locator(".save-status")).toHaveText("Enregistrer sous…");
  await page.keyboard.press("Control+s");
  await expect(page.locator(".save-status")).toHaveText("Enregistré");
});

test("a project opened from a file stays saved in that file", async ({ page }) => {
  await fakePickers(page);
  await page.goto("/app/");
  await expect(page.locator(".save-status")).toHaveText("Enregistrer sous…");
  await page.locator(".save-status").click();
  await page.getByLabel("Nom du projet").fill("mon-site");
  await page.getByLabel("Nom du projet").press("Enter");
  await expect.poll(async () => JSON.parse(await fileContent(page)).name).toBe("mon-site");
  await page.getByRole("button", { name: "Mes projets" }).first().click();
  await page.getByRole("button", { name: "Ouvrir un fichier" }).click();
  await expect(page.getByLabel("Nom du projet")).toHaveValue("mon-site");
  await expect(page.locator(".save-status")).toHaveText("Enregistré");
});

test("the menu of a saved project shows its file and offers to save elsewhere or unlink", async ({ page }) => {
  await fakePickers(page);
  await page.goto("/app/");
  await expect(page.locator(".save-status")).toHaveText("Enregistrer sous…");
  await page.locator(".save-status").click();
  await expect(page.locator(".save-status")).toHaveText("Enregistré");
  await page.locator(".save-status").click();
  const menu = page.getByRole("menu", { name: "Fichier du projet" });
  await expect(menu).toContainText("projet.topoflow.json");
  await expect(menu.getByRole("menuitem", { name: "Enregistrer sous…" })).toBeVisible();
  await menu.getByRole("menuitem", { name: "Dissocier ce fichier" }).click();
  await expect(page.locator(".save-status")).toHaveText("Enregistrer sous…");
});

test("without file saving (Firefox, Safari), no save button: Exporter does the job, Ctrl S downloads", async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  });
  await page.goto("/app/");
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await expect(page.locator(".save-status")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  expect((await download).suggestedFilename()).toMatch(/\.topoflow\.json$/);
  await page.getByRole("button", { name: "Mes projets" }).first().click();
  await expect(page.getByRole("button", { name: "Ouvrir un fichier" })).toHaveCount(0);
});

test("Ctrl S works from a field, saves what was just typed and replaces the browser's own dialog", async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as unknown as { showSaveFilePicker?: unknown }).showSaveFilePicker;
  });
  await page.goto("/app/");
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  const name = page.getByRole("textbox", { name: "Nom du projet" });
  await name.fill("site-lyon");
  const download = page.waitForEvent("download");
  await name.press("Control+s");
  const file = await download;
  expect(file.suggestedFilename()).toBe("site-lyon.topoflow.json");
  const fs = await import("node:fs/promises");
  expect(JSON.parse(await fs.readFile((await file.path())!, "utf8")).name).toBe("site-lyon");
});
