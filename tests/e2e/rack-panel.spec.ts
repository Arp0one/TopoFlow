import { test, expect, type Page } from "@playwright/test";
import { blankProject, makeDevice, makePort } from "../../src/domain/model";

function project(extraLinks = 0) {
  const p = blankProject("panneau-baie");
  const rack = makeDevice("rack", "Baie-A");
  rack.rackUnits = 12;
  const sw = makeDevice("switch", "SW-01");
  const fw = makeDevice("firewall", "FW-01");
  const srv = makeDevice("server", "SRV-01");
  const pp = makeDevice("patch", "PP-01");
  pp.ports = Array.from({ length: 24 }, (_, i) => makePort(`Port ${i + 1}`));
  p.devices.push(rack, sw, fw, srv, pp);
  [rack, sw, fw, srv, pp].forEach((d, i) => (p.view.positions[d.id] = { x: i * 260, y: 0 }));
  p.rackPlacements[pp.id] = { rackId: rack.id, start: 12, height: 1 };
  p.rackPlacements[sw.id] = { rackId: rack.id, start: 11, height: 1 };
  p.rackPlacements[fw.id] = { rackId: rack.id, start: 9, height: 1 };
  p.rackPlacements[srv.id] = { rackId: rack.id, start: 7, height: 1 };
  p.physicalLinks.push({
    id: "fw",
    sourceDeviceId: fw.id,
    sourcePortId: fw.ports[3].id,
    targetDeviceId: pp.id,
    targetPortId: pp.ports[23].id,
    cableType: "RJ45 cuivre",
    label: "",
  } as never);
  for (let i = 0; i < extraLinks; i++)
    p.physicalLinks.push({
      id: `l${i}`,
      sourceDeviceId: sw.id,
      sourcePortId: sw.ports[i].id,
      targetDeviceId: pp.id,
      targetPortId: pp.ports[i].id,
      cableType: "RJ45 cuivre",
      label: "",
    } as never);
  return p;
}
async function load(page: Page, extraLinks = 0) {
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project(extraLinks))) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
}
const openPanel = (page: Page, name: string) => page.locator(`.rack-installed-device[aria-label^="${name}"] .rack-face-header strong`).click();

test("port groups: one line per quantity × type, lines added and removed, total shown", async ({ page }) => {
  await load(page);
  await openPanel(page, "SW-01");
  const panel = page.locator(".rack-device-panel");
  await expect(panel.getByRole("heading")).toHaveText(["Emplacement", "Ports", "Topologie"]);
  const counts = panel.locator(".port-group-count");
  const kinds = panel.locator(".port-kind-select");
  await expect(kinds.first().locator("option")).toHaveText([
    "RJ45 10/100M",
    "RJ45 1G",
    "RJ45 2.5G",
    "RJ45 5G",
    "RJ45 10G",
    "SFP 1G",
    "SFP+ 10G",
    "SFP28 25G",
    "QSFP+ 40G",
    "Mini-SAS HD 12G",
  ]);
  await counts.first().fill("5");
  await counts.first().press("Enter");
  await panel.getByRole("button", { name: "Ajouter un groupe" }).click();
  await counts.nth(1).fill("19");
  await counts.nth(1).press("Enter");
  await kinds.nth(1).selectOption({ label: "RJ45 10/100M" });
  await panel.getByRole("button", { name: "Ajouter un groupe" }).click();
  await expect(kinds.nth(2)).toHaveValue("SFP+");
  await expect(counts.nth(2)).toHaveValue("2");
  await expect(panel.locator(".port-groups-total")).toContainText("26");
  await expect(page.locator('.rack-installed-device[aria-label^="SW-01"] .rack-port-summary')).toHaveText(
    /5 × RJ45 1G.*19 × RJ45 10\/100M.*2 × SFP\+ 10G/,
  );
  await panel.getByRole("button", { name: "Retirer le groupe de ports 2" }).click();
  await expect(panel.locator(".port-groups-total")).toContainText("7");
});

test("reducing a group with a cabled port asks first, then removes the cable", async ({ page }) => {
  await load(page);
  await openPanel(page, "FW-01");
  const panel = page.locator(".rack-device-panel");
  await panel.locator(".port-group-count").first().fill("2");
  await panel.locator(".port-group-count").first().press("Enter");
  const confirm = panel.getByRole("alertdialog", { name: "Ports raccordés" });
  await expect(confirm).toContainText("Le port 4 est raccordé");
  await confirm.getByRole("button", { name: "Annuler" }).click();
  await expect(panel.locator(".port-group-count").first()).not.toHaveValue("2");
  await panel.locator(".port-group-count").first().fill("2");
  await panel.locator(".port-group-count").first().press("Enter");
  await confirm.getByRole("button", { name: "Retirer le câble et réduire" }).click();
  // Back to the links in the right column: the cable is gone.
  await panel.getByRole("button", { name: "Liaisons" }).click();
  await expect(page.locator(".rack-links > summary")).toHaveText("Liaisons");
  await expect(page.locator(".rack-links-empty")).toHaveText("Aucune liaison. Cliquez sur un port pour en créer une.");
  await expect(page.locator('.rack-installed-device[aria-label^="FW-01"] .rack-front-port')).toHaveCount(2);
});

