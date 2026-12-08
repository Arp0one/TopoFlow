import { test, expect, type Page } from "@playwright/test";

/** Clicks the plan at a point given in plan pixels (the stage may be drawn smaller than the plan). */
const clickPlan = async (page: Page, x: number, y: number) => {
  const stage = page.locator(".plan-stage");
  const box = (await stage.boundingBox())!;
  const width = Number(await stage.evaluate((element) => (element as HTMLElement).style.width.replace("px", "")));
  const scale = box.width / width;
  await page.mouse.click(box.x + x * scale, box.y + y * scale);
};

test("wall outlets are put from the side panel against the nearest wall, numbered, set (sockets, UPS), kept and shown in presentation", async ({
  page,
}) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").first().setInputFiles("examples/demo-fr.json");
  await expect(page.locator(".toast")).toContainText("Projet importé");
  await page.getByRole("button", { name: "Plans", exact: true }).click();

  // The demo's first wall runs along y = 100: an outlet clicked just below it sticks to it.
  await page.getByRole("button", { name: "Poser une prise électrique" }).click();
  await clickPlan(page, 300, 135);
  const power = page.getByRole("button", { name: "Prise électrique P01" });
  await expect(power).toBeVisible();
  const settings = page.getByRole("region", { name: /^Réglages : Prise électrique P01/ });
  await expect(settings.getByLabel("Étiquette")).toHaveValue("P01");
  await settings.getByLabel("Nombre de prises").selectOption("2");
  await settings.getByLabel("Sur onduleur (alimentation secourue)").check();
  await expect(page.getByRole("button", { name: "Prise électrique ondulée P01 ×2" })).toBeVisible();
  await expect(page.locator(".plan-stage .plan-outlet.is-ups")).toHaveCount(1);

  // The next one follows; a network socket has its own numbering.
  await clickPlan(page, 500, 135);
  await expect(page.getByRole("button", { name: "Prise électrique P02" })).toBeVisible();
  await page.getByRole("button", { name: "Poser une prise réseau" }).click();
  await clickPlan(page, 700, 135);
  await expect(page.getByRole("button", { name: "Prise réseau R01" })).toBeVisible();
  await expect(page.locator(".plan-footer")).toContainText("3 prises");
  // The side panel lists them by kind, under the access points; its + is pressed while putting them.
  await expect(page.getByRole("button", { name: "Poser une prise réseau" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".plan-outlet-row")).toHaveText([/^P01 ×2/, /^P02/, /^R01/]);

  // Removed from its settings; the others are kept with the project.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Prise électrique P02" }).click();
  await page.getByRole("button", { name: "Supprimer la prise" }).click();
  await expect(page.locator(".plan-stage .plan-outlet")).toHaveCount(2);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  await expect(page.getByRole("button", { name: "Prise électrique ondulée P01 ×2" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Prise réseau R01" })).toBeVisible();
  // In presentation, the 3D plan shows them with their label.
  await page.getByRole("button", { name: "Mode présentation" }).click();
  await expect(page.locator(".plan3d-outlet")).toHaveCount(2);
  await expect(page.locator(".plan3d-outlet").first()).toContainText("P01 ×2");
  // Two fingers on a trackpad move the view, like a page, without zooming; a pinch (Ctrl + wheel) zooms.
  const anchor = page.locator(".plan3d-anchor");
  const floor = page.locator(".plan3d-floor");
  const scaleBefore = await floor.evaluate((element) => (element as HTMLElement).style.transform);
  await page.mouse.move(700, 450);
  await page.mouse.wheel(30, 20);
  await expect(anchor).toHaveAttribute("style", /translate\(-30px, -20px\)/);
  expect(await floor.evaluate((element) => (element as HTMLElement).style.transform)).toBe(scaleBefore);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -40);
  await page.keyboard.up("Control");
  await expect.poll(() => floor.evaluate((element) => (element as HTMLElement).style.transform)).not.toBe(scaleBefore);
  await expect(anchor).toHaveAttribute("style", /translate\(-30px, -20px\)/);
});
