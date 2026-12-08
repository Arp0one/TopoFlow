import { test, expect } from "@playwright/test";
import { blankProject, makeDevice } from "../../src/domain/model";

test("racks on a floor plan: footprint to scale, name below, front view on hover", async ({ page }) => {
  const p = blankProject("plan-baies");
  const rack = makeDevice("rack", "Baie-A");
  rack.rackUnits = 24;
  const sw = makeDevice("switch", "SW-CORE");
  p.devices.push(rack, sw);
  p.view.positions[rack.id] = { x: 0, y: 0 };
  p.view.positions[sw.id] = { x: 300, y: 0 };
  p.rackPlacements[sw.id] = { rackId: rack.id, start: 20, height: 1 };
  p.plans.push({
    id: "pl",
    name: "Salle",
    building: "",
    width: 900,
    height: 600,
    pixelsPerMeter: 60,
    showDimensions: false,
    backgroundType: "none",
    walls: [],
    placements: { [rack.id]: { x: 200, y: 150 } },
  } as never);
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  const placed = page.locator(".plan-rack");
  // 600 × 1000 mm at 60 px/m.
  await expect(placed).toHaveCSS("width", "36px");
  await expect(placed).toHaveCSS("height", "60px");
  await expect(placed.locator(".plan-rack-label")).toContainText("Baie-A");
  await expect(placed.locator(".plan-rack-label")).toContainText("1/24U");
  await expect(placed.locator(".plan-rack-facade")).toBeHidden();
  await placed.hover();
  await expect(placed.locator(".plan-rack-facade")).toBeVisible();
  await expect(placed.locator(".plan-rack-facade")).toContainText("U20 · SW-CORE");
});

test("racks move freely on a floor plan: the grabbed point follows the pointer, no snapping", async ({ page }) => {
  const p = blankProject("plan-libre");
  const rack = makeDevice("rack", "Baie-A");
  p.devices.push(rack);
  p.view.positions[rack.id] = { x: 0, y: 0 };
  p.plans.push({
    id: "pl",
    name: "Salle",
    building: "",
    width: 900,
    height: 600,
    pixelsPerMeter: 60,
    showDimensions: false,
    backgroundType: "none",
    walls: [],
    placements: { [rack.id]: { x: 200, y: 150 } },
  } as never);
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  const placed = page.locator(".plan-rack");
  const before = (await placed.boundingBox())!;
  const scale = await page.locator(".plan-stage").evaluate((stage) => 900 / stage.getBoundingClientRect().width);
  const stage = page.locator(".plan-stage");
  // Drop it 7 px right and 13 px down of where it was grabbed.
  await placed.dragTo(stage, {
    sourcePosition: { x: 10, y: 20 },
    targetPosition: { x: before.x - (await stage.boundingBox())!.x + 10 + 7, y: before.y - (await stage.boundingBox())!.y + 20 + 13 },
  });
  const after = (await placed.boundingBox())!;
  expect(Math.abs((after.x - before.x) * scale - 7 * scale)).toBeLessThan(1.5);
  expect(Math.abs((after.y - before.y) * scale - 13 * scale)).toBeLessThan(1.5);
  // The old 180 × 92 card size no longer keeps racks away from the right and bottom edges.
  const box = (await stage.boundingBox())!;
  await placed.dragTo(stage, { sourcePosition: { x: 5, y: 5 }, targetPosition: { x: box.width - 40 / scale, y: box.height - 62 / scale } });
  const corner = (await placed.boundingBox())!;
  expect(box.x + box.width - (corner.x + corner.width)).toBeLessThan(40 / scale);
});

test("right-click puts the wall pencil down and keeps the walls already drawn", async ({ page }) => {
  const p = blankProject("plan-murs");
  p.plans.push({
    id: "pl",
    name: "Salle",
    building: "",
    width: 900,
    height: 600,
    pixelsPerMeter: 60,
    showDimensions: false,
    backgroundType: "none",
    walls: [],
    placements: {},
  } as never);
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await page.getByRole("button", { name: "Plans", exact: true }).click();
  const pencil = page.getByRole("button", { name: "Tracer un mur" });
  const stage = page.locator(".plan-stage");
  await pencil.click();
  await expect(pencil).toHaveAttribute("aria-pressed", "true");
  await stage.click({ position: { x: 100, y: 100 } });
  await stage.click({ position: { x: 300, y: 100 } });
  await stage.click({ position: { x: 300, y: 250 }, button: "right" });
  await expect(pencil).toHaveAttribute("aria-pressed", "false");
  await expect(stage).not.toHaveClass(/drawing-wall/);
  await expect(page.locator(".plan-wall-hit-area")).toHaveCount(1);
});
