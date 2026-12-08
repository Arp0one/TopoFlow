import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { blankProject, makeDevice } from "../../src/domain/model";

test("rack PDF: A4 fitted on one page by default with a small-ports warning, or split over several pages", async ({ page }) => {
  const p = blankProject("pdf");
  const rack = makeDevice("rack", "Grande baie");
  rack.rackUnits = 52;
  p.devices.push(rack);
  p.view.positions[rack.id] = { x: 0, y: 0 };
  for (let i = 0; i < 4; i++) {
    const sw = makeDevice("switch", `SW-${i}`);
    p.devices.push(sw);
    p.view.positions[sw.id] = { x: 300 * (i + 1), y: 0 };
    p.rackPlacements[sw.id] = { rackId: rack.id, start: 1 + i * 12, height: 1 };
  }
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Baies", exact: true }).click();
  await expect(page.getByLabel("Capacité personnalisée en U")).toHaveAttribute("max", "52");
  await page.getByRole("button", { name: /^Exporter/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("radiogroup", { name: "Format" }).getByLabel("A4")).toBeChecked();
  await expect(dialog.getByRole("radiogroup", { name: "Orientation" }).getByLabel("Portrait")).toBeChecked();
  await expect(dialog.getByRole("radiogroup", { name: "Mise en page" }).getByLabel("Une page")).toBeChecked();
  await expect(dialog.getByRole("alert")).toContainText("Ports très petits sur une page");

  await dialog.getByText("Plusieurs pages", { exact: true }).click();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(dialog.locator(".rack-pdf-hint")).toContainText(/^\d+ pages, en-tête et numéros d’U répétés/);
  const pages = Number((await dialog.locator(".rack-pdf-hint").textContent())!.split(" ")[0]);
  expect(pages).toBeGreaterThan(1);
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: /PDF/ }).first().click();
  const pdf = await readFile((await (await download).path())!, "latin1");
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(pages);
  // A4 portrait, in points.
  expect(pdf).toMatch(/\/MediaBox \[0 0 595\.2\d* 841\.8\d*\]/);
});
