import { test, expect } from "@playwright/test";
import { blankProject, makeDevice } from "../../src/domain/model";

function visualFixture() {
  const project = blankProject("capture-visuelle");
  const rack = makeDevice("rack", "Rack-01");
  rack.rackUnits = 12;
  const switchDevice = makeDevice("switch", "SW-01");
  const firewall = makeDevice("firewall", "FW-01");
  project.devices.push(rack, switchDevice, firewall);
  project.rackPlacements[switchDevice.id] = { rackId: rack.id, start: 1, height: 1 };
  project.view.positions = {
    [rack.id]: { x: 30, y: 30 },
    [switchDevice.id]: { x: 350, y: 30 },
    [firewall.id]: { x: 650, y: 30 },
  };
  project.connections.push({
    id: "edge-1",
    source: firewall.id,
    target: switchDevice.id,
    sourceSide: "right",
    targetSide: "left",
    type: "RJ45 cuivre",
    label: "LAN",
    color: "#1689ad",
    width: 2,
    dashed: false,
  });
  project.plans.push({
    id: "plan-1",
    name: "Salle technique",
    building: "Siège",
    width: 900,
    height: 600,
    pixelsPerMeter: 50,
    showDimensions: true,
    backgroundType: "none",
    walls: [
      { x1: 50, y1: 50, x2: 450, y2: 50, thicknessMeters: 0.12 },
      { x1: 450, y1: 50, x2: 450, y2: 350, thicknessMeters: 0.12 },
    ],
    placements: { [rack.id]: { x: 150, y: 170 } },
  });
  return project;
}

test("SVG, PDF and PNG stay exportable in the three workspaces and both themes", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("topoflow-theme", "light"));
  await page.goto("/app/");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "visuel.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(visualFixture())),
    });
  const fs = await import("node:fs/promises");
  const spaces = [
    { label: "Topologie", formats: ["Dessin SVG", "Document PDF", "Image PNG"] },
    { label: "Baies", formats: ["Capture SVG", "Document PDF", "Image PNG"] },
    { label: "Plans", formats: ["Capture SVG", "Document PDF", "Image PNG"] },
  ];
  for (const theme of ["light", "dark"] as const) {
    if (theme === "dark") {
      await page.getByRole("button", { name: "Passer en mode sombre" }).click();
    }
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const space of spaces) {
      await page.getByRole("button", { name: space.label, exact: true }).click();
      for (const format of space.formats) {
        await page.getByRole("button", { name: "Exporter", exact: true }).click();
        const extension = format.endsWith("SVG") ? ".svg" : format.endsWith("PDF") ? ".pdf" : ".png";
        const downloadEvent = page.waitForEvent("download", (item) => item.suggestedFilename().endsWith(extension));
        await page.getByRole("button", { name: format, exact: true }).click();
        const download = await downloadEvent;
        const target = testInfo.outputPath(`${theme}-${space.label}-${format.replaceAll(" ", "-")}${extension}`);
        await download.saveAs(target);
        const bytes = await fs.readFile(target);
        expect(bytes.length).toBeGreaterThan(100);
        if (extension === ".svg") expect(bytes.toString("utf8", 0, 4)).toBe("<svg");
        if (extension === ".pdf") expect(bytes.toString("utf8", 0, 4)).toBe("%PDF");
        if (format.endsWith("PNG")) expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
        if (extension === ".png") await expect(page.getByText("Préparation de l’export…")).toHaveCount(0);
        await page.getByRole("button", { name: "Fermer", exact: true }).click();
      }
    }
  }
});

test("the PDF of a very spread-out diagram stays light", async ({ page }, testInfo) => {
  // Devices far apart make a very large capture: the PDF must not grow with it (it reached 100 MB).
  const project = blankProject("schema-etale");
  const corners = [
    [0, 0],
    [24000, 0],
    [0, 16000],
    [24000, 16000],
  ];
  for (const [index, [x, y]] of corners.entries()) {
    const device = makeDevice("switch", `SW-0${index + 1}`);
    project.devices.push(device);
    project.view.positions[device.id] = { x, y };
  }
  await page.goto("/app/");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "etale.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(project)),
    });
  await expect(page.locator(".react-flow__node-device")).toHaveCount(4);
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Document PDF", exact: true }).click();
  const target = testInfo.outputPath("etale.pdf");
  await (await downloadEvent).saveAs(target);
  const fs = await import("node:fs/promises");
  const bytes = await fs.readFile(target);
  expect(bytes.toString("utf8", 0, 4)).toBe("%PDF");
  expect(bytes.length).toBeLessThan(3_000_000);
  testInfo.annotations.push({ type: "taille du PDF", description: `${(bytes.length / 1e6).toFixed(2)} Mo` });
});

