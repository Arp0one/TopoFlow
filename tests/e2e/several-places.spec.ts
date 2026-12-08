import { test, expect, type Page } from "@playwright/test";

/** The same project changed in two places, another tab or its file: nothing is lost without a question. */

const add = (page: Page, name: string) => page.getByRole("button", { name: `Ajouter : ${name}`, exact: true }).click();
const devices = (page: Page) => page.locator(".react-flow__node-device");
const saved = (page: Page) => expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
/** Keeps this tab from hearing the others, as when both change the project at the same moment. */
const deaf = (page: Page) =>
  page.addInitScript(() => {
    Object.assign(window, { BroadcastChannel: undefined });
  });
const historyCount = async (page: Page) => {
  await page.getByRole("button", { name: "Mes projets", exact: true }).click();
  await page.getByRole("button", { name: "Historique" }).first().click();
  return page.locator(".history-dialog li");
};

test("a tab follows what another one saves, and nothing is lost", async ({ page, context }) => {
  await page.goto("/app/");
  await add(page, "Commutateur");
  await saved(page);
  const other = await context.newPage();
  await other.goto("/app/");
  await expect(devices(other)).toHaveCount(1);

  await add(page, "Routeur");
  await expect(devices(other)).toHaveCount(2);
  await add(other, "Pare-feu");
  await expect(devices(page)).toHaveCount(3);
  await saved(page);
  await page.reload();
  await expect(devices(page)).toHaveCount(3);
});

test("opening the project in a second tab leaves the first one's undo alone", async ({ page, context }) => {
  await page.goto("/app/");
  await add(page, "Commutateur");
  await saved(page);
  const other = await context.newPage();
  await other.goto("/app/");
  await expect(devices(other)).toHaveCount(1);
  await saved(other);
  await page.bringToFront();
  await page.locator(".react-flow__pane").click({ position: { x: 500, y: 60 } });
  await page.keyboard.press("Control+z");
  await expect(devices(page)).toHaveCount(0);
});

for (const keep of ["mine", "theirs"] as const)
  test(`two tabs changing the project at once: the person chooses (${keep})`, async ({ page, context }) => {
    await deaf(page);
    await page.goto("/app/");
    await add(page, "Commutateur");
    await saved(page);
    const other = await context.newPage();
    await other.goto("/app/");
    await add(other, "Routeur");
    await add(other, "Pare-feu");
    await saved(other);

    await add(page, "Serveur");
    const dialog = page.getByRole("dialog", { name: "Projet modifié dans un autre onglet" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: keep === "mine" ? "Garder ma version" : "Prendre la version de l’autre onglet" }).click();
    await expect(dialog).toHaveCount(0);
    await saved(page);
    await expect(devices(page)).toHaveCount(keep === "mine" ? 2 : 3);
    // The version set aside can be restored.
    await expect((await historyCount(page)).first()).toContainText(`${keep === "mine" ? 3 : 2} équipement`);
    await page.reload();
    await expect(devices(page)).toHaveCount(keep === "mine" ? 2 : 3);
  });

/** The picker gives a real file of the browser's private file system, see project-file.spec.ts. */
async function linkedProject(page: Page) {
  await page.addInitScript(() => {
    const handle = async () => (await navigator.storage.getDirectory()).getFileHandle("projet.topoflow.json", { create: true });
    Object.assign(window, { showSaveFilePicker: handle, showOpenFilePicker: async () => [await handle()] });
  });
  await page.goto("/app/");
  await add(page, "Commutateur");
  await page.locator(".save-status").click();
  await expect(page.locator(".save-status")).toHaveText("Enregistré");
}
const file = (page: Page) =>
  page.evaluate(async () => {
    const dir = await navigator.storage.getDirectory();
    return JSON.parse(await (await (await dir.getFileHandle("projet.topoflow.json")).getFile()).text());
  });
const changeFile = (page: Page, change: "rename" | "break" | "touch") =>
  page.evaluate(async (kind) => {
    const handle = await (await navigator.storage.getDirectory()).getFileHandle("projet.topoflow.json");
    const text = await (await handle.getFile()).text();
    const writable = await handle.createWritable();
    await writable.write(
      kind === "touch" ? text : kind === "break" ? "plus un projet" : JSON.stringify({ ...JSON.parse(text), name: "du-collegue" }),
    );
    await writable.close();
  }, change);

for (const keep of ["mine", "theirs"] as const)
  test(`a file changed elsewhere is not overwritten before a choice (${keep})`, async ({ page }) => {
    await linkedProject(page);
    await changeFile(page, "rename");
    await add(page, "Routeur");
    const dialog = page.getByRole("dialog", { name: "Fichier modifié ailleurs" });
    await expect(dialog).toBeVisible();
    expect((await file(page)).name).toBe("du-collegue");
    // Put off: the file stays as it is, and the header brings the question back.
    await page.keyboard.press("Escape");
    await add(page, "Serveur");
    await saved(page);
    await page.waitForTimeout(1200);
    expect((await file(page)).name).toBe("du-collegue");
    await page.locator(".save-status").click();
    await dialog.getByRole("button", { name: keep === "mine" ? "Garder ma version" : "Ouvrir la version du fichier" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(".save-status")).toHaveText("Enregistré");
    await expect(devices(page)).toHaveCount(keep === "mine" ? 3 : 1);
    await expect.poll(async () => (await file(page)).devices.length).toBe(keep === "mine" ? 3 : 1);
    expect((await file(page)).name).toBe(keep === "mine" ? "nouveau-projet" : "du-collegue");
    await expect((await historyCount(page)).first()).toContainText(`${keep === "mine" ? 1 : 3} équipement`);
  });

test("a file changed while TopoFlow was closed is noticed on opening; a new date alone is not a change", async ({ page }) => {
  await linkedProject(page);
  await changeFile(page, "touch");
  await page.reload();
  await expect(page.locator(".save-status")).toHaveText("Enregistré");
  await add(page, "Routeur");
  await expect.poll(async () => (await file(page)).devices.length).toBe(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await expect(page.locator(".save-status")).toHaveText("Enregistré");
  await changeFile(page, "break");
  await page.reload();
  const dialog = page.getByRole("dialog", { name: "Fichier modifié ailleurs" });
  await dialog.getByRole("button", { name: "Ouvrir la version du fichier" }).click();
  await expect(page.getByText("Le fichier n’a pas pu être lu comme un projet TopoFlow.")).toBeVisible();
  await expect(devices(page)).toHaveCount(2);
});

test("two tabs of a project with a file keep it up to date without a false alarm", async ({ page, context }) => {
  await linkedProject(page);
  const other = await context.newPage();
  await other.goto("/app/");
  await expect(other.locator(".save-status")).toHaveText("Enregistré");
  await add(page, "Routeur");
  await expect(devices(other)).toHaveCount(2);
  await add(other, "Serveur");
  await expect(devices(page)).toHaveCount(3);
  await expect.poll(async () => (await file(page)).devices.length).toBe(3);
  await page.waitForTimeout(1500);
  for (const tab of [page, other]) {
    await expect(tab.getByRole("dialog")).toHaveCount(0);
    await expect(tab.locator(".save-status")).toHaveText("Enregistré");
  }
});
