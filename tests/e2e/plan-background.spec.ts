import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { jsPDF } from "jspdf";

test("uses natural level names and keeps image/PDF backgrounds per level across reload and JSON", async ({ page }) => {
  const openPlanPicker = async () => {
    const picker = page.locator(".plan-picker");
    if (!(await picker.evaluate((element) => (element as HTMLDetailsElement).open))) await picker.locator("summary").click();
  };
  await page.goto("/app/");
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: "Créer le premier plan" }).click();
  const levelName = page.getByLabel("Niveau", { exact: true });
  await expect(levelName).toHaveValue("Rez-de-chaussée");

  await page.getByRole("button", { name: "Tracer un mur" }).click();
  const stage = page.locator(".plan-stage");
  await stage.click({ position: { x: 100, y: 100 } });
  await stage.click({ position: { x: 350, y: 100 } });
  await expect(page.locator(".plan-wall")).toHaveCount(1);
  await page.getByRole("button", { name: "Sélectionner" }).click();
  await openPlanPicker();
  await levelName.fill("Sous-sol");
  await levelName.press("Enter");
  await expect(page.locator(".plan-picker > summary")).toContainText("Sous-sol");
  await expect(page.locator(".plan-wall")).toHaveCount(1);

  const pngData = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 600;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#e8f0d8";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#46704b";
    context.fillRect(80, 70, 400, 260);
    return canvas.toDataURL("image/png");
  });
  const pngBuffer = Buffer.from(pngData.split(",")[1], "base64");
  const backgroundInput = page.locator('input[type="file"][accept*=".png"]');
  await backgroundInput.setInputFiles({ name: "sous-sol.png", mimeType: "image/png", buffer: pngBuffer });
  await expect(page.locator(".plan-image-background")).toBeVisible();
  await expect(page.locator(".plan-image-background")).toHaveAttribute("src", /^blob:/);
  expect(await page.locator(".plan-stage").evaluate((element) => [element.clientWidth, element.clientHeight])).toEqual([1200, 600]);

  await openPlanPicker();
  await page.getByRole("button", { name: "Nouveau plan" }).click();
  await expect(levelName).toHaveValue("1er étage");
  await expect(page.locator(".plan-image-background")).toHaveCount(0);
  const jpgData = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 400;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#dbe8f6";
    context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.9);
  });
  await backgroundInput.setInputFiles({
    name: "premier-etage.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(jpgData.split(",")[1], "base64"),
  });
  await expect(page.locator(".plan-image-background")).toHaveAttribute("src", /^blob:/);
  expect(await page.locator(".plan-stage").evaluate((element) => [element.clientWidth, element.clientHeight])).toEqual([800, 400]);

  await openPlanPicker();
  await page.getByRole("button", { name: "Nouveau plan" }).click();
  await expect(levelName).toHaveValue("2e étage");
  await openPlanPicker();
  await page.locator(".plan-list-item").filter({ hasText: "Sous-sol" }).click();
  await expect(page.locator(".plan-image-background")).toHaveAttribute("src", /^blob:/);

  const pdf = new jsPDF();
  pdf.text("Plan du sous-sol", 30, 40);
  await backgroundInput.setInputFiles({
    name: "sous-sol.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(pdf.output("arraybuffer")),
  });
  await expect(page.locator(".plan-image-background")).toHaveAttribute("src", /^blob:/);
  await expect.poll(() => page.locator(".plan-image-background").evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const aspect = await page.locator(".plan-image-background").evaluate((image) => {
    const element = image as HTMLImageElement;
    const stageRect = element.parentElement!.getBoundingClientRect();
    return { image: element.naturalWidth / element.naturalHeight, stage: stageRect.width / stageRect.height };
  });
  expect(aspect.image).toBeCloseTo(aspect.stage, 2);

  await page.waitForTimeout(500);
  const exportMenu = page.getByRole("button", { name: "Exporter", exact: true });
  await exportMenu.click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger le projet" }).click();
  const download = await downloadPromise;
  const exported = await readFile((await download.path())!);
  const payload = JSON.parse(exported.toString("utf8"));
  const savedPlan = payload.plans.find((plan: { name: string }) => plan.name === "Sous-sol");
  expect(savedPlan.backgroundType).toBe("pdf");
  expect(savedPlan.backgroundPreviewDataUrl).toMatch(/^data:image\/png;base64,/);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Mes projets" }).click();
  await page.getByRole("button", { name: "Importer JSON" }).click();
  await page.locator('input[type="file"][accept=".json,application/json"]').last().setInputFiles({
    name: "restored-project.json",
    mimeType: "application/json",
    buffer: exported,
  });
  await expect(page.getByText("Projet importé dans une nouvelle copie.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await expect(page.getByLabel("Niveau", { exact: true })).toHaveValue("Sous-sol");
  await expect(page.locator(".plan-image-background")).toHaveAttribute("src", /^blob:/);
});