// A real project: areas, camera views and modern CSS colours, which a former capture library refused.
test("the demo project plan exports to PNG without error", async ({ page }, testInfo) => {
  const path = await import("node:path");
  await page.goto("/app/");
  await page.locator('input[type="file"]').first().setInputFiles(path.resolve("examples/demo-en.json"));
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const download = page.waitForEvent("download", (item) => item.suggestedFilename().endsWith(".png"));
  await page.getByRole("button", { name: "Image PNG", exact: true }).click();
  const target = testInfo.outputPath("plan-demo.png");
  await (await download).saveAs(target);
  const fs = await import("node:fs/promises");
  expect((await fs.readFile(target)).length).toBeGreaterThan(50000);
});

test("the administration URL shows on the object and stays clickable in PDF and SVG exports", async ({ page }, testInfo) => {
  const fs = await import("node:fs/promises");
  const url = "https://192.168.1.1/admin";
  const project = blankProject("administration");
  const firewall = { ...makeDevice("firewall", "FW-01"), adminUrl: url };
  const unsafe = { ...makeDevice("switch", "SW-01"), adminUrl: "javascript:alert(1)" };
  project.devices.push(firewall, unsafe);
  project.view.positions = { [firewall.id]: { x: 60, y: 60 }, [unsafe.id]: { x: 400, y: 60 } };
  await page.goto("/app/");
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "administration.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(project)),
    });
  const badges = page.locator(".card-admin");
  await expect(badges).toHaveCount(1);
  await expect(badges).toHaveAttribute("href", url);
  await expect(badges).toHaveAttribute("rel", "noopener noreferrer");

  const exported = async (format: string, extension: string) => {
    await page.getByRole("button", { name: "Exporter", exact: true }).click();
    const download = page.waitForEvent("download", (item) => item.suggestedFilename().endsWith(extension));
    await page.getByRole("button", { name: format, exact: true }).click();
    const target = testInfo.outputPath(`administration${extension}`);
    await (await download).saveAs(target);
    await page.getByRole("button", { name: "Fermer", exact: true }).click();
    return (await fs.readFile(target)).toString("latin1");
  };
  const pdf = await exported("Document PDF", ".pdf");
  expect(pdf).toContain(`/URI (${url})`);
  const svg = await exported("Dessin SVG", ".svg");
  expect(svg).toContain(`<a href="${url}"`);
  expect(svg).not.toContain("javascript:");
});

test("the selection does not show in a diagram PNG, and stays selected afterwards", async ({ page }, testInfo) => {
  const fs = await import("node:fs/promises");
  await page.goto("/app/");
  await page.locator('input[type="file"]').first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  const exportPng = async (name: string) => {
    await page.getByRole("button", { name: "Exporter", exact: true }).click();
    const download = page.waitForEvent("download", (item) => item.suggestedFilename().endsWith(".png"));
    await page.getByRole("button", { name: "Image PNG", exact: true }).click();
    const target = testInfo.outputPath(name);
    await (await download).saveAs(target);
    await expect(page.getByText("Préparation de l’export…")).toHaveCount(0);
    // Not Escape: it would also clear the selection.
    await page.locator(".export-dialog").getByRole("button", { name: "Fermer" }).click();
    await expect(page.locator(".export-dialog")).toHaveCount(0);
    return fs.readFile(target);
  };
  const plain = await exportPng("plain.png");
  await page.locator(".react-flow__node").filter({ hasText: "Switch cœur" }).first().click();
  await expect(page.locator(".device-node.is-selected")).toHaveCount(1);
  const withSelection = await exportPng("selected.png");
  expect(withSelection.equals(plain)).toBe(true);
  await expect(page.locator(".device-node.is-selected")).toHaveCount(1);
});

test("a diagram PDF holds the view chosen, or both views on two pages, and the view shown comes back", async ({ page }, testInfo) => {
  const fs = await import("node:fs/promises");
  await page.goto("/app/");
  await page.locator('input[type="file"]').first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const views = page.getByRole("radiogroup", { name: "Vue à exporter" });
  // The view shown is chosen when the window opens.
  await expect(views.getByLabel("Logique")).toBeChecked();
  await views.getByText("Les deux").click();
  // Both views make a document of two pages: PNG and SVG stay on one view.
  await expect(page.getByRole("button", { name: "Image PNG", exact: true })).toBeDisabled();
  const download = page.waitForEvent("download", (item) => item.suggestedFilename().endsWith(".pdf"));
  await page.getByRole("button", { name: "Document PDF", exact: true }).click();
  const target = testInfo.outputPath("both.pdf");
  await (await download).saveAs(target);
  const pdf = (await fs.readFile(target)).toString("latin1");
  expect(pdf.match(/\/Type \/Page\b/g)?.length).toBe(2);
  await expect(page.getByText("Préparation de l’export…")).toHaveCount(0);
  // The physical view was put on screen for its capture; the logical one is back.
  await expect(page.locator(".toolbar").getByRole("button", { name: "Logique" })).toHaveAttribute("aria-pressed", "true");
});
