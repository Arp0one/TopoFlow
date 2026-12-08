import { test, expect } from "@playwright/test";
import { blankProject, makeDevice } from "../../src/domain/model";

const project = () => {
  const p = blankProject("liaisons");
  const rack = makeDevice("rack", "Baie-A");
  rack.rackUnits = 12;
  const sw = makeDevice("switch", "SW-01");
  const fw = makeDevice("firewall", "FW-01");
  const pp = makeDevice("patch", "PP-01");
  p.devices.push(rack, sw, fw, pp);
  [rack, sw, fw, pp].forEach((d, i) => (p.view.positions[d.id] = { x: i * 260, y: 0 }));
  p.rackPlacements[pp.id] = { rackId: rack.id, start: 11, height: 1 };
  p.rackPlacements[sw.id] = { rackId: rack.id, start: 10, height: 1 };
  p.rackPlacements[fw.id] = { rackId: rack.id, start: 8, height: 1 };
  p.physicalLinks.push({
    id: "l1",
    sourceDeviceId: sw.id,
    sourcePortId: sw.ports[0].id,
    targetDeviceId: fw.id,
    targetPortId: fw.ports[0].id,
    cableType: "RJ45 cuivre",
    label: "",
  } as never);
  return p;
};

test.beforeEach(async ({ page }) => {
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project())) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
});

test("links list: counter, one row per cable, hovering a row lights its two ports; no floating link pill", async ({ page }) => {
  await expect(page.getByText("Brassage port-à-port")).toHaveCount(0);
  await expect(page.locator(".space-message")).toHaveCount(0);
  await expect(page.locator(".rack-link-pill")).toHaveCount(0);
  const row = page.locator(".rack-link-row");
  await expect(page.locator(".rack-links > summary")).toHaveText("1 liaison");
  // Dot in the cable type colour, ports in tags, short type.
  await expect(row.locator(".rack-link-dot")).toHaveCSS("background-color", "rgb(14, 165, 233)");
  await expect(row.locator(".rack-pill-port")).toHaveText(["1", "1"]);
  await expect(row.locator(".rack-link-type")).toHaveText("RJ45");
  await row.hover();
  await expect(page.locator(".rack-front-port.link-focused")).toHaveCount(2);
  // The link is described in the list only: no floating pill over the tabs.
  await expect(page.locator(".rack-link-pill")).toHaveCount(0);
  await row.locator(".rack-link-ports").click();
  await expect(row).toHaveClass(/is-selected/);
  await page.mouse.move(5, 500);
  await expect(page.locator(".rack-front-port.link-focused")).toHaveCount(2);
  await expect(page.locator(".rack-link-pill")).toHaveCount(0);
});

test("starting a cable shows a short hint; Escape cancels it", async ({ page }) => {
  await page.getByRole("button", { name: /^SW-01 · Port 2 · .* · Libre$/ }).click();
  await expect(page.locator(".rack-link-pill")).toHaveText("Choisissez le port de destination, Échap pour annuler");
  await page.keyboard.press("Escape");
  await expect(page.locator(".rack-link-pill")).toHaveCount(0);
});

test("ports are known by their number; an optional label is added in the properties", async ({ page }) => {
  const numbers = (name: string) => page.locator(`.rack-installed-device[aria-label^="${name}"] .port-number`).allTextContents();
  for (const name of ["SW-01", "FW-01", "PP-01"]) expect((await numbers(name)).slice(0, 3)).toEqual(["1", "2", "3"]);
  await expect(page.getByRole("button", { name: /^FW-01 · Port 1 · / })).toBeVisible();
  await expect(page.getByRole("button", { name: /^PP-01 · Port 1 · / })).toBeVisible();
  await expect(page.locator(".rack-workspace")).not.toContainText("Gi1/0");
  await page.locator('.rack-installed-device[aria-label^="FW-01"] .rack-face-header').click();
  await page.getByText("Libellé, rôle, VLAN et PoE des ports").click();
  const label = page.getByLabel("Libellé du port 1", { exact: true });
  await expect(label).toHaveValue("");
  await label.fill("Uplink");
  await label.press("Enter");
  await expect(page.getByRole("button", { name: /^FW-01 · Port 1 · Uplink · / })).toBeVisible();
  await expect(page.locator('.rack-installed-device[aria-label^="FW-01"] .port-number').first()).toHaveText("1");
});