test("topology visibility is a switch with a description; remove from rack at the bottom", async ({ page }) => {
  await load(page);
  await openPanel(page, "SW-01");
  const toggle = page.getByRole("switch", { name: /Visible sur le schéma de topologie/ });
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.locator(".rack-device-footer").getByRole("button", { name: "Retirer de la baie" })).toBeVisible();
});

test("faces: category band, type next to the name, passive patch panel", async ({ page }) => {
  await load(page);
  const face = (name: string) => page.locator(`.rack-installed-device[aria-label^="${name}"]`);
  await expect(face("SW-01")).toHaveCSS("border-left-color", "rgb(37, 99, 235)");
  await expect(face("FW-01")).toHaveCSS("border-left-color", "rgb(220, 38, 38)");
  await expect(face("SRV-01")).toHaveCSS("border-left-color", "rgb(217, 119, 6)");
  await expect(face("PP-01")).toHaveCSS("border-left-color", "rgb(148, 163, 184)");
  await expect(face("SW-01").locator(".rack-face-type")).toHaveText("Commutateur");
  await expect(face("PP-01").locator(".rack-port-summary")).toHaveText("24 ports");
});

test("links: grouped by pair, folded from 10 links except the selected equipment's, search, device filter", async ({ page }) => {
  await load(page, 12);
  const block = page.locator(".rack-links");
  await expect(block.locator("> summary")).toHaveText("13 liaisons");
  await expect(block.locator(".rack-link-group[open]")).toHaveCount(0);
  const rows = block.locator(".rack-link-row");
  await expect(rows).toHaveCount(13);
  const groups = block.locator(".rack-link-group");
  await expect(groups.locator("> summary")).toHaveText([/FW-01\s*⇄\s*et\s*PP-01\s*· 1 lien/, /PP-01\s*⇄\s*et\s*SW-01\s*· 12 liens/]);
  await block.getByLabel("Rechercher une liaison").fill("Port 24");
  await expect(rows).toHaveCount(1);
  await block.getByLabel("Rechercher une liaison").fill("");
  await block.getByLabel("Filtrer par équipement").selectOption({ label: "FW-01" });
  await expect(rows).toHaveCount(1);
  await block.getByLabel("Filtrer par équipement").selectOption({ label: "Tous les équipements" });
  await openPanel(page, "FW-01");
  // Properties replace the links in the right column; back to the links, FW-01's come first.
  await expect(page.locator(".rack-layout-side .rack-device-panel")).toBeVisible();
  await page.locator(".rack-device-panel").getByRole("button", { name: "Liaisons" }).click();
  await expect(groups.first()).toContainText("FW-01");
  await expect(groups.first()).toHaveClass(/is-device/);
  // Beyond 10 links, only the selected equipment's group is open.
  await expect(block.locator(".rack-link-group[open]")).toHaveCount(1);
  await expect(groups.first()).toHaveAttribute("open", "");
});

test("layout: rack + 380 px column side by side, stacked below 1100 px, content capped at 1600 px", async ({ page }) => {
  await load(page);
  const main = page.locator(".rack-layout-main");
  const side = page.locator(".rack-layout-side");
  let [m, s] = [(await main.boundingBox())!, (await side.boundingBox())!];
  expect(Math.round(s.width)).toBe(380);
  expect(s.x).toBeGreaterThan(m.x + m.width);
  await page.setViewportSize({ width: 1000, height: 900 });
  [m, s] = [(await main.boundingBox())!, (await side.boundingBox())!];
  expect(s.y).toBeGreaterThan(m.y + m.height - 1);
  await page.setViewportSize({ width: 2400, height: 900 });
  const layout = (await page.locator(".rack-layout").boundingBox())!;
  expect(layout.width).toBeLessThanOrEqual(1600);
  const area = (await page.locator(".rack-workspace .space-main").boundingBox())!;
  expect(Math.abs(layout.x - area.x - (area.x + area.width - layout.x - layout.width))).toBeLessThan(40);
  // The left panel stays the equipment list.
  await expect(page.locator(".space-sidebar")).toContainText("En baie");
});
