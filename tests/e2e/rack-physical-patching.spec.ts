import { test, expect } from "@playwright/test";
import { blankProject, makeDevice, makePort } from "../../src/domain/model";

function patchingProject() {
  const project = blankProject("brassage-test");
  const rack = makeDevice("rack", "Rack-01");
  rack.rackUnits = 24;
  const switchDevice = makeDevice("switch", "SW-01");
  switchDevice.ports = Array.from({ length: 48 }, (_, index) => makePort(`Gi1/0/${index + 1}`));
  switchDevice.ports[34].type = "SFP+";
  const firewall = makeDevice("firewall", "FW-01");
  firewall.manufacturer = "Fortinet";
  firewall.iconId = "fortinet-logo";
  firewall.ports = [makePort("eth0"), makePort("eth1")];
  firewall.ports[0].type = "SFP+";
  const router = makeDevice("router", "RT-08");
  router.ports = Array.from({ length: 8 }, (_, index) => makePort(`eth${index + 1}`));
  const server = makeDevice("server", "SR-24");
  server.ports = Array.from({ length: 24 }, (_, index) => makePort(`eth${index + 1}`));
  project.devices.push(rack, switchDevice, firewall, router, server);
  project.icons.push({
    id: "fortinet-logo",
    name: "Fortinet",
    category: "Constructeur",
    dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  });
  project.view.positions = {
    [rack.id]: { x: 20, y: 20 },
    [switchDevice.id]: { x: 300, y: 20 },
    [firewall.id]: { x: 600, y: 20 },
    [router.id]: { x: 900, y: 20 },
    [server.id]: { x: 1200, y: 20 },
  };
  project.rackPlacements = {
    [switchDevice.id]: { rackId: rack.id, start: 24, height: 1 },
    [firewall.id]: { rackId: rack.id, start: 22, height: 1 },
    [router.id]: { rackId: rack.id, start: 20, height: 1 },
    [server.id]: { rackId: rack.id, start: 18, height: 1 },
  };
  return project;
}