test("a cable between two RJ45 ports is copper at once; connected ports take their speed colour, free ones grey", async ({ page }) => {
  await page.getByRole("button", { name: /^FW-01 · Port 2 · / }).click();
  await page.getByRole("button", { name: /^PP-01 · Port 3 · / }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  const row = page.locator(".rack-link-group").filter({ hasText: "PP-01" }).locator(".rack-link-row");
  // RJ45 at both ends: copper is the only type, shown as short text.
  await expect(row.locator(".rack-link-type")).toHaveText("RJ45");
  await expect(row.getByRole("combobox")).toHaveCount(0);
  await page.mouse.move(2, 2);
  await expect(page.getByRole("button", { name: /^PP-01 · Port 3 · / })).toHaveCSS("background-color", "rgb(39, 245, 60)");
  await expect(page.getByRole("button", { name: /^FW-01 · Port 4 · / })).toHaveCSS("background-color", "rgb(238, 240, 243)");
  await expect(row.locator(".rack-link-dot")).toHaveCSS("background-color", "rgb(14, 165, 233)");
  // The cable itself keeps its type colour.
  await page.getByRole("button", { name: /^PP-01 · Port 3 · / }).hover();
  await expect(page.locator(".rack-cable-visible").first()).toHaveAttribute("stroke", "#4bb65f"); // cordPalette["1g"]: matt cord tones, not the bright port colour
  // Other connected ports keep their full colour while a cable is highlighted.
  await expect(page.getByRole("button", { name: /^SW-01 · Port 1 · / })).toHaveCSS("opacity", "1");
  // The tooltip shows the port's speed colour.
  await expect(page.getByRole("tooltip").locator(".legend-port")).toHaveCSS("background-color", "rgb(39, 245, 60)");
  await page.locator("html").evaluate((html) => html.setAttribute("data-theme", "dark"));
  await page.mouse.move(2, 2);
  await expect(page.getByRole("button", { name: /^PP-01 · Port 3 · / })).toHaveCSS("background-color", "rgb(39, 245, 60)");
});

test("new patch panel: 12, 24 or 48 RJ45 ports, 48 ports take 2U, numbered from 1", async ({ page }) => {
  await page.getByRole("button", { name: "Ajouter dans une baie" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.locator("select").first().selectOption({ label: "Panneau de brassage" });
  await expect(dialog.getByLabel("Type de port")).toHaveCount(0);
  await expect(dialog.locator(".add-to-rack-fixed")).toHaveText("× RJ45 · 1U");
  await dialog.getByLabel("Nombre de ports").selectOption("48");
  await expect(dialog.locator(".add-to-rack-fixed")).toHaveText("× RJ45 · 2U");
  await dialog.locator("input").first().fill("PP-48");
  await dialog.getByLabel(/^Emplacement/).selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Créer et installer" }).click();
  const panel = page.locator('.rack-installed-device[aria-label^="PP-48"]');
  await expect(panel.locator(".rack-front-port")).toHaveCount(48);
  await expect(panel.locator(".port-number").first()).toHaveText("1");
  await expect(panel.locator(".port-number").last()).toHaveText("48");
  await expect(page.getByRole("button", { name: /^PP-48 · Port 48 · RJ45/ })).toBeVisible();
  await expect(page.locator(".inventory-device", { hasText: "PP-48" })).toContainText("2U");
});

test("new switch: ready-made port layouts, or custom groups of mixed speeds; connected ports coloured by speed", async ({ page }) => {
  await page.getByRole("button", { name: "Ajouter dans une baie" }).click();
  const dialog = page.locator("dialog[open]");
  const model = dialog.getByLabel("Modèle de ports");
  await expect(model).toHaveValue("24 × 1G + 4 × SFP+");
  await expect(model.locator("option")).toHaveText([
    "8 × 1G + 2 × SFP",
    "16 × 1G + 2 × SFP",
    "24 × 1G + 4 × SFP+",
    "48 × 1G + 4 × SFP+",
    "24 ports 10/100",
    "Personnalisé",
  ]);
  await model.selectOption("Personnalisé");
  // Custom: the groups start from the chosen layout and are edited line by line.
  await dialog.getByLabel(/Nombre de ports 1$/).fill("5");
  await dialog.getByLabel(/Nombre de ports 1$/).press("Tab");
  await dialog.getByLabel(/Type de port 2$/).selectOption("RJ45 100M");
  await dialog.getByLabel(/Nombre de ports 2$/).fill("19");
  await dialog.getByLabel(/Nombre de ports 2$/).press("Tab");
  await dialog.getByRole("button", { name: "Ajouter un groupe" }).click();
  await expect(dialog.locator(".port-groups-total")).toHaveText("Total : 26 / 52");
  await dialog.locator("input").first().fill("SW-MIX");
  await dialog.getByLabel(/^Emplacement/).selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Créer et installer" }).click();
  const face = page.locator('.rack-installed-device[aria-label^="SW-MIX"]');
  await expect(face.locator(".rack-front-port")).toHaveCount(26);
  await expect(page.getByRole("button", { name: /^SW-MIX · Port 5 · RJ45 1G · / })).toBeVisible();
  await expect(page.getByRole("button", { name: /^SW-MIX · Port 6 · RJ45 10\/100M · / })).toBeVisible();
  await expect(page.getByRole("button", { name: /^SW-MIX · Port 25 · SFP\+ 10G · / })).toBeVisible();
  // Port 6 (10/100M) cabled to the patch panel: yellow-green.
  await page.getByRole("button", { name: /^SW-MIX · Port 6 · / }).click();
  await page.getByRole("button", { name: /^PP-01 · Port 12 · / }).click();
  await page.mouse.move(2, 2);
  await expect(page.getByRole("button", { name: /^SW-MIX · Port 6 · / })).toHaveCSS("background-color", "rgb(230, 245, 39)");
  // Dark numbers on the bright fills.
  await expect(page.getByRole("button", { name: /^SW-MIX · Port 6 · / })).toHaveCSS("color", "rgb(11, 31, 20)");
  for (const label of ["Libre", "10/100M", "1G", "2.5G / 5G", "10G", "25G", "40G", "Câble", "Fibre (pointillés)"])
    await expect(page.locator(".rack-port-legend").filter({ visible: true })).toContainText(label);
});
