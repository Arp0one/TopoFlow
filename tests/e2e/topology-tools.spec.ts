import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { blankProject, makeDevice, makePort } from "../../src/domain/model";

function sampleProject() {
  const project = blankProject("outils-topologie");
  const rows = [
    ["firewall", "FW-01", "192.168.10.1", "255.255.255.0", "10", 0, 0],
    ["switch", "SW-01", "192.168.10.2", "/24", "10", 320, 0],
    ["server", "SRV-01", "192.168.11.5", "", "10", 0, 220],
    ["camera", "CAM-01", "192.168.10.2", "", "20", 320, 220],
  ] as const;
  for (const [type, name, ip, mask, vlan, x, y] of rows) {
    const device = makeDevice(type, name);
    Object.assign(device, { ip, mask, vlan });
    project.devices.push(device);
    project.view.positions[device.id] = { x, y };
  }
  return project;
}
async function load(page: Page) {
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({
    name: "outils.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(sampleProject())),
  });
  await expect(page.locator(".react-flow__node")).toHaveCount(4);
}
const node = (page: Page, name: string) => page.locator(".react-flow__node").filter({ hasText: name });
const pngHeight = (bytes: Buffer) => bytes.readUInt32BE(20);

test("quick search finds a device by IP or type, centres and selects it", async ({ page }) => {
  await load(page);
  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", { name: "Rechercher un équipement par nom, IP ou type" });
  await expect(search).toBeFocused();
  await search.fill("192.168.11");
  const options = page.getByRole("dialog", { name: "Recherche rapide" }).getByRole("option");
  await expect(options).toHaveCount(1);
  await search.press("Enter");
  await expect(page.getByRole("dialog", { name: "Recherche rapide" })).toHaveCount(0);
  await expect(node(page, "SRV-01")).toHaveClass(/selected/);
  await page.keyboard.press("Control+k");
  await search.fill("caméra");
  await expect(options).toHaveText(/CAM-01/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Recherche rapide" })).toHaveCount(0);
});

test("filters hide types and highlight a VLAN without touching the project", async ({ page }) => {
  await load(page);
  await page.getByLabel("Filtres du schéma").click();
  const panel = page.locator(".filters-tool .tool-menu-content");
  const size = await panel.boundingBox();
  const picker = page.getByRole("button", { name: /Tous les types/ });
  await expect(picker).toHaveText("Tous les types (4)");
  await picker.click();
  const switches = page.getByRole("checkbox", { name: /Commutateur/ });
  await expect(page.locator(".type-picker-option", { hasText: "Commutateur" }).locator("small")).toHaveText("1");
  // The list floats over the panel: the panel itself keeps its size.
  expect(await panel.boundingBox()).toEqual(size);
  await switches.uncheck();
  await expect(node(page, "SW-01")).toBeHidden();
  await expect(page.getByRole("button", { name: "3 sur 4 affichés" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Filtres actifs" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".type-picker-list")).toHaveCount(0);
  await expect(panel).toBeVisible();
  await page.locator(".filters-section-head").getByRole("button", { name: "Tout afficher" }).click();
  await expect(node(page, "SW-01")).toBeVisible();

  const vlan = page.getByRole("combobox", { name: "Mettre en évidence un VLAN" });
  await expect(vlan.locator("option")).toContainText(["Aucun", "VLAN 10", "VLAN 20"]);
  expect((await vlan.boundingBox())!.width).toBeLessThan(160);
  await expect(panel).not.toContainText("restent normaux");
  await vlan.selectOption("20");
  await expect(node(page, "CAM-01")).not.toHaveClass(/filter-dimmed/);
  await expect(node(page, "FW-01")).toHaveClass(/filter-dimmed/);
  await page.getByRole("button", { name: "Réinitialiser le VLAN" }).click();
  await expect(node(page, "FW-01")).not.toHaveClass(/filter-dimmed/);
  // A single site (or none) has nothing to filter.
  await expect(panel.getByRole("heading", { name: "Sites" })).toHaveCount(0);

  await vlan.selectOption("20");
  await page.getByRole("button", { name: "Réinitialiser tous les filtres" }).click();
  await expect(node(page, "FW-01")).not.toHaveClass(/filter-dimmed/);
});

test("canvas toolbar: no search button, rare actions grouped under More", async ({ page }) => {
  await load(page);
  const toolbar = page.getByRole("toolbar", { name: "Outils du schéma" });
  await expect(toolbar.getByRole("button", { name: /Rechercher/ })).toHaveCount(0);
  for (const name of ["Outil de sélection", "Outil main : déplacer la vue", "Annuler", "Rétablir", "Ajuster à la vue"])
    await expect(toolbar.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(toolbar.getByLabel("Filtres du schéma")).toBeVisible();
  await expect(page.locator(".zoom-control")).toBeVisible();
  await toolbar.getByLabel("Plus d’actions").click();
  const menu = toolbar.locator(".more-tool .tool-menu-content");
  await expect(menu.locator(".tool-menu-label")).toHaveText(["Sélection", "Disposition", "Affichage"]);
  await expect(menu.getByRole("button")).toHaveText([
    "Dupliquer",
    "Supprimer",
    "Aligner à gauche",
    "Aligner en haut",
    "Répartir horizontalement",
    "Importer un inventaire (CSV)",
    /Afficher la grille/,
    /Aimantation à la grille/,
    /Animer les câbles/,
    /Afficher les interfaces/,
    /Afficher la légende/,
  ]);
});

test("the VLAN overview lists the plan’s VLANs, adds, checks networks, works out their range and removes them", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.getByRole("button", { name: "Adressage", exact: true }).click();
  const list = page.getByRole("region", { name: "Réseaux VLAN" });
  await expect(list.locator(".vlan-number")).toHaveText(["10", "20", "30", "40", "50", "110"]);
  // A number out of range says why it cannot be added; a number alone is enough.
  await list.getByLabel("Numéro de VLAN (1 à 4094)").fill("5000");
  await expect(list.getByText("Un numéro de VLAN va de 1 à 4094.")).toBeVisible();
  await expect(list.getByRole("button", { name: "Ajouter un VLAN" })).toBeDisabled();
  await list.getByLabel("Numéro de VLAN (1 à 4094)").fill("7");
  await list.getByRole("button", { name: "Ajouter un VLAN" }).click();
  await expect(list.locator(".vlan-number").first()).toHaveText("7");
  await list.getByRole("button", { name: "Retirer de la liste : VLAN 7" }).click();
  // A VLAN no device uses yet.
  await list.getByLabel("Numéro de VLAN (1 à 4094)").fill("20");
  await list.getByLabel("Nom du VLAN").fill("Labo");
  await expect(list.getByText("Ce VLAN est déjà dans la liste.")).toBeVisible();
  await list.getByLabel("Numéro de VLAN (1 à 4094)").fill("99");
  await list.getByRole("button", { name: "Ajouter un VLAN" }).click();
  await expect(list.locator(".vlan-number")).toHaveText(["10", "20", "30", "40", "50", "99", "110"]);
  // A network is checked, and a host address brought back to its network.
  const network = list.getByLabel("Adresse réseau · VLAN 99");
  await network.fill("10.99.0");
  await network.press("Enter");
  await expect(network).toHaveAttribute("aria-invalid", "true");
  await network.fill("10.99.0.7/24");
  await network.press("Enter");
  await expect(network).toHaveValue("10.99.0.0/24");
  await expect(network).not.toHaveAttribute("aria-invalid", "true");
  // The range, broadcast, mask and host count follow from the network.
  const row99 = list.locator("tr").filter({ has: page.getByLabel("Adresse réseau · VLAN 99") });
  await expect(row99).toContainText("10.99.0.1");
  await expect(row99).toContainText("10.99.0.254");
  await expect(row99).toContainText("10.99.0.255");
  await expect(row99).toContainText("255.255.255.0");
  // Escape leaves a field without storing what was typed.
  const name = list.getByLabel("Nom · VLAN 99");
  await name.fill("Autre");
  await name.press("Escape");
  await expect(name).toHaveValue("Labo");
  await list.getByRole("button", { name: "Retirer de la liste : VLAN 99" }).click();
  await expect(list.locator(".vlan-number")).toHaveText(["10", "20", "30", "40", "50", "110"]);
  // The list is the plan's own: any VLAN can be removed.
  await expect(list.getByRole("button", { name: "Retirer de la liste : VLAN 10" })).toHaveCount(1);
});

test("a VLAN's page gives its subnet, its router as gateway, its fixed hosts with the VLAN's DNS, and its DHCP range", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.getByRole("button", { name: "Adressage", exact: true }).click();
  // The plan is independent of the diagram: empty until its addresses are imported.
  await expect(page.locator(".addressing-summary")).toContainText("0 adresse");
  await page.getByRole("button", { name: "Importer depuis la topologie" }).click();
  await expect(page.getByRole("status").filter({ hasText: "adresses importées" })).toBeVisible();
  // Its number in the overview opens its page.
  await page.getByRole("region", { name: "Réseaux VLAN" }).getByRole("button", { name: "10", exact: true }).click();
  await expect(page.getByRole("tab", { name: /^VLAN 10/ })).toHaveAttribute("aria-selected", "true");
  const sheet = page.getByRole("region", { name: "VLAN 10" });
  await expect(sheet).toContainText("255.255.255.0");
  await expect(sheet).toContainText("192.168.10.255");
  await expect(sheet.getByLabel("Passerelle · VLAN 10")).toHaveValue("192.168.10.1");
  await expect(sheet).toContainText("Passerelle (routeur)");
  // DNS typed on the VLAN show on every host that has none of its own.
  await sheet.getByLabel("DNS primaire · VLAN 10").fill("192.168.10.5");
  await sheet.getByLabel("DNS primaire · VLAN 10").press("Enter");
  const hosts = page.getByRole("region", { name: "Adresses réservées" });
  await expect(hosts.getByLabel("DNS primaire · Switch cœur")).toHaveValue("192.168.10.5");
  // The DHCP range: its two ends, and how many addresses it gives.
  const dhcp = page.getByRole("region", { name: "Adresses non réservées (DHCP)" });
  await dhcp.getByLabel("Début de la plage · VLAN 10").fill("192.168.10.100");
  await dhcp.getByLabel("Début de la plage · VLAN 10").press("Enter");
  await dhcp.getByLabel("Fin de la plage · VLAN 10").fill("192.168.10.199");
  await dhcp.getByLabel("Fin de la plage · VLAN 10").press("Enter");
  await expect(dhcp).toContainText("100");
  // The WAN interfaces are in no VLAN.
  await page.getByRole("tab", { name: /^Hors VLAN/ }).click();
  await expect(
    page
      .getByRole("region", { name: "Hors VLAN" })
      .getByLabel(/^Nom d’hôte · .*WAN$/)
      .first(),
  ).toBeVisible();
  // A line typed by hand, in a VLAN's page, is in that VLAN.
  await page.getByRole("tab", { name: /^VLAN 20/ }).click();
  await page.getByRole("region", { name: "Adresses réservées" }).getByRole("button", { name: "Ajouter une adresse" }).click();
  await expect(page.getByRole("tab", { name: /^VLAN 20/ })).toContainText("8");
});

test("the addressing plan imports the diagram once, flags issues, stays independent of it and exports Excel", async ({ page }) => {
  await load(page);
  await page.getByRole("button", { name: "Adressage", exact: true }).click();
  await page.getByRole("button", { name: "Importer depuis la topologie" }).click();
  await page.getByRole("tab", { name: /^Toutes les adresses/ }).click();
  const row = (name: string) => page.locator(".host-table tbody tr").filter({ has: page.getByLabel(`Nom d’hôte · ${name}`) });
  await expect(row("SW-01")).toContainText("IP en double avec CAM-01");
  await expect(row("CAM-01")).toContainText("IP en double avec SW-01");
  await expect(row("FW-01")).toContainText("OK");
  // A second import copies nothing again.
  await page.getByRole("button", { name: "Importer depuis la topologie" }).click();
  await expect(page.getByRole("status").filter({ hasText: "déjà dans le plan" })).toBeVisible();
  await expect(page.getByLabel("Nom d’hôte · SW-01")).toHaveCount(1);
  const ip = page.getByLabel("IP / masque · CAM-01");
  // A malformed value is refused with a message and not saved.
  await ip.fill("192.168.20.300/40");
  await ip.press("Enter");
  await expect(row("CAM-01").getByRole("alert")).toContainText("192.168.1.10/24");
  await ip.fill("192.168.20.9/24");
  await ip.press("Enter");
  await expect(row("SW-01")).toContainText("OK");
  // The plan is its own: the diagram keeps its address.
  await row("CAM-01")
    .getByRole("button", { name: /Afficher sur le schéma/ })
    .click();
  await expect(node(page, "CAM-01")).toHaveClass(/selected/);
  await expect(node(page, "CAM-01")).not.toContainText("192.168.20.9");
  await page.getByRole("button", { name: "Adressage", exact: true }).click();

  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const excel = page.waitForEvent("download");
  await page.getByRole("button", { name: "Plan d’adressage Excel" }).click();
  expect((await excel).suggestedFilename()).toBe("outils-topologie-adressage.xlsx");
});

test("title block and legend are optional and add a band under PNG exports", async ({ page }) => {
  await load(page);
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  // The legend is on by default, without the title.
  const legend = page.getByRole("switch", { name: "Ajouter la légende" });
  await expect(legend).toHaveAttribute("aria-checked", "true");
  const withLegend = page.waitForEvent("download");
  await page.getByRole("button", { name: "Image PNG" }).click();
  const legendHeight = pngHeight(await readFile(await (await withLegend).path()));
  await legend.click();
  const plain = page.waitForEvent("download");
  await page.getByRole("button", { name: "Image PNG" }).click();
  const plainHeight = pngHeight(await readFile(await (await plain).path()));
  expect(legendHeight).toBeGreaterThan(plainHeight + 20);

  await page.getByRole("switch", { name: /titre et la date/ }).click();
  await page.getByLabel("Titre", { exact: true }).fill("Réseau du siège");
  await page.getByLabel("Titre", { exact: true }).press("Tab");
  await page.getByLabel("Version", { exact: true }).fill("2.1");
  await page.getByLabel("Version", { exact: true }).press("Tab");
  const framed = page.waitForEvent("download");
  await page.getByRole("button", { name: "Image PNG" }).click();
  const framedHeight = pngHeight(await readFile(await (await framed).path()));
  expect(framedHeight).toBeGreaterThan(plainHeight + 100);
});

test("the browser tab title names the active workspace, in the current language", async ({ page }) => {
  await load(page);
  await expect(page).toHaveTitle("TopoFlow - Topologie");
  for (const [button, title] of [
    ["Baies", "TopoFlow - Baies"],
    ["Plans", "TopoFlow - Plans"],
    ["Adressage", "TopoFlow - Adressage"],
  ] as const) {
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(page).toHaveTitle(title);
  }
  await page.getByRole("button", { name: /^Langue/ }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page).toHaveTitle("TopoFlow - Addressing");
});

test("sites filter appears only with at least two sites", async ({ page }) => {
  const p = blankProject("deux-sites");
  const paris = makeDevice("site", "Paris");
  const lyon = makeDevice("site", "Lyon");
  const sw = makeDevice("switch", "SW-PAR");
  sw.siteId = paris.id;
  p.devices.push(paris, lyon, sw);
  [paris, lyon, sw].forEach((device, index) => (p.view.positions[device.id] = { x: index * 400, y: 0 }));
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByLabel("Filtres du schéma").click();
  const panel = page.locator(".filters-tool .tool-menu-content");
  await expect(panel.getByRole("heading", { name: "Sites" })).toBeVisible();
  await expect(panel.getByRole("checkbox", { name: "Paris" })).toBeChecked();
  await expect(panel.getByRole("checkbox", { name: "Lyon" })).toBeChecked();
});

test("fit to view recentres and zooms to show every device", async ({ page }) => {
  await load(page);
  await page.getByLabel("Zoom (%)").fill("200");
  await page.getByLabel("Zoom (%)").press("Enter");
  await page.getByRole("button", { name: "Outil main : déplacer la vue" }).click();
  await page.mouse.move(900, 500);
  await page.mouse.down();
  await page.mouse.move(300, 200, { steps: 6 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Ajuster à la vue" }).click();
  const pane = (await page.locator(".react-flow").boundingBox())!;
  for (const name of ["FW-01", "SW-01", "SRV-01", "CAM-01"]) {
    await expect(node(page, name)).toBeInViewport();
    // The view moves with an animation: wait until the device has settled inside the pane.
    await expect
      .poll(async () => {
        const box = (await node(page, name).boundingBox())!;
        return box.x >= pane.x && box.x + box.width <= pane.x + pane.width;
      })
      .toBe(true);
  }
});

test("framing the diagram keeps the lowest devices above the floating toolbar", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.getByRole("button", { name: "Ajuster à la vue" }).click();
  const toolbarTop = (await page.locator(".toolbar").boundingBox())!.y;
  await expect
    .poll(async () =>
      Math.max(...(await page.locator(".react-flow__node").evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().bottom)))),
    )
    .toBeLessThan(toolbarTop);
});

test("cables can show moving traffic, off by default and kept with the project", async ({ page }) => {
  const project = sampleProject();
  const [source, target] = project.devices;
  project.connections.push({
    id: "cable",
    source: source.id,
    target: target.id,
    sourceSide: "right",
    targetSide: "left",
    type: "RJ45 cuivre",
    label: "",
    color: "#0ea5e9",
    width: 3,
    dashed: false,
  });
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({
    name: "cables.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await expect(page.locator(".react-flow__edge-path")).toHaveCount(1);
  await expect(page.locator(".cable-pulse")).toHaveCount(0);
  await page.getByLabel("Plus d’actions").click();
  await page.getByRole("button", { name: "Animer les câbles" }).click();
  await expect(page.locator(".cable-pulse")).toHaveCount(1);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(page.locator(".cable-pulse")).toHaveCount(1);
});

test("a service is typed, with no list to choose from, and a known name brings its logo", async ({ page }) => {
  await load(page);
  await node(page, "SRV-01").click();
  const field = page.getByLabel("Nouveau service ou application");
  await field.click();
  await expect(page.getByRole("checkbox", { name: "Docker" })).toHaveCount(0);
  await field.fill("Nextcloud");
  await field.press("Enter");
  await field.fill("Mon appli");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  const services = page.locator(".device-services li");
  await expect(services).toHaveCount(2);
  // Nextcloud is a known brand: its logo comes with it; one's own name has none.
  await expect(services.first().locator("img")).toHaveCount(1);
  await expect(services.nth(1).locator("img")).toHaveCount(0);
  // A click on the logo place opens a small choice over the panel; Escape closes it alone, a pick too.
  const logo = services.nth(1).getByRole("button", { name: "Logo de Mon appli" });
  const choice = page.getByRole("dialog", { name: "Logo de Mon appli" });
  await logo.click();
  await expect(choice).toBeVisible();
  // The same choice as the device's logo, import included.
  await expect(choice.getByRole("button", { name: "Importer un logo" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(choice).toHaveCount(0);
  await expect(page.locator(".device-services")).toBeVisible();
  await logo.click();
  await choice.getByLabel("Rechercher un logo").fill("docker");
  await choice.getByRole("radio", { name: "Docker" }).click();
  await expect(choice).toHaveCount(0);
  await expect(services.nth(1).locator("img")).toHaveCount(1);
});

test("quick search also finds a device by MAC address or serial number", async ({ page }) => {
  const project = sampleProject();
  Object.assign(project.devices[2], { mac: "AA:BB:CC:00:11:22", serial: "SN-4242" });
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "serial.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
  await expect(page.locator(".react-flow__node")).toHaveCount(4);
  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", { name: "Rechercher un équipement par nom, IP ou type" });
  await search.fill("sn-4242");
  await expect(page.locator(".quick-search").getByRole("option")).toHaveCount(1);
  await search.fill("aa:bb:cc");
  await expect(page.locator(".quick-search").getByRole("option").first()).toContainText("SRV-01");
});

test("a click in the library adds a device even when another one is selected", async ({ page }) => {
  await load(page);
  await node(page, "FW-01").click();
  await page.getByRole("button", { name: "Ajouter : Routeur", exact: true }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(5);
  await expect(node(page, "FW-01")).toBeVisible();
});

test("a device shows its status, not its end of support; an access point lists its SSIDs", async ({ page }) => {
  await load(page);
  await node(page, "SRV-01").click();
  await page.getByLabel("Statut").selectOption({ label: "À retirer" });
  await expect(node(page, "SRV-01").locator(".card-flag")).toHaveText("À retirer");
  // Lifecycle is inventory, edited in the racks: the diagram neither edits nor shows it.
  await expect(page.getByText("Cycle de vie")).toHaveCount(0);
  await page.getByRole("button", { name: "Ajouter : Borne Wi-Fi", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter un SSID" }).click();
  await page.getByLabel("Nom du SSID 1").fill("Invités");
  await page.getByLabel("VLAN 1").fill("30");
  await expect(page.getByLabel("Nom du SSID 1")).toHaveValue("Invités");
});

test("a cable takes a waypoint with a double click, and goes back to the automatic route", async ({ page }) => {
  const project = sampleProject();
  const [source, target] = project.devices;
  project.connections.push({
    id: "cable",
    source: source.id,
    target: target.id,
    sourceSide: "right",
    targetSide: "left",
    type: "RJ45 cuivre",
    label: "",
    color: "#0ea5e9",
    width: 3,
    dashed: false,
    bandwidth: "10 Gbit/s",
  });
  source.ports = [{ ...source.ports[0], id: "p1", name: "1", type: "RJ45" }];
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "route.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
  const edge = page.locator(".react-flow__edge-interaction").first();
  // Sent to the cable itself: right after an import, it can still be outside the visible area.
  await edge.dispatchEvent("click");
  await expect(page.locator(".cable-warning")).toContainText("Débit supérieur aux ports de");
  // The selected cable stands out: a halo under it, and a thicker line.
  await expect(page.locator(".cable-selection")).toHaveCount(1);
  await expect(page.locator(".react-flow__edge.selected .react-flow__edge-path")).toHaveCSS("stroke-width", "4.5px");
  await edge.dispatchEvent("dblclick", { clientX: 400, clientY: 300 });
  await expect(page.locator(".cable-waypoint")).toHaveCount(1);
  await page.getByRole("button", { name: "Revenir au tracé automatique" }).click();
  await expect(page.locator(".cable-waypoint")).toHaveCount(0);
});

test("two devices can form a high-availability pair", async ({ page }) => {
  await load(page);
  for (const name of ["FW-01", "SRV-01"]) {
    await node(page, name).click();
    await page.getByLabel("Redondance").selectOption({ label: "Haute disponibilité (HA)" });
    await page.getByLabel("Nom du groupe").fill("HA-1");
    await page.getByLabel("Nom du groupe").press("Enter");
    await expect(node(page, name).locator(".card-flag")).toContainText("HA · HA-1");
  }
  await expect(page.locator(".inspector")).toContainText("Avec FW-01");
});

test("the physical view shows the real cables, and a cable can be retyped from it", async ({ page }) => {
  const project = sampleProject();
  const [source, target] = project.devices;
  source.ports = [{ ...makePort("1"), id: "s1", type: "SFP+" }];
  target.ports = [{ ...makePort("1"), id: "t1", type: "SFP+" }];
  project.physicalLinks.push({
    id: "wire",
    sourceDeviceId: source.id,
    sourcePortId: "s1",
    targetDeviceId: target.id,
    targetPortId: "t1",
    cableType: "Fibre monomode",
    label: "",
  });
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "wire.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
  await expect(page.locator(".react-flow__node")).toHaveCount(4);
  await expect(page.locator(".react-flow__edge-path")).toHaveCount(0);
  await page.getByRole("button", { name: "Physique" }).click();
  await expect(page.locator(".react-flow__edge-path")).toHaveCount(1);
  await page.locator(".react-flow__edge-path").first().dispatchEvent("click");
  await page.getByLabel("Type de câble").selectOption({ label: "AOC (SFP, QSFP)" });
  await expect(page.getByLabel("Type de câble")).toHaveValue("AOC");
  await page.getByRole("button", { name: "Logique" }).click();
  await expect(page.locator(".react-flow__edge-path")).toHaveCount(0);
});

test("a cable can be plugged from the physical view, even to a device without ports", async ({ page }) => {
  await load(page);
  await page.getByRole("button", { name: "Physique" }).click();
  await node(page, "FW-01").hover();
  const from = node(page, "FW-01").locator(".react-flow__handle-right");
  const to = node(page, "SW-01").locator(".react-flow__handle-left");
  await from.dragTo(to, { force: true });
  await expect(page.getByRole("dialog", { name: "Nouveau câble" })).toBeVisible();
  await page.getByRole("button", { name: "Brancher le câble" }).click();
  await expect(page.locator(".react-flow__edge-path")).toHaveCount(1);
  await page.getByRole("button", { name: "Logique" }).click();
  await expect(page.locator(".react-flow__edge-path")).toHaveCount(0);
});

test("an inventory file adds devices after a preview", async ({ page }) => {
  await load(page);
  await page.getByLabel("Plus d’actions").click();
  await page.getByRole("button", { name: "Importer un inventaire (CSV)" }).click();
  await page
    .getByLabel("Fichier CSV")
    .setInputFiles({ name: "parc.csv", mimeType: "text/csv", buffer: Buffer.from("nom;type;ip\nNOUVEAU-01;Routeur;10.1.1.1\nFW-01;Pare-feu;\n") });
  await expect(page.getByRole("dialog", { name: "Importer un inventaire" })).toContainText("1 équipement(s) à ajouter");
  await page.getByRole("button", { name: "Ajouter au projet" }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(5);
});

test("the project keeps versions that can be compared and restored", async ({ page }) => {
  await load(page);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.getByRole("button", { name: "Ajouter : Routeur", exact: true }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(5);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.getByLabel("Mes projets", { exact: true }).click();
  await page.getByRole("button", { name: "Historique" }).click();
  const dialog = page.getByRole("dialog", { name: "Historique des versions" });
  await dialog.locator("li button").first().click();
  await expect(dialog).toContainText("Ajoutés :");
  await dialog.getByRole("button", { name: "Restaurer cette version" }).click();
  await expect(page.locator(".react-flow__node")).toHaveCount(4);
});

test("the customer version leaves addresses out of diagram exports", async ({ page }) => {
  await load(page);
  await expect(page.locator(".diagram-detail").first()).toBeVisible();
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  await expect(page.getByRole("note")).toHaveCount(0);
  await page.getByRole("switch", { name: "Version client" }).click();
  // What it leaves is said before sending.
  await expect(page.getByRole("note")).toContainText("Restent visibles : VLAN, modèles, noms des zones et libellés des câbles.");
  const svg = page.waitForEvent("download");
  await page.getByRole("button", { name: "Dessin SVG" }).click();
  const drawing = await readFile((await (await svg).path())!, "utf8");
  expect(drawing).toContain("SW-01");
  expect(drawing).not.toMatch(/\b192\.168\.\d+\.\d+/);
  // PNG and PDF copy the screen, which hides the same details for that time.
  await page.locator(".canvas .react-flow").evaluate((diagram) => diagram.setAttribute("data-redacted", ""));
  await expect(page.locator(".diagram-detail").first()).toBeHidden();
});

test("a patch panel port leads on to what is cabled behind it", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await page.getByRole("button", { name: /^Switch cœur · Port 1 ·/ }).hover();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toContainText("Panneau de brassage A · port 1");
  await expect(tooltip).toContainText("Borne 1er étage · port 1");

  await page.getByRole("button", { name: /^Panneau de brassage A · Port 1 ·/ }).hover();
  await expect(tooltip).toContainText("Switch cœur · port 1");
  await expect(tooltip).toContainText("Arrière");
  await expect(tooltip).toContainText("Borne 1er étage · port 1");
});

test("presentation mode shows the logical or the physical view", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.locator(".present-button").click();
  const views = page.getByRole("group", { name: "Vue du schéma" });
  await expect(views.getByRole("button", { name: "Logique" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".react-flow__node").filter({ hasText: "Panneau de brassage A" })).toHaveCount(0);
  await views.getByRole("button", { name: "Physique" }).click();
  await expect(page.locator(".react-flow__node").filter({ hasText: "Panneau de brassage A" })).toBeVisible();
  // The view chosen there stays once the presentation is over.
  await page.keyboard.press("Escape");
  await expect(page.locator(".toolbar").getByRole("button", { name: "Physique" })).toHaveAttribute("aria-pressed", "true");
});

test("Internet, a site and a zone show the same selection ring as the cards", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  // Read the ring once drawn, not while it fades in.
  await page.addStyleTag({ content: "* { transition: none !important; }" });
  const ring = async (selector: string) => {
    await page.locator(selector).first().dispatchEvent("click");
    return page
      .locator(`${selector} .is-selected`)
      .first()
      .evaluate((element) => {
        const halo = element.querySelector(".node-halo");
        return halo ? getComputedStyle(halo).stroke : getComputedStyle(element).boxShadow.split(")")[0] + ")";
      });
  };
  const card = await ring(".react-flow__node:has(.device-kind-switch)");
  expect(card).toContain("color");
  expect(await ring(".react-flow__node:has(.device-kind-cloud)")).toBe(card);
  expect(await ring(".react-flow__node:has(.device-kind-site)")).toBe(card);
  expect(await ring(".react-flow__node:has(.container-node)")).toBe(card);
});

test("the minimap's frame keeps its size while the diagram is scrolled, and its wheel zooms", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  const frame = () =>
    page.locator(".react-flow__minimap-svg").evaluate((svg) => {
      const width = Number(/h(-?[\d.]+)v/.exec(svg.querySelector(".react-flow__minimap-mask")!.getAttribute("d")!.split("z")[1])![1]);
      return Math.round((width * svg.clientWidth) / Number(svg.getAttribute("viewBox")!.split(" ")[2]));
    });
  await expect.poll(frame).toBeGreaterThan(20);
  // Internet and the sites keep their outline there, the cloud as a cloud.
  await expect(page.locator("path.react-flow__minimap-node")).toHaveCount(3);
  // Once the import has framed the diagram.
  await page.waitForTimeout(800);
  const before = await frame();
  const zoom = await page.getByLabel("Zoom (%)").inputValue();
  // The wheel over the diagram scrolls it: no zoom.
  await page.mouse.move(700, 500);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 300);
  await expect(page.getByLabel("Zoom (%)")).toHaveValue(zoom);
  await page.waitForTimeout(600);
  expect(await frame()).toBe(before);
  const minimap = (await page.locator(".react-flow__minimap-svg").boundingBox())!;
  await page.mouse.move(minimap.x + minimap.width / 2, minimap.y + minimap.height / 2);
  await page.mouse.wheel(0, -100);
  await expect(page.getByLabel("Zoom (%)")).not.toHaveValue(zoom);
});

test("every pictogram sits in the middle of its circle, in every workspace", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  for (const workspace of ["Topologie", "Baies", "Plans", "Adressage"]) {
    await page.getByRole("button", { name: workspace, exact: true }).click();
    // The addressing plan is independent of the diagram: its lines, and their pictograms, come from an import.
    if (workspace === "Adressage") {
      await page.getByRole("button", { name: "Importer depuis la topologie" }).click();
      await page.getByRole("tab", { name: /^Toutes les adresses/ }).click();
    }
    await expect(page.locator(".network-symbol").first()).toBeVisible();
    const offCentre = await page.evaluate(
      () =>
        [...document.querySelectorAll(".network-symbol")].filter((symbol) => {
          const svg = symbol.querySelector("svg");
          const circle = symbol.getBoundingClientRect();
          if (!svg || circle.width < 8) return false;
          const glyph = svg.getBoundingClientRect();
          const dx = glyph.x + glyph.width / 2 - (circle.x + circle.width / 2);
          const dy = glyph.y + glyph.height / 2 - (circle.y + circle.height / 2);
          return Math.abs(dx) > 1 || Math.abs(dy) > 1;
        }).length,
    );
    expect(offCentre, workspace).toBe(0);
  }
});

test("each view keeps the zoom it was left at", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  // Once the import has framed the diagram.
  await page.waitForTimeout(800);
  const zoom = page.getByLabel("Zoom (%)");
  await zoom.fill("150");
  await zoom.press("Enter");
  await expect(zoom).toHaveValue("150");
  const views = page.locator(".toolbar");
  await views.getByRole("button", { name: "Physique" }).click();
  // Shown for the first time: framed, which the framing animation reaches in a moment.
  await expect(zoom).not.toHaveValue("150");
  await page.waitForTimeout(800);
  const physical = await zoom.inputValue();
  await views.getByRole("button", { name: "Logique" }).click();
  await expect(zoom).toHaveValue("150");
  await views.getByRole("button", { name: "Physique" }).click();
  await expect(zoom).toHaveValue(physical);
});

test("the presentation card keeps its symbol small beside the device name", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.locator(".present-button").click();
  await page.locator(".react-flow__node").filter({ hasText: "Switch cœur" }).first().click();
  const card = page.locator(".presentation-card");
  await expect(card.locator("header strong")).toHaveText("Switch cœur");
  const symbol = await card.locator(".presentation-card-symbol").boundingBox();
  expect(symbol?.width).toBe(38);
  expect(symbol?.height).toBe(38);
});

test("searching from the physical view finds devices at their place there, or back in the logical view", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.locator(".toolbar").getByRole("button", { name: "Physique" }).click();
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog", { name: "Recherche rapide" }).getByRole("combobox").fill("example.com");
  await page.keyboard.press("Enter");
  await expect(page.locator(".toolbar").getByRole("button", { name: "Logique" })).toHaveAttribute("aria-pressed", "true");
});

test("arranging devices is not offered in the physical view", async ({ page }) => {
  await load(page);
  await page.getByRole("button", { name: "Physique" }).click();
  await page.keyboard.press("Control+a");
  await page.getByLabel("Plus d’actions").click();
  await expect(page.getByRole("button", { name: "Aligner à gauche" })).toBeDisabled();
});

test("the legend lists the kinds of link of the view shown, and is kept with the project", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await expect(page.locator(".diagram-legend")).toHaveCount(0);
  await page.getByLabel("Plus d’actions").click();
  await page.getByRole("button", { name: "Afficher la légende" }).click();
  const legend = page.locator(".diagram-legend ul").first().locator("li");
  // The logical view does not tell cable types apart: they belong to the physical one.
  await expect(legend).toHaveText(["Liaison", "VPN site-à-site", "Accès Internet", "Service en ligne"]);
  // Then the VLANs of the devices shown, named in the project's VLAN list.
  const vlans = page.locator(".diagram-legend ul").nth(1).locator("li");
  await expect(vlans.first()).toHaveText("10 · Administration · 192.168.10.0/24");
  await expect(vlans).toHaveCount(6);
  // The physical view has no VPN nor online service: its legend follows.
  await page.locator(".toolbar").getByRole("button", { name: "Physique" }).click();
  await expect(legend).toHaveText(["RJ45 cuivre", "Fibre monomode (LC/LC)", "DAC / Twinax (SFP, QSFP)"]);
  await expect(page.locator(".diagram-legend ul")).toHaveCount(1);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(page.locator(".diagram-legend")).toBeVisible();
});

test("a link carrying several VLANs reads Trunk, and its mode can be set by hand", async ({ page }) => {
  const fs = await import("node:fs/promises");
  const demo = JSON.parse(await fs.readFile("examples/demo-fr.json", "utf8"));
  const id = (name: string) => demo.devices.find((device: { name: string }) => device.name === name).id;
  const printer = demo.connections.find(
    (c: { source: string; target: string }) => c.source === id("Switch RDC") && c.target === id("Imprimante accueil"),
  ).id;
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await expect(page.locator(".react-flow__edge-text").filter({ hasText: "Trunk · LACP-1" }).first()).toBeAttached();
  // The printer's link carries VLAN 10 only: an access link, made a trunk by hand.
  await page.locator(`[data-id="${printer}"] .react-flow__edge-interaction`).dispatchEvent("click");
  const mode = page.getByLabel("Mode VLAN");
  await expect(mode.locator("option:checked")).toHaveText("Automatique (Accès)");
  await expect(page.getByText("VLAN transportés : 10")).toBeVisible();
  await mode.selectOption("trunk");
  await expect(page.locator(`[data-id="${printer}"] .react-flow__edge-text`)).toHaveText(/^Trunk/);
  await mode.selectOption("");
  await expect(page.locator(`[data-id="${printer}"] .react-flow__edge-text`)).toHaveCount(0);
});

test("interfaces can be shown at the ends of the logical links, and the network between routers", async ({ page }) => {
  // A firewall and a router sharing a /30 on their WAN interfaces.
  const project = blankProject("interfaces");
  const fw = makeDevice("firewall", "FW");
  const rt = makeDevice("router", "RT");
  fw.interfaces = [{ id: "fw-wan", name: "WAN", ip: "10.0.0.1", mask: "/30", vlan: "", primary: true }];
  rt.interfaces = [{ id: "rt-wan", name: "WAN", ip: "10.0.0.2", mask: "/30", vlan: "", primary: true }];
  project.devices.push(fw, rt);
  project.view.positions[fw.id] = { x: 0, y: 0 };
  project.view.positions[rt.id] = { x: 0, y: 320 };
  project.connections.push({
    id: "wan",
    source: fw.id,
    target: rt.id,
    sourceSide: "bottom",
    targetSide: "top",
    type: "RJ45 cuivre",
    label: "",
    color: "#0ea5e9",
    width: 3,
    dashed: false,
  });
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name: "interfaces.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await expect(page.locator(".react-flow__edge-text").filter({ hasText: "10.0.0.0/30" }).first()).toBeAttached();
  await expect(page.locator(".cable-end")).toHaveCount(0);
  await page.getByLabel("Plus d’actions").click();
  await page.getByRole("button", { name: "Afficher les interfaces" }).click();
  await expect(page.locator(".cable-end").filter({ hasText: /^WAN \.1$/ })).toHaveCount(1);
  await expect(page.locator(".cable-end").filter({ hasText: /^WAN \.2$/ })).toHaveCount(1);
  await page.getByRole("button", { name: "Physique" }).click();
  await expect(page.locator(".cable-end")).toHaveCount(0);
});

test("a site chosen alone keeps its place and comes to the centre, in both views", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  const canvas = page.locator(".canvas");
  const centred = async () => {
    const [box, area] = await Promise.all([
      page.locator(".react-flow__node").filter({ hasText: "Routeur Lyon" }).first().boundingBox(),
      canvas.boundingBox(),
    ]);
    return Math.abs(box!.x + box!.width / 2 - (area!.x + area!.width / 2)) < area!.width / 4;
  };
  for (const view of ["Logique", "Physique"]) {
    await page.locator(".toolbar").getByRole("button", { name: view }).click();
    await page.getByLabel("Site affiché").selectOption({ label: "Agence · Lyon" });
    await expect.poll(centred).toBe(true);
    // Internet stays with the site; the servers' zone of Paris goes.
    await expect(page.locator(".react-flow__node").filter({ hasText: "Internet" }).first()).toBeAttached();
    await expect(page.locator(".react-flow__node").filter({ hasText: "VLAN 20 · Serveurs" })).toBeHidden();
    await page.getByLabel("Site affiché").selectOption({ index: 0 });
  }
});

test("switching views drops a cable selected in the other one, and keeps a device shown in both", async ({ page }) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.locator(".react-flow__edge-path").first().dispatchEvent("click");
  await expect(page.locator(".inspector")).toBeVisible();
  await page.locator(".toolbar").getByRole("button", { name: "Physique" }).click();
  await expect(page.locator(".inspector")).toHaveCount(0);
  await page.locator(".react-flow__node").filter({ hasText: "Switch cœur" }).first().click();
  await expect(page.locator(".inspector")).toContainText("Switch cœur");
  await page.locator(".toolbar").getByRole("button", { name: "Logique" }).click();
  await page.waitForTimeout(200);
  await expect(page.locator(".inspector")).toContainText("Switch cœur");
});
