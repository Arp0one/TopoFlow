import { test, expect } from "@playwright/test";
import { jsPDF } from "jspdf";
import { blankProject, makeDevice } from "../../src/domain/model";

function completeFixture() {
  const project = blankProject("export-complet");
  const rackA = makeDevice("rack", "Baie-01");
  const rackB = makeDevice("rack", "Baie-02");
  rackA.rackUnits = 12;
  rackB.rackUnits = 18;
  const sw = makeDevice("switch", "SW-01");
  const nas = makeDevice("nas", "NAS-01");
  project.devices.push(rackA, rackB, sw, nas);
  project.view.positions = {
    [rackA.id]: { x: 0, y: 0 },
    [rackB.id]: { x: 400, y: 0 },
    [sw.id]: { x: 800, y: 0 },
    [nas.id]: { x: 1100, y: 0 },
  };
  project.rackPlacements[sw.id] = { rackId: rackA.id, start: 3, height: 2 };
  project.physicalLinks.push({
    id: "cable-01",
    sourceDeviceId: sw.id,
    sourcePortId: sw.ports[0].id,
    targetDeviceId: nas.id,
    targetPortId: nas.ports[0].id,
    cableType: "RJ45 cuivre",
    label: "Brassage 01",
  });
  project.plans = [
    {
      id: "plan-01",
      name: "Salle A",
      building: "Bâtiment principal",
      width: 600,
      height: 400,
      pixelsPerMeter: 50,
      showDimensions: true,
      backgroundType: "none",
      walls: [{ x1: 50, y1: 50, x2: 350, y2: 50, thicknessMeters: 0.12 }],
      placements: { [rackA.id]: { x: 100, y: 120 } },
    },
    {
      id: "plan-02",
      name: "Salle B",
      building: "Annexe",
      width: 600,
      height: 400,
      pixelsPerMeter: 100,
      showDimensions: false,
      backgroundType: "none",
      walls: [{ x1: 20, y1: 20, x2: 400, y2: 20, thicknessMeters: 0.2 }],
      placements: { [rackB.id]: { x: 180, y: 150 } },
    },
  ];
  project.icons = [
    {
      id: "logo-01",
      name: "Constructeur",
      category: "Réseau",
      dataUrl: "data:image/png;base64,AAAA",
    },
  ];
  sw.iconId = "logo-01";
  return project;
}

test("JSON complet restaure les espaces et les exports visuels suivent l’espace actif", async ({ page }) => {
  const project = completeFixture();
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "export-complet.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(project)),
    });
  await expect(page.getByLabel("Nom du projet")).toHaveValue("export-complet");

  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Exporter · Topologie" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Télécharger le projet" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Sauvegarder seulement/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Dessin SVG" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Image PNG" })).toBeVisible();
  const jsonPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger le projet" }).click();
  const jsonDownload = await jsonPromise;
  const jsonPath = await jsonDownload.path();
  const fs = await import("node:fs/promises");
  const restored = JSON.parse(await fs.readFile(jsonPath!, "utf8"));
  expect(restored.devices.map((item: { id: string }) => item.id)).toEqual(project.devices.map((item) => item.id));
  expect(restored.connections).toEqual(project.connections);
  expect(restored.rackPlacements).toEqual(project.rackPlacements);
  expect(restored.physicalLinks).toEqual(project.physicalLinks);
  expect(restored.plans).toEqual(project.plans);
  expect(restored.icons).toEqual(project.icons);
  await page.getByRole("button", { name: "Fermer", exact: true }).click();

  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Exporter · Baies" })).toBeVisible();
  await expect(page.getByLabel("Baie à exporter")).toHaveValue(project.devices[0].id);
  await expect(page.getByRole("button", { name: "Capture SVG" })).toBeVisible();
  await page.getByLabel("Baie à exporter").selectOption("all");
  const rackPngPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Image PNG" }).click();
  expect((await rackPngPromise).suggestedFilename()).toContain("toutes-les-baies");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();

  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  await expect(page.getByLabel("Plan à exporter")).toHaveValue("plan-01");
  const planJsonPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Sauvegarder seulement/ }).click();
  const planJsonDownload = await planJsonPromise;
  const planJsonPath = await planJsonDownload.path();
  const planPackage = await fs.readFile(planJsonPath!, "utf8");
  const parsedPlanPackage = JSON.parse(planPackage);
  expect(parsedPlanPackage.module).toBe("plan");
  expect(parsedPlanPackage.data.plan.id).toBe("plan-01");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page
    .locator('.plan-workspace input[type="file"][accept=".json,application/json"]')
    .setInputFiles({ name: planJsonDownload.suggestedFilename(), mimeType: "application/json", buffer: Buffer.from(planPackage) });
  await expect(page.locator(".plan-picker summary")).toContainText("Salle A (importé 3)");
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  await page.getByLabel("Plan à exporter").selectOption("plan-02");
  await expect(page.locator('[data-export-id="plan:plan-02"]')).toBeVisible();
  const planPngPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Image PNG" }).click();
  expect((await planPngPromise).suggestedFilename()).toContain("Salle-B");
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
});

test("exports a floor plan with its imported PDF background", async ({ page }) => {
  const pdf = new jsPDF();
  pdf.text("Salle serveur", 30, 40);
  const project = blankProject("plan-pdf");
  project.plans.push({
    id: "pdf-plan",
    name: "Plan PDF",
    building: "Siège",
    width: 900,
    height: 600,
    pixelsPerMeter: 50,
    showDimensions: true,
    backgroundType: "pdf",
    backgroundDataUrl: `data:application/pdf;base64,${Buffer.from(pdf.output("arraybuffer")).toString("base64")}`,
    walls: [{ x1: 70, y1: 70, x2: 400, y2: 70, thicknessMeters: 0.12 }],
    placements: {},
  });
  await page.goto("/app/");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "plan-pdf.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(project)),
    });
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const download = page.waitForEvent("download", (item) => item.suggestedFilename().endsWith("Plan-PDF.png"));
  await page.getByRole("button", { name: "Image PNG" }).click();
  expect((await download).suggestedFilename()).toMatch(/Plan-PDF\.png$/);
});
