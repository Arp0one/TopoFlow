import { test, expect } from "@playwright/test";
import { blankProject, makeDevice, type DeviceType } from "../../src/domain/model";
import { cableColors, defaultLinkType } from "../../src/domain/catalog";

test("create sites, assign equipment and preserve it when a site is removed", async ({ page }) => {
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  for (const name of ["Paris", "Lyon"]) {
    await page.getByRole("button", { name: "Ajouter : Site", exact: true }).click();
    await page.getByLabel("Nom de l’équipement").fill(name);
    await page.getByLabel("Nom de l’équipement").press("Enter");
  }
  await page.getByRole("button", { name: "Ajouter : Routeur", exact: true }).click();
  await page.getByLabel("Site de rattachement").selectOption({ label: "Paris" });
  await expect(page.locator(".library .site-member").filter({ hasText: "Paris" })).toContainText("1 équipement");
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(page.locator(".device-kind-site")).toHaveCount(2);
  await page.locator(".library .site-member").filter({ hasText: "Paris" }).click();
  await expect(page.getByLabel("Adresse du site")).toBeVisible();
  await expect(page.locator(".inspector .site-member")).toHaveCount(1);
  await page.getByLabel("Supprimer la sélection", { exact: true }).click();
  await expect(page.locator(".device-kind-site")).toHaveCount(1);
  await page.getByLabel("Ajuster à la vue").click();
  await page.locator(".device-kind-router").click();
  // The router left the removed site; with a single site left, the site picker is hidden.
  await expect(page.locator(".library .site-member").filter({ hasText: "Paris" })).toHaveCount(0);
  await expect(page.getByLabel("Site de rattachement")).toHaveCount(0);
});

test("services have distinct shapes, link types and persisted metadata", async ({ page }) => {
  const p = blankProject("Infrastructure multi-sites");
  const nodes: [DeviceType, string, number, number][] = [
    ["site", "Paris", 0, 600],
    ["site", "Lyon", 700, 600],
    ["router", "Fibre Orange", 0, 300],
    ["cloud", "Internet", 350, 0],
    ["saas", "Microsoft 365", 700, 0],
    ["switch", "SW-PARIS", 0, 850],
  ];
  for (const [type, name, x, y] of nodes) {
    const d = makeDevice(type, name);
    d.id = name;
    p.devices.push(d);
    p.view.positions[name] = { x, y };
  }
  p.devices[5].siteId = "Paris";
  for (const [source, target, sourceSide, targetSide] of [
    ["Paris", "Fibre Orange", "top", "bottom"],
    ["Fibre Orange", "Internet", "top", "left"],
    ["Internet", "Microsoft 365", "right", "left"],
    ["Paris", "SW-PARIS", "bottom", "top"],
  ] as const) {
    const type = defaultLinkType(p.devices.find((d) => d.id === source)!.type, p.devices.find((d) => d.id === target)!.type);
    p.connections.push({
      id: `${source}-${target}`,
      source,
      target,
      sourceSide,
      targetSide,
      type,
      label: "",
      color: cableColors[type],
      width: 2,
      dashed: false,
    });
  }
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  await page.locator("input[type=file]").setInputFiles({
    name: "sites.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await expect(page.locator(".device-kind-cloud")).toBeVisible();
  await expect(page.locator(".device-kind-saas")).toHaveCount(1);
  await page.locator(".react-flow__edge-path").first().click({ force: true });
  await expect(page.getByLabel("Type de liaison")).toHaveValue("link");
  await expect(page.getByLabel("Type de liaison").locator("option")).toHaveText([
    "Liaison",
    "VPN site-à-site",
    "Liaison radio",
    "Autre (type libre)",
  ]);
  await page.getByLabel("Type de liaison").selectOption("VPN site-à-site");
  // No Internet end on this link: no carrier field.
  await expect(page.getByLabel("Opérateur / fournisseur")).toHaveCount(0);
  await page.getByLabel("Débit", { exact: true }).fill("1 Gbit/s");
  await page.getByLabel("Débit", { exact: true }).press("Enter");
  await expect(page.locator('.react-flow__edge-path[style*="9, 5"], .react-flow__edge-path[style*="9 5"]')).toHaveCount(1);
  // Select the access cable with a click sent to the cable itself: a click at screen coordinates
  // could land on a label or another cable drawn over it.
  await page.locator('[data-id="Fibre Orange-Internet"] .react-flow__edge-path').first().dispatchEvent("click");
  await page.getByLabel("Opérateur / fournisseur").fill("Orange Business");
  await page.getByLabel("Opérateur / fournisseur").press("Enter");
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.getByLabel("Ajuster à la vue").click();
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.screenshot({ path: "test-results/multisite.png", fullPage: true });
  await page.reload();
  await expect(page.locator(".device-kind-site")).toHaveCount(2);
  await expect(page.locator(".canvas-legend")).toHaveCount(0);
  await expect(page.locator(".react-flow__edge-text").filter({ hasText: "VPN site-à-site" })).toBeVisible();
  await expect(page.locator(".canvas-feedback")).toHaveCount(0);
});

test("a site shows its whole address on its own lines, apart from its device count", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: "Ajouter : Site", exact: true }).first().click();
  await page.locator(".device-kind-site").click();
  const address = "12 boulevard Voltaire, 75011 Paris, France";
  await page.getByLabel("Adresse du site").fill(address);
  await page.getByLabel("Adresse du site").press("Tab");
  const shown = page.locator(".device-kind-site .site-address");
  await expect(shown).toHaveText(address);
  await expect(page.locator(".device-kind-site .site-summary")).toHaveText("0 équipement(s)");
  const clipped = await shown.evaluate((element) => element.scrollHeight > element.clientHeight + 1);
  expect(clipped).toBe(false);
});
