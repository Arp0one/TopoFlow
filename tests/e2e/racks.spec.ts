import { test, expect, type Page } from "@playwright/test";
import { blankProject, makeDevice } from "../../src/domain/model";

/** The place asked for when installing: a free unit chosen by its label (« U12 », « U1 · en bas »), else the first offered (top). */
const choosePlace = async (page: Page, unit?: string) => {
  const place = page.locator("dialog[open]").getByLabel(/^Emplacement/);
  if (unit) await place.selectOption({ label: unit });
  else await place.selectOption({ index: 1 });
};

test("racks are created in the Baies workspace; topology devices are installed from there, not from the inspector", async ({ page }) => {
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await page.getByRole("button", { name: "Créer une baie", exact: true }).first().click();
  await expect(page.locator(".rack-unit-row")).toHaveCount(24);
  await page.getByRole("button", { name: "Topologie", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter : Commutateur", exact: true }).click();
  // The topology inspector no longer manages rack placement.
  await expect(page.getByRole("combobox", { name: "Baie", exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Unité de départ (U)")).toHaveCount(0);
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await page.getByRole("button", { name: /^Installer Commutateur/ }).click();
  await choosePlace(page);
  await page.locator("dialog[open]").getByRole("button", { name: "Installer", exact: true }).click();
  await expect(page.locator(".rack-board:not(.is-offscreen) .rack-face-header")).toHaveCount(1);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await expect(page.locator(".rack-board:not(.is-offscreen) .rack-face-header")).toHaveCount(1);
});

test("shrinking a rack slides equipment down, and is refused only when it cannot fit", async ({ page }) => {
  const p = blankProject("reduction");
  const rack = makeDevice("rack", "R");
  rack.rackUnits = 42;
  const sw = makeDevice("switch", "SW-HAUT");
  const srv = makeDevice("server", "SRV-BAS");
  p.devices.push(rack, sw, srv);
  p.view.positions[rack.id] = { x: 0, y: 0 };
  p.view.positions[sw.id] = { x: 400, y: 0 };
  p.view.positions[srv.id] = { x: 700, y: 0 };
  p.rackPlacements[sw.id] = { rackId: rack.id, start: 20, height: 1 };
  p.rackPlacements[srv.id] = { rackId: rack.id, start: 2, height: 6 };
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "r.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  const capacity = page.getByLabel("Capacité de la baie");
  await capacity.selectOption("12");
  await expect(page.locator(".rack-unit-row")).toHaveCount(12);
  await expect(page.getByRole("status").filter({ hasText: "descendus" })).toContainText("SW-HAUT (U12)");
  await expect(page.locator('.rack-installed-device[aria-label^="SRV-BAS"]')).toHaveAttribute("aria-label", "SRV-BAS · U2 · 6U");
  await capacity.selectOption("custom");
  await page.getByLabel("Capacité personnalisée en U").fill("6");
  await page.getByLabel("Capacité personnalisée en U").press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "Impossible de passer à 6U" })).toContainText("occupent 7U");
  await expect(page.locator(".rack-unit-row")).toHaveCount(12);
});

test("changing a device height applies at once and pushes the neighbours", async ({ page }) => {
  const p = blankProject("hauteur");
  const rack = makeDevice("rack", "R");
  rack.rackUnits = 6;
  const sw = makeDevice("switch", "SW8");
  const top = makeDevice("server", "TOP");
  p.devices.push(rack, sw, top);
  p.view.positions[rack.id] = { x: 0, y: 0 };
  p.view.positions[sw.id] = { x: 400, y: 0 };
  p.view.positions[top.id] = { x: 700, y: 0 };
  p.rackPlacements[sw.id] = { rackId: rack.id, start: 2, height: 1 };
  p.rackPlacements[top.id] = { rackId: rack.id, start: 3, height: 2 };
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "h.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  const height = page.getByLabel("SW8 · Hauteur de l’équipement en unités U");
  await height.selectOption("3");
  await expect(page.locator('.rack-installed-device[aria-label^="SW8"]')).toHaveAttribute("aria-label", "SW8 · U2 · 3U");
  await expect(page.locator('.rack-installed-device[aria-label^="TOP"]')).toHaveAttribute("aria-label", "TOP · U5 · 2U");
  await expect(page.getByRole("status").filter({ hasText: "décalés" })).toContainText("TOP (U5)");
  await height.selectOption("5");
  await expect(page.getByRole("alert").filter({ hasText: "Place insuffisante" })).toBeVisible();
  await expect(height).toHaveValue("3");
});

test("rack equipment: add existing or new (off the diagram), rename from the rack and its properties", async ({ page }) => {
  const p = blankProject("ajout-baie");
  const rack = makeDevice("rack", "Baie-A");
  rack.rackUnits = 12;
  const fw = makeDevice("firewall", "FW-EXISTANT");
  p.devices.push(rack, fw);
  p.view.positions[rack.id] = { x: 0, y: 0 };
  p.view.positions[fw.id] = { x: 300, y: 0 };
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "a.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();

  await page.getByRole("button", { name: "Installer FW-EXISTANT" }).click();
  await choosePlace(page, "U1 · en bas");
  await page.locator("dialog[open]").getByRole("button", { name: "Installer", exact: true }).click();
  const installed = page.locator('.rack-installed-device[aria-label^="FW-EXISTANT"]');
  await expect(installed).toHaveAttribute("aria-label", "FW-EXISTANT · U1 · 1U");
  await expect(installed).toHaveClass(/is-selected/);
  await page.keyboard.press("Escape");
  await expect(installed).not.toHaveClass(/is-selected/);
  await expect(page.getByRole("region", { name: "En baie" })).toContainText("FW-EXISTANT");

  await page.getByRole("button", { name: "Ajouter dans une baie" }).click();
  await expect(page.getByRole("dialog").getByRole("tab")).toHaveCount(0);
  await expect(page.getByRole("checkbox", { name: "Ajouter aussi à la topologie" })).not.toBeChecked();
  await page.getByRole("dialog").getByRole("textbox", { name: "Nom", exact: true }).fill("SW-BAIE");
  // Nothing is placed before the person chooses where.
  await expect(page.getByRole("button", { name: "Créer et installer" })).toBeDisabled();
  await choosePlace(page);
  await page.getByRole("button", { name: "Créer et installer" }).click();
  await expect(page.locator('.rack-installed-device[aria-label^="SW-BAIE"]')).toHaveClass(/is-selected/);
  await page.locator('.rack-unit-row[data-unit="10"]').click();
  await expect(page.locator(".rack-installed-device.is-selected")).toHaveCount(0);

  await page.locator('.rack-installed-device[aria-label^="SW-BAIE"] strong').dblclick();
  await page.locator(".rack-face-rename").fill("SW-ACCES");
  await page.locator(".rack-face-rename").press("Enter");
  await expect(page.locator('.rack-installed-device[aria-label^="SW-ACCES"]')).toBeVisible();

  await page.locator('.rack-installed-device[aria-label^="FW-EXISTANT"] .rack-face-header').click();
  await expect(page.getByLabel("Nom de l’équipement")).toHaveValue("FW-EXISTANT");
  await page.getByLabel("Nom de l’équipement").fill("FW-RENOMME");
  await page.locator('.rack-installed-device[aria-label^="SW-ACCES"] strong').click();
  await page.getByRole("button", { name: "Topologie", exact: true }).click();
  await expect(page.locator(".react-flow__node").filter({ hasText: "SW-ACCES" })).toHaveCount(0);
  await expect(page.locator(".react-flow__node").filter({ hasText: /FW-EXISTANT|FW-RENOMME/ })).toHaveCount(1);
});

test("installing listed equipment: the person chooses the place, top first; selected and in view; nothing offered when full; drop on a unit", async ({
  page,
}) => {
  const p = blankProject("installer");
  const rack = makeDevice("rack", "Baie-A");
  rack.rackUnits = 24;
  const srv = makeDevice("server", "SRV-TOPO");
  const nas = makeDevice("nas", "STOCKAGE");
  const big = makeDevice("server", "GROS");
  p.devices.push(rack, srv, nas, big);
  [rack, srv, nas, big].forEach((d, i) => (p.view.positions[d.id] = { x: i * 300, y: 0 }));
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "i.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  const outside = page.getByRole("region", { name: "Hors baie" });
  const inside = page.getByRole("region", { name: "En baie" });
  await expect(outside.locator(".rack-inventory-item")).toHaveCount(3);

  await outside.getByRole("button", { name: "Installer SRV-TOPO" }).click();
  const dialog = page.locator("dialog[open]");
  const place = dialog.getByLabel(/^Emplacement/);
  // No place chosen beforehand; the free places are listed from the top of the rack down.
  await expect(place).toHaveValue("");
  await expect(dialog.getByRole("button", { name: "Installer", exact: true })).toBeDisabled();
  await expect(place.locator("option").nth(1)).toHaveText("U24 · en haut");
  await expect(place.locator("option").last()).toHaveText("U1 · en bas");
  await choosePlace(page, "U12");
  await dialog.getByRole("button", { name: "Installer", exact: true }).click();
  const placed = page.locator('.rack-installed-device[aria-label^="SRV-TOPO"]');
  await expect(placed).toHaveAttribute("aria-label", "SRV-TOPO · U12 · 1U");
  await expect(placed).toHaveClass(/is-selected/);
  await expect(placed).toBeInViewport();
  await expect(inside).toContainText("SRV-TOPO");
  await expect(page.getByRole("status").filter({ hasText: "installé dans Baie-A (U12)" })).toBeVisible();

  await outside.locator(".inventory-device").filter({ hasText: "STOCKAGE" }).dragTo(page.locator('.rack-unit-row[data-unit="8"]'));
  await expect(page.locator('.rack-installed-device[aria-label^="STOCKAGE"]')).toHaveAttribute("aria-label", /STOCKAGE · U(7|8) · 1U/);

  await page.getByLabel("Capacité de la baie").selectOption("custom");
  await page.getByLabel("Capacité personnalisée en U").fill("8");
  await page.getByLabel("Capacité personnalisée en U").press("Enter");
  // fill the remaining units, then installing reports the lack of room
  for (let i = 0; i < 6; i++) {
    await page.getByRole("button", { name: "Ajouter dans une baie" }).click();
    await page.getByRole("dialog").getByRole("textbox", { name: "Nom", exact: true }).fill(`FILL-${i}`);
    await choosePlace(page);
    await page.getByRole("button", { name: "Créer et installer" }).click();
  }
  // Full: the dialog offers no place and cannot install.
  await outside.getByRole("button", { name: "Installer GROS" }).click();
  await expect(
    page
      .locator("dialog[open]")
      .getByLabel(/^Emplacement/)
      .locator("option")
      .first(),
  ).toHaveText("Aucun emplacement libre de 1U");
  await expect(page.locator("dialog[open]").getByRole("button", { name: "Installer", exact: true })).toBeDisabled();
});

test("cables show on port hover or with 'show all links'; ports carry state, role and PoE marks", async ({ page }) => {
  const p = blankProject("liens");
  const rack = makeDevice("rack", "R");
  rack.rackUnits = 6;
  const sw = makeDevice("switch", "SW");
  const pp = makeDevice("patch", "PP");
  p.devices.push(rack, sw, pp);
  [rack, sw, pp].forEach((d, i) => (p.view.positions[d.id] = { x: i * 300, y: 0 }));
  p.rackPlacements[sw.id] = { rackId: rack.id, start: 2, height: 1 };
  p.rackPlacements[pp.id] = { rackId: rack.id, start: 4, height: 1 };
  for (const i of [0, 3])
    p.physicalLinks.push({
      id: `l${i}`,
      sourceDeviceId: sw.id,
      sourcePortId: sw.ports[i].id,
      targetDeviceId: pp.id,
      targetPortId: pp.ports[i].id,
      cableType: "RJ45 cuivre",
      label: "",
    });
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "l.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await expect(page.locator(".rack-cable-visible")).toHaveCount(0);
  const swPorts = page.locator('.rack-installed-device[aria-label^="SW"] .rack-front-port');
  await expect(swPorts.nth(0)).toHaveClass(/connected/);
  await expect(swPorts.nth(1)).toHaveClass(/free/);
  await swPorts.nth(3).hover();
  await expect(page.locator(".rack-cable-visible")).toHaveCount(1);
  await expect(page.getByRole("tooltip")).toContainText("Connecté · RJ45 cuivre");
  await expect(page.getByRole("tooltip")).toContainText("→ PP");
  await expect(page.locator('.rack-installed-device[aria-label^="PP"] .rack-front-port').nth(3)).toHaveClass(/link-focused/);
  await page.mouse.move(2, 2);
  const showCables = page.getByRole("button", { name: "Afficher tous les câbles entre les ports" });
  await expect(showCables).toHaveAttribute("title", "Afficher tous les câbles entre les ports");
  await showCables.click();
  await expect(page.getByRole("button", { name: "Masquer les câbles entre les ports" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".rack-cable-visible")).toHaveCount(2);

  await page.locator('.rack-installed-device[aria-label^="SW"] .rack-face-header').click();
  await page.getByText("Rôle, VLAN et PoE des ports").click();
  await page.getByLabel("Rôle du port 24", { exact: true }).selectOption("uplink");
  await page.locator(".rack-port-roles li").first().getByRole("checkbox", { name: "PoE" }).check();
  await expect(swPorts.nth(23).locator(".port-badges svg")).toHaveCount(1);
  await expect(swPorts.nth(0).locator(".port-badges svg")).toHaveCount(1);
});

test("one rack at a time with tabs, collapsible panel and live custom capacity", async ({ page }) => {
  const p = blankProject("onglets");
  const r1 = makeDevice("rack", "Baie-A");
  r1.rackUnits = 12;
  const r2 = makeDevice("rack", "Baie-B");
  r2.rackUnits = 8;
  const fw = makeDevice("firewall", "FW-B");
  p.devices.push(r1, r2, fw);
  [r1, r2, fw].forEach((d, i) => (p.view.positions[d.id] = { x: i * 400, y: 0 }));
  p.rackPlacements[fw.id] = { rackId: r2.id, start: 6, height: 1 };
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "t.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  const shown = page.locator(".rack-board:not(.is-offscreen)");
  await expect(shown).toHaveCount(1);
  await expect(shown.getByLabel("Nom de la baie")).toHaveValue("Baie-A");
  await page.getByRole("tab", { name: /Baie-B/ }).click();
  await expect(shown.getByLabel("Nom de la baie")).toHaveValue("Baie-B");

  await page.getByRole("button", { name: "Replier le panneau des équipements" }).click();
  await expect(page.locator(".space-sidebar")).toBeHidden();
  await page.getByRole("button", { name: "Afficher le panneau des équipements" }).click();
  await expect(page.locator(".space-sidebar")).toBeVisible();

  await shown.getByLabel("Capacité de la baie").selectOption("custom");
  const custom = shown.getByLabel("Capacité personnalisée en U");
  await custom.fill("10");
  await expect(shown.locator(".rack-unit-row")).toHaveCount(10);
  await custom.fill("4");
  await expect(shown.locator(".rack-unit-row")).toHaveCount(10);
  await expect(shown.getByRole("status")).toContainText("Appuyez sur Entrée pour passer à 4U");
  await custom.press("Enter");
  await expect(shown.locator(".rack-unit-row")).toHaveCount(4);
  await expect(page.locator('.rack-installed-device[aria-label^="FW-B"]')).toHaveAttribute("aria-label", "FW-B · U4 · 1U");
});

test("an installed device moves by one unit when dropped over its own face, and changes rack without duplicate", async ({ page }) => {
  const p = blankProject("deplacement");
  const rack = makeDevice("rack", "Baie-A");
  rack.rackUnits = 12;
  const other = makeDevice("rack", "Baie-B");
  other.rackUnits = 12;
  const srv = makeDevice("server", "SRV-2U");
  const sw = makeDevice("switch", "SW-1U");
  p.devices.push(rack, other, srv, sw);
  [rack, other, srv, sw].forEach((d, i) => (p.view.positions[d.id] = { x: i * 300, y: 0 }));
  p.rackPlacements[srv.id] = { rackId: rack.id, start: 5, height: 2 };
  p.rackPlacements[sw.id] = { rackId: rack.id, start: 9, height: 1 };
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "d.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  const face = page.locator('.rack-installed-device[aria-label^="SRV-2U"]');
  await expect(face).toHaveAttribute("aria-label", "SRV-2U · U5 · 2U");
  const unit = await page.locator('.rack-board:not(.is-offscreen) .rack-unit-row[data-unit="1"]').boundingBox();
  const box = (await face.boundingBox())!;
  // Grab the face on its lower unit (U5) and drop one unit higher: the pointer lands on U6, under the face itself.
  await face.dragTo(face, {
    force: true,
    sourcePosition: { x: 30, y: box.height * 0.75 },
    targetPosition: { x: 30, y: box.height * 0.75 - unit!.height },
  });
  await expect(face).toHaveAttribute("aria-label", "SRV-2U · U6 · 2U");
  // Dropped onto another device's face: refused (overlap), the device stays where it was.
  await face.dragTo(page.locator('.rack-installed-device[aria-label^="SW-1U"]'), { force: true, sourcePosition: { x: 30, y: 4 } });
  await expect(face).toHaveAttribute("aria-label", "SRV-2U · U6 · 2U");

  // "Déplacer vers…" is the rack selector of the properties panel: one placement only.
  await face.locator(".rack-face-header").click();
  await page.getByRole("combobox", { name: "Baie", exact: true }).selectOption({ label: "Baie-B" });
  await expect(page.locator('.rack-installed-device[aria-label^="SRV-2U"]')).toHaveCount(1);
  await expect(page.locator('.rack-board:not(.is-offscreen) .rack-installed-device[aria-label^="SRV-2U"]')).toBeVisible();
  await expect(page.locator(".rack-board:not(.is-offscreen)").getByLabel("Nom de la baie")).toHaveValue("Baie-B");
  await expect(page.getByRole("region", { name: "Hors baie" })).not.toContainText("SRV-2U");
});

test("installing a connected device in a rack keeps its cable on the diagram", async ({ page }) => {
  const p = blankProject("baie-cablee");
  const rack = makeDevice("rack", "Baie-A");
  rack.rackUnits = 12;
  const sw = makeDevice("switch", "SW-CORE");
  const router = makeDevice("router", "Routeur");
  p.devices.push(rack, sw, router);
  [rack, sw, router].forEach((d, i) => (p.view.positions[d.id] = { x: i * 320, y: 0 }));
  p.connections.push({
    id: "uplink",
    source: sw.id,
    target: router.id,
    sourceSide: "right",
    targetSide: "left",
    type: "RJ45 cuivre",
    color: "#4b8293",
    label: "Uplink",
    width: 2,
    dashed: false,
  });
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "c.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await page
    .getByRole("region", { name: "Hors baie" })
    .locator(".inventory-device")
    .filter({ hasText: "SW-CORE" })
    .dragTo(page.locator('.rack-board:not(.is-offscreen) .rack-unit-row[data-unit="9"]'));
  await expect(page.locator('.rack-installed-device[aria-label^="SW-CORE"]')).toHaveAttribute("aria-label", /SW-CORE · U(8|9) · 1U/);
  await page.getByRole("button", { name: "Topologie", exact: true }).click();
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await expect(page.locator(".react-flow__edge").first()).toHaveAttribute("aria-label", /Uplink/);
});