test("new racks default to 24U and connect individual ports on the rack face", async ({ page }, testInfo) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await page.getByRole("button", { name: "Créer une baie", exact: true }).first().click();
  await expect(page.locator(".rack-unit-row")).toHaveCount(24);
  expect((await page.locator(".rack-unit-row").first().boundingBox())?.height).toBe(76);

  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "brassage.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(patchingProject())),
    });
  await expect(page.getByLabel("Nom du projet")).toHaveValue("brassage-test");
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await expect(page.locator(".rack-front-port")).toHaveCount(82);
  await expect(page.locator(".rack-brand-logo")).toHaveCount(1);
  await expect(page.locator(".rack-brand-logo")).toHaveAttribute("alt", "Fortinet logo");
  await expect(page.locator(".rack-cable-visible")).toHaveCount(0);
  await page.getByRole("button", { name: "Nouvelle baie", exact: true }).click();
  // One rack at a time: the new rack's tab is active, the other rack waits off screen.
  await expect(page.getByRole("tab")).toHaveCount(2);
  await expect(page.getByRole("tab").nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".rack-board.is-offscreen")).toHaveCount(1);
  await page.getByRole("tab").first().click();
  await expect(page.locator(".rack-board").first()).not.toHaveClass(/is-offscreen/);
  await expect(page.getByRole("button", { name: "FW-01 · Port 1 · SFP+ 10G · Libre" })).toHaveCSS("width", "38px");
  expect((await page.getByRole("button", { name: "SW-01 · Port 1 · RJ45 1G · Libre" }).boundingBox())!.width).toBeGreaterThanOrEqual(20);
  const switchPorts = page.locator('.rack-installed-device[aria-label^="SW-01"] .rack-front-port');
  // Like a real switch: odd ports on the top row, even ports just below them.
  const [firstSwitchPort, secondSwitchPort, thirdSwitchPort] = await Promise.all([
    switchPorts.nth(0).boundingBox(),
    switchPorts.nth(1).boundingBox(),
    switchPorts.nth(2).boundingBox(),
  ]);
  expect(secondSwitchPort?.x).toBe(firstSwitchPort?.x);
  expect(secondSwitchPort?.y).toBeGreaterThan(firstSwitchPort?.y ?? 0);
  expect(thirdSwitchPort?.y).toBe(firstSwitchPort?.y);
  const switchHeader = await page.locator('.rack-installed-device[aria-label^="SW-01"] .rack-face-header').boundingBox();
  expect(firstSwitchPort?.y).toBeGreaterThanOrEqual((switchHeader?.y ?? 0) + (switchHeader?.height ?? 0) - 1);
  const lastSwitchPort = await switchPorts.last().boundingBox();
  const switchFace = await page.locator('.rack-installed-device[aria-label^="SW-01"]').boundingBox();
  expect((lastSwitchPort?.x ?? 0) + (lastSwitchPort?.width ?? 0)).toBeLessThanOrEqual((switchFace?.x ?? 0) + (switchFace?.width ?? 0));
  const routerPorts = page.locator('.rack-installed-device[aria-label^="RT-08"] .rack-front-port');
  await expect(routerPorts).toHaveCount(8);
  const [firstRouterPort, lastRouterPort] = await Promise.all([routerPorts.first().boundingBox(), routerPorts.last().boundingBox()]);
  expect(lastRouterPort?.y).toBe(firstRouterPort?.y);
  await expect(page.locator('.rack-installed-device[aria-label^="SR-24"] .rack-front-port')).toHaveCount(24);

  await page.getByRole("button", { name: "SW-01 · Port 35 · SFP+ 10G · Libre" }).click();
  await page.getByRole("button", { name: "FW-01 · Port 1 · SFP+ 10G · Libre" }).click();
  // Two SFP+ ports accept several cable types: the choice is made right there.
  const cableMenu = page.getByRole("menu", { name: "Type de câble" });
  // Between SFP cages: fibre or DAC only (DAC explained on hover).
  await expect(cableMenu.getByRole("menuitem")).toHaveText([
    "Fibre multimode (LC/LC)",
    "Fibre monomode (LC/LC)",
    "DAC / Twinax (SFP, QSFP)",
    "AOC (SFP, QSFP)",
  ]);
  await expect(cableMenu.getByRole("menuitem", { name: /^DAC/ })).toHaveAttribute("title", /câble cuivre direct/);
  await cableMenu.getByRole("menuitem", { name: "Fibre monomode (LC/LC)", exact: true }).click();
  await expect(cableMenu).toHaveCount(0);
  const linkRow = page.locator(".rack-link-row");
  await expect(page.locator(".rack-links > summary")).toHaveText("1 liaison");
  // Grouped by pair of equipment, ports read from the first one named.
  await expect(page.locator(".rack-link-group > summary")).toHaveText(/FW-01\s*⇄\s*et\s*SW-01\s*· 1 lien/);
  await expect(linkRow.locator(".rack-pill-port")).toHaveText(["1", "35"]);
  await expect(linkRow).toHaveClass(/is-selected/);
  // The selected link is described in the small pill, not in a full-width bar.
  await expect(page.locator(".rack-link-pill")).toHaveCount(0);
  await expect(page.locator(".rack-cable-visible")).toHaveCount(1);
  // SFP+ to SFP+ (10G): the cable takes the ports' violet, whatever its type (fibre here).
  await expect(page.locator(".rack-cable-visible")).toHaveAttribute("stroke", "#9363d6"); // cordPalette["10g"]
  await expect(page.getByRole("button", { name: "SW-01 · Port 35 · SFP+ 10G · Raccordé" })).toBeVisible();
  const switchPort = page.getByRole("button", { name: "SW-01 · Port 35 · SFP+ 10G · Raccordé" });
  const firewallPort = page.getByRole("button", { name: "FW-01 · Port 1 · SFP+ 10G · Raccordé" });
  await expect(page.locator(".rack-installed-device.link-device-focused")).toHaveCount(2);
  const cable = page.locator(".rack-cable-visible");
  const anchors = await cable.evaluate((element) => {
    const values = (element.getAttribute("d") ?? "").match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    const board = element.closest(".rack-unit-board") as HTMLElement;
    const boardRect = board.getBoundingClientRect();
    const center = (selector: string) => {
      const rect = board.querySelector(selector)!.getBoundingClientRect();
      return [
        rect.left + rect.width / 2 - boardRect.left - board.clientLeft,
        rect.top + rect.height / 2 - boardRect.top - board.clientTop,
        rect.height / 2,
      ];
    };
    return {
      start: values.slice(0, 2),
      end: values.slice(-2),
      source: center('[aria-label^="SW-01 · Port 35"]'),
      target: center('[aria-label^="FW-01 · Port 1"]'),
    };
  });
  // The cable plugs into the edge of each port that faces the other end (the switch is above).
  expect(anchors.start[0]).toBeCloseTo(anchors.source[0], 0);
  const atEdge = (y: number, [, center, half]: number[]) => Math.min(Math.abs(y - center - half), Math.abs(y - center + half));
  expect(atEdge(anchors.start[1], anchors.source)).toBeLessThan(2);
  expect(anchors.end[0]).toBeCloseTo(anchors.target[0], 0);
  expect(atEdge(anchors.end[1], anchors.target)).toBeLessThan(2);
  await switchPort.hover();
  await expect(switchPort).toHaveClass(/link-focused/);
  await expect(firewallPort).toHaveClass(/link-focused/);
  const cableMidpoint = await cable.evaluate((element) => {
    const path = element as SVGPathElement;
    const point = path.getPointAtLength(path.getTotalLength() / 2);
    const screen = new DOMPoint(point.x, point.y).matrixTransform(path.getScreenCTM()!);
    return { x: screen.x, y: screen.y };
  });
  await page.mouse.move(cableMidpoint.x, cableMidpoint.y);
  await expect(page.locator(".rack-cable")).toHaveClass(/active/);
  const typeSelect = linkRow.getByRole("combobox", { name: /^Type de câble/ });
  await typeSelect.selectOption("DAC / Twinax");
  await expect(typeSelect).toHaveValue("DAC / Twinax");
  await typeSelect.selectOption("Fibre monomode");
  await expect(typeSelect).toHaveValue("Fibre monomode");
  await page.locator(".rack-workspace").screenshot({ path: testInfo.outputPath("rack-light.png") });
  await page.getByRole("button", { name: "Passer en mode sombre" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator(".rack-workspace").screenshot({ path: testInfo.outputPath("rack-dark.png") });

  await page.waitForTimeout(600);
  await page.reload();
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await page.getByRole("button", { name: "SW-01 · Port 35 · SFP+ 10G · Raccordé" }).click();
  await expect(page.locator(".rack-link-row").getByRole("combobox")).toHaveValue("Fibre monomode");

  await page.getByRole("button", { name: /^Supprimer la liaison : FW-01/ }).click();
  await expect(page.locator(".rack-cabling-layer path")).toHaveCount(0);

  await page.getByRole("tab").nth(1).click();
  const emptyRackDelete = page.getByRole("button", { name: /Supprimer la baie Baie/ }).last();
  page.once("dialog", (dialog) => dialog.dismiss());
  await emptyRackDelete.click();
  await expect(page.locator(".rack-board")).toHaveCount(2);
  page.once("dialog", (dialog) => dialog.accept());
  await emptyRackDelete.click();
  await expect(page.locator(".rack-board")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "SW-01 · Port 1 · RJ45 1G · Libre" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Supprimer la baie Rack-01" }).click();
  await expect(page.locator(".rack-board")).toHaveCount(0);
  await expect(page.locator(".rack-inventory-item").filter({ hasText: "SW-01" })).toBeVisible();
  await expect(page.locator(".rack-inventory-item").filter({ hasText: "FW-01" })).toBeVisible();
  await expect(page.locator(".unit-pill")).toHaveCount(0);
});
