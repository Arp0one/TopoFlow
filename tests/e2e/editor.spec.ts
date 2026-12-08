import { test, expect } from "@playwright/test";
import { demoProject } from "../fixtures/demo";
test.beforeEach(async ({ page }) => {
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  await page.locator("input[type=file]").setInputFiles({
    name: "demo.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...demoProject(), name: "Exemple de test" })),
  });
  await expect(page.locator(".device-node")).toHaveCount(8);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
});
test("documentation, ports, duplication, undo and persistence", async ({ page }) => {
  await page.locator(".device-node").filter({ hasText: "SW-CORE-01" }).click();
  await expect(page.getByLabel("Nom de l’équipement")).toHaveValue("SW-CORE-01");
  await page.getByLabel("Nom de l’équipement").fill("SW-TEST-01");
  await page.getByLabel("Nom de l’équipement").press("Enter");
  // Ports, serial number, MAC and rack placement are edited in Baies / Adressage, not here.
  await expect(page.locator(".inspector .tabs")).toHaveCount(0);
  for (const label of ["Numéro de série", "Adresse MAC", "Description", "Emplacement"])
    await expect(page.locator(".inspector").getByLabel(label, { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("IP / masque")).toBeVisible();
  await page.getByRole("button", { name: "Dupliquer", exact: true }).first().click();
  await expect(page.locator(".device-node")).toHaveCount(9);
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(page.locator(".device-node")).toHaveCount(8);
  await page.getByRole("button", { name: "Rétablir", exact: true }).click();
  await expect(page.locator(".device-node")).toHaveCount(9);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(page.locator(".device-node")).toHaveCount(9);
  await expect(page.locator(".device-node").filter({ hasText: "SW-TEST-01" })).toHaveCount(2);
});
test("connect by handles, edit a cable, and delete it", async ({ page }) => {
  const source = page.locator(".react-flow__node-device").filter({ hasText: "NAS-BACKUP-01" }).locator('[data-handleid="right"]');
  const target = page.locator(".react-flow__node-device").filter({ hasText: "AP-BUREAU-01" }).locator('[data-handleid="left"]');
  const a = await source.boundingBox(),
    b = await target.boundingBox();
  await page.mouse.move(a!.x + a!.width / 2, a!.y + a!.height / 2);
  await page.mouse.down();
  await page.mouse.move(b!.x + b!.width / 2, b!.y + b!.height / 2, {
    steps: 15,
  });
  await page.mouse.up();
  await expect(page.locator(".react-flow__edge")).toHaveCount(6);
  // New cables are drawn 3 px wide by default.
  await expect(page.getByLabel("Épaisseur")).toHaveValue("3");
  await page.getByLabel("Type de liaison").selectOption("VPN site-à-site");
  await page.getByLabel("Libellé", { exact: true }).fill("Lien test");
  await page.getByLabel("Libellé", { exact: true }).press("Enter");
  // Links carry no port in the topology; the exact port is chosen in Racks.
  await expect(page.locator(".inspector").getByLabel("Port", { exact: true })).toHaveCount(0);
  await expect(page.locator(".react-flow__edge-text").filter({ hasText: "Lien test" })).toBeVisible();
  await page.getByRole("button", { name: "Supprimer la sélection", exact: true }).click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(5);
});
test("drag device, multi-select, align and undo", async ({ page }) => {
  const n = page.locator(".react-flow__node-device").filter({ hasText: "NAS-BACKUP-01" });
  const before = await n.evaluate((el) => (el as HTMLElement).style.transform);
  const box = await n.boundingBox();
  await page.mouse.move(box!.x + 60, box!.y + 30);
  await page.mouse.down();
  await page.mouse.move(box!.x + 60, box!.y + 150, { steps: 12 });
  await page.mouse.up();
  expect(await n.evaluate((el) => (el as HTMLElement).style.transform)).not.toBe(before);
  await page
    .locator(".device-node")
    .filter({ hasText: "HV-PROD-01" })
    .click({ modifiers: ["Shift"] });
  await expect(page.getByRole("heading", { name: "2 éléments" })).toBeVisible();
  await page.getByRole("button", { name: "Aligner en haut", exact: true }).last().click();
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
});
test("logo import, association, project JSON roundtrip and invalid import", async ({ page }) => {
  await page.locator(".device-node").filter({ hasText: "NAS-BACKUP-01" }).click();
  await page
    .locator(".logo-field")
    .getByRole("button", { name: /Choisir un logo|Changer le logo/ })
    .click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Importer un logo" }).click();
  await (
    await chooser
  ).setFiles({
    name: "service.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="red"/></svg>'),
  });
  await expect(page.locator(".logo-field-name")).toHaveText("service");
  await expect(page.locator(".diagram-equipment.has-brand-logo")).toHaveCount(1);
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger le projet" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await expect(page.locator(".diagram-equipment.has-brand-logo")).toHaveCount(1);
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":999}'),
  });
  await expect(page.getByRole("alert")).toContainText("version plus récente");
  await expect(page.locator(".device-node")).toHaveCount(8);
});
test("PNG PDF SVG exports are real downloadable files", async ({ page }) => {
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  for (const [name, extension] of [
    ["Image PNG", ".png"],
    ["Document PDF", ".pdf"],
    ["Dessin SVG", ".svg"],
  ]) {
    const promise = page.waitForEvent("download");
    await page.getByRole("button", { name }).click();
    const download = await promise;
    expect(download.suggestedFilename()).toMatch(new RegExp("\\" + extension + "$"));
    expect(await download.failure()).toBeNull();
    const path = await download.path();
    const fs = await import("node:fs/promises");
    const bytes = await fs.readFile(path!);
    expect(bytes.length).toBeGreaterThan(1000);
    if (extension === ".pdf") expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
    if (extension === ".png") expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  }
});
test("new project and hypervisor VM documentation", async ({ page }) => {
  await page.locator(".device-node").filter({ hasText: "HV-PROD-01" }).click();
  await page.getByRole("button", { name: "Machines virtuelles", exact: true }).click();
  await expect(page.locator(".vm-row")).toHaveCount(2);
  await page.locator(".inspector").getByRole("button", { name: "Ajouter une VM" }).click();
  await expect(page.locator(".vm-row")).toHaveCount(3);
  await page.locator(".vm-row").first().click();
  await expect(page.getByLabel("Nom de l’équipement")).toHaveValue("VM-GLPI");
  await page.getByRole("button", { name: "Mes projets" }).click();
  await page.getByRole("button", { name: "Nouveau projet", exact: true }).click();
  // The name's counter, against the limit.
  await expect(page.locator("#new-project-name-counter")).toHaveText("14/40");
  await page.getByRole("dialog").last().getByRole("textbox", { name: "Nom du projet" }).fill("Agence-Lyon");
  await expect(page.locator("#new-project-name-counter")).toHaveText("11/40");
  await page.getByRole("button", { name: "Créer le projet" }).click();
  await expect(page.locator(".device-node")).toHaveCount(0);
  await page.getByRole("button", { name: "Ajouter : Pare-feu", exact: true }).click();
  await expect(page.locator(".device-node")).toHaveCount(1);
});
test("desktop and mobile layout stay within viewport", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.screenshot({
    path: "test-results/topoflow-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("button", { name: "Exporter", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: "test-results/topoflow-mobile.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});

test("library drop and container movement preserve coordinates", async ({ page }) => {
  const libraryItem = page
    .locator(".library-row")
    .filter({ has: page.getByRole("button", { name: "Ajouter : Routeur", exact: true }) })
    .locator(".library-item");
  const canvas = page.locator(".react-flow__pane");
  // A click on the item adds nothing: the + button or a drag does.
  await libraryItem.click();
  await expect(page.locator(".device-node")).toHaveCount(8);
  await libraryItem.dragTo(canvas, { targetPosition: { x: 100, y: 120 } });
  await expect(page.locator(".device-node")).toHaveCount(9);
  await expect(page.getByLabel("Nom de l’équipement")).toHaveValue("Routeur");
  // A zone is dragged the same way.
  const zones = await page.locator(".react-flow__node-container").count();
  const zoneItem = page
    .locator(".library-row")
    .filter({ has: page.getByRole("button", { name: "Ajouter : Zone", exact: true }) })
    .locator(".library-item");
  await zoneItem.dragTo(canvas, { targetPosition: { x: 160, y: 420 } });
  await expect(page.locator(".react-flow__node-container")).toHaveCount(zones + 1);
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(page.locator(".react-flow__node-container")).toHaveCount(zones);
  // Zones are visual backgrounds: moving one never moves the equipment drawn on it.
  const nas = page.locator(".react-flow__node-device").filter({ hasText: "NAS-BACKUP-01" });
  const zone = page.locator(".react-flow__node-container");
  const nasBefore = await nas.evaluate((el) => (el as HTMLElement).style.transform);
  const zoneBefore = await zone.evaluate((el) => (el as HTMLElement).style.transform);
  const b = await page.locator(".container-node").boundingBox();
  await page.mouse.move(b!.x + 25, b!.y + 16);
  await page.mouse.down();
  await page.mouse.move(b!.x + 65, b!.y + 36, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => zone.evaluate((el) => (el as HTMLElement).style.transform)).not.toBe(zoneBefore);
  expect(await nas.evaluate((el) => (el as HTMLElement).style.transform)).toBe(nasBefore);
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  expect(await zone.evaluate((el) => (el as HTMLElement).style.transform)).toBe(zoneBefore);
});

test("marquee selects nodes and retyping a hypervisor detaches hosted VMs", async ({ page }) => {
  const cloud = await page.locator(".react-flow__node-device").filter({ hasText: "Internet" }).boundingBox();
  const firewall = await page.locator(".react-flow__node-device").filter({ hasText: "FW-PAR-01" }).boundingBox();
  await page.mouse.move(cloud!.x - 15, cloud!.y - 15);
  await page.mouse.down();
  await page.mouse.move(firewall!.x + firewall!.width + 15, firewall!.y + firewall!.height + 15, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByRole("heading", { name: "2 éléments" })).toBeVisible();
  await page.locator(".device-node").filter({ hasText: "HV-PROD-01" }).click();
  await page.getByLabel("Type", { exact: true }).selectOption({ label: "Serveur" });
  await expect(page.locator(".selection-heading small")).toHaveText("Serveur");
  await expect(page.locator(".device-node")).toHaveCount(8);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(page.locator(".device-node")).toHaveCount(8);
});

test("keyboard movement is saved and undoable", async ({ page }) => {
  const node = page.locator(".react-flow__node-device").filter({ hasText: "NAS-BACKUP-01" });
  await node.click();
  const before = await node.evaluate((el) => (el as HTMLElement).style.transform);
  await node.focus();
  await page.keyboard.press("ArrowDown");
  expect(await node.evaluate((el) => (el as HTMLElement).style.transform)).not.toBe(before);
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  expect(await node.evaluate((el) => (el as HTMLElement).style.transform)).toBe(before);
  await page.getByRole("button", { name: "Rétablir", exact: true }).click();
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(page.locator(".device-node")).toHaveCount(8);
  expect(await node.evaluate((el) => (el as HTMLElement).style.transform)).not.toBe(before);
});
