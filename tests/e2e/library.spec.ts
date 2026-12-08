import { test, expect } from "@playwright/test";
import { demoProject } from "../fixtures/demo";

test("categories collapse, search reveals matches, hiding the library expands the canvas", async ({ page }) => {
  await page.goto("/app/");
  const library = page.getByRole("complementary", {
    name: "Bibliothèque d’équipements",
  });
  await library.getByRole("button", { name: /^Réseau \d/ }).click();
  await expect(library.getByRole("button", { name: "Ajouter : Pare-feu", exact: true })).toBeHidden();
  await page.getByLabel("Rechercher un équipement").fill("securite");
  await expect(library.getByRole("button", { name: "Ajouter : Pare-feu", exact: true })).toBeVisible();
  await page.getByLabel("Effacer la recherche").click();
  await expect(library.getByRole("button", { name: "Ajouter : Pare-feu", exact: true })).toBeHidden();
  const before = (await page.locator(".canvas").boundingBox())!.width;
  await page.getByLabel("Replier la bibliothèque", { exact: true }).click();
  await expect(library).toBeHidden();
  expect((await page.locator(".canvas").boundingBox())!.width).toBeGreaterThan(before + 200);
  await page.getByLabel("Afficher la bibliothèque", { exact: true }).click();
  await expect(library).toBeVisible();
  await expect(library.getByRole("button", { name: "Ajouter : Pare-feu", exact: true })).toBeHidden();
  await library.getByRole("button", { name: /^Réseau \d/ }).click();
  await page.screenshot({ path: "test-results/library.png", fullPage: true });
});

test("replacing a selected switch preserves connections and ports, is undoable and saves", async ({ page }) => {
  const p = demoProject();
  p.name = "Remplacement";
  const sw = p.devices.find((d) => d.type === "switch")!;
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  await page.locator("input[type=file]").setInputFiles({
    name: "demo.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  const node = page.locator(`.react-flow__node[data-id="${sw.id}"]`);
  const position = await node.evaluate((el) => (el as HTMLElement).style.transform);
  await node.click();
  await page.getByLabel("Type", { exact: true }).selectOption({ label: "Pare-feu" });
  await expect(page.locator(".selection-heading small")).toHaveText("Pare-feu");
  await expect(page.getByLabel("Nom de l’équipement")).toHaveValue(sw.name);
  await expect(page.getByLabel("IP / masque")).toHaveValue(new RegExp(`^${sw.ip.replace(/\./g, "\\.")}`));
  expect(await node.evaluate((el) => (el as HTMLElement).style.transform)).toBe(position);
  await expect(page.locator(".device-node")).toHaveCount(8);
  await expect(page.locator(".react-flow__edge")).toHaveCount(p.connections.length);
  await page.getByLabel("Annuler", { exact: true }).click();
  await expect(page.locator(".selection-heading small")).toHaveText("Commutateur");
  await page.getByLabel("Rétablir", { exact: true }).click();
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  // Ports survive the type change (they are edited in Racks, not shown in the inspector).
  const savedPorts = await page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("topoflow");
      request.onsuccess = () => resolve(request.result);
    });
    const projects = await new Promise<{ devices: { id: string; ports: unknown[] }[] }[]>((resolve) => {
      const request = db.transaction("projects").objectStore("projects").getAll();
      request.onsuccess = () => resolve(request.result);
    });
    return projects.flatMap((project) => project.devices).find((device) => device.id === id)?.ports.length;
  }, sw.id);
  expect(savedPorts).toBe(sw.ports.length);
  await page.reload();
  await node.click();
  await expect(page.locator(".selection-heading small")).toHaveText("Pare-feu");
  await page.getByRole("button", { name: "Ajouter : Routeur", exact: true }).click();
  await expect(page.locator(".device-node")).toHaveCount(9);
  await expect(node.locator(".device-kind-firewall")).toBeVisible();
});

test("library search finds the home devices and no UPS, which belongs to the Racks", async ({ page }) => {
  await page.goto("/app/");
  const search = page.getByRole("textbox", { name: "Rechercher un équipement" });
  await search.fill("thermostat");
  await expect(page.getByRole("button", { name: "Ajouter : Objet connecté", exact: true })).toBeVisible();
  await search.fill("console");
  await expect(page.getByRole("button", { name: "Ajouter : TV", exact: true })).toBeVisible();
  await search.fill("radio");
  await expect(page.getByRole("button", { name: "Ajouter : Pont radio", exact: true })).toBeVisible();
  await search.fill("saas");
  await expect(page.getByRole("button", { name: "Ajouter : Service cloud", exact: true })).toBeVisible();
  await search.fill("onduleur");
  await expect(page.getByText("Aucun équipement trouvé.")).toBeVisible();
});
