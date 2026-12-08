import { test, expect, type Page } from "@playwright/test";
import { blankProject, makeDevice } from "../../src/domain/model";

const projectFile = () => {
  const p = blankProject("toasts");
  const fw = makeDevice("firewall", "FW-01");
  p.devices.push(fw);
  p.view.positions[fw.id] = { x: 0, y: 0 };
  return { name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) };
};
const importProject = (page: Page) => page.locator("input[type=file]").setInputFiles(projectFile());
const toast = (page: Page) => page.locator(".toast");

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await page.goto("/app/");
  await page.clock.runFor(500);
});

test("an info toast closes by itself after about 5 s", async ({ page }) => {
  await importProject(page);
  await expect(toast(page)).toContainText("Projet importé dans une nouvelle copie.");
  await page.clock.runFor(4500);
  await expect(toast(page)).toBeVisible();
  await page.clock.runFor(700);
  await expect(toast(page)).toHaveCount(0);
});

test("an error toast stays about 8 s; the close button still works", async ({ page }) => {
  await page.locator("input[type=file]").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"version":999}') });
  await expect(toast(page)).toHaveClass(/error/);
  await page.clock.runFor(7500);
  await expect(toast(page)).toBeVisible();
  await page.clock.runFor(700);
  await expect(toast(page)).toHaveCount(0);

  await page.locator("input[type=file]").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from('{"version":999}') });
  await toast(page).getByRole("button", { name: "Fermer le message" }).click();
  await expect(toast(page)).toHaveCount(0);
});

test("hovering pauses the countdown, leaving resumes it", async ({ page }) => {
  await importProject(page);
  await page.clock.runFor(3000);
  await toast(page).hover();
  await page.clock.runFor(10000);
  await expect(toast(page)).toBeVisible();
  await page.mouse.move(700, 600);
  await page.clock.runFor(1500);
  await expect(toast(page)).toBeVisible();
  await page.clock.runFor(800);
  await expect(toast(page)).toHaveCount(0);
});

test("the same message again replaces the previous one and restarts its countdown", async ({ page }) => {
  await importProject(page);
  await page.clock.runFor(4000);
  await importProject(page);
  await expect(toast(page)).toHaveCount(1);
  await page.clock.runFor(4000);
  await expect(toast(page)).toBeVisible();
  await page.clock.runFor(1200);
  await expect(toast(page)).toHaveCount(0);
});
