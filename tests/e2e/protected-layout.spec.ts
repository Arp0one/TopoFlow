import { test, expect, type Page } from "@playwright/test";
import { blankProject, makeDevice, type Project } from "../../src/domain/model";
const node = (page: Page, name: string) => page.locator(".react-flow__node-device").filter({ hasText: name });
function fixture() {
  const p = blankProject("Atelier · Routage protégé");
  for (const [id, x, y] of [
    ["SOURCE", 0, 0],
    ["DESTINATION", 0, 560],
    ["OBSTACLE", 0, 260],
  ] as const) {
    const d = makeDevice("server", id);
    d.id = id;
    p.devices.push(d);
    p.view.positions[id] = { x, y };
  }
  p.connections.push({
    id: "cable",
    source: "SOURCE",
    target: "DESTINATION",
    sourceSide: "bottom",
    targetSide: "top",
    type: "RJ45 cuivre",
    label: "Lien protégé",
    color: "#4b8293",
    width: 3,
    dashed: false,
  });
  return p;
}
async function load(page: Page, p: Project) {
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  await page.locator("input[type=file]").setInputFiles({
    name: "fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.getByLabel("Nom du projet")).toHaveValue(p.name);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
}
async function assertNoOverlap(page: Page) {
  const boxes = await page.locator(".react-flow__node-device").evaluateAll((nodes) =>
    nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    }),
  );
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i],
        b = boxes[j];
      expect(a.x < b.x + b.width - 0.5 && a.x + a.width > b.x + 0.5 && a.y < b.y + b.height - 0.5 && a.y + a.height > b.y + 0.5).toBe(false);
    }
}
async function drag(page: Page, name: string, dx: number, dy: number) {
  const box = await node(page, name).boundingBox();
  await page.mouse.move(box!.x + 60, box!.y + 30);
  await page.mouse.down();
  await page.mouse.move(box!.x + 60 + dx, box!.y + 30 + dy, { steps: 12 });
  await page.mouse.up();
}
async function assertPathsClear(page: Page) {
  const violations = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll(".react-flow__node-device")].map((n) => n.getBoundingClientRect());
    let hits = 0;
    for (const path of document.querySelectorAll<SVGPathElement>(".react-flow__edge-path")) {
      const matrix = path.getScreenCTM()!;
      const n = Math.ceil(path.getTotalLength());
      for (let i = 2; i < n - 2; i++) {
        const p = path.getPointAtLength(i).matrixTransform(matrix);
        if (nodes.some((r) => p.x > r.left + 0.5 && p.x < r.right - 0.5 && p.y > r.top + 0.5 && p.y < r.bottom - 0.5)) hits++;
      }
    }
    return hits;
  });
  expect(violations).toBe(0);
}
test("moving into equipment is blocked live and after release; adding and duplicating find free slots", async ({ page }) => {
  await load(page, fixture());
  const obstacle = await node(page, "OBSTACLE").boundingBox(),
    source = await node(page, "SOURCE").boundingBox();
  await page.mouse.move(obstacle!.x + 60, obstacle!.y + 30);
  await page.mouse.down();
  await page.mouse.move(source!.x + 60, source!.y + 35, { steps: 15 });
  await assertNoOverlap(page);
  await page.mouse.up();
  await assertNoOverlap(page);
  await expect(page.locator(".canvas-feedback")).toContainText("bloqué");
  await page.getByRole("button", { name: "Ajouter : Serveur", exact: true }).click();
  await page.getByRole("button", { name: "Ajouter : Serveur", exact: true }).click();
  await assertNoOverlap(page);
  await page.getByRole("button", { name: "Dupliquer", exact: true }).first().click();
  await assertNoOverlap(page);
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await assertNoOverlap(page);
});
test("cables avoid obstacles during drag, after rerouting, and in exported SVG", async ({ page }) => {
  await load(page, fixture());
  const path = page.locator(".react-flow__edge-path");
  const before = await path.getAttribute("d");
  await assertPathsClear(page);
  await drag(page, "OBSTACLE", 260, 0);
  await assertPathsClear(page);
  expect(await path.getAttribute("d")).not.toBe(before);
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await assertPathsClear(page);
  expect(await path.getAttribute("d")).toBe(before);
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const promise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Dessin SVG" }).click();
  const download = await promise;
  const fs = await import("node:fs/promises");
  const svg = await fs.readFile((await download.path())!, "utf8");
  expect(svg).toContain(`d="${before}"`);
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.screenshot({
    path: "test-results/routage-protege.png",
    fullPage: true,
  });
});
test("lock survives save/import and blocks pointer, keyboard, group movement and alignment", async ({ page }) => {
  const p = fixture();
  p.containers = [
    {
      id: "zone",
      name: "PRODUCTION",
      width: 600,
      height: 750,
      color: "#5b879a",
    },
  ];
  p.view.positions.zone = { x: -60, y: -60 };
  await load(page, p);
  await node(page, "SOURCE").click();
  await page.getByRole("switch", { name: "Verrouiller la position" }).click();
  await expect(page.getByRole("switch", { name: "Verrouiller la position" })).toHaveAttribute("aria-checked", "true");
  const before = await node(page, "SOURCE").evaluate((el) => (el as HTMLElement).style.transform);
  await drag(page, "SOURCE", 60, 20);
  expect(await node(page, "SOURCE").evaluate((el) => (el as HTMLElement).style.transform)).toBe(before);
  await node(page, "SOURCE").focus();
  await page.keyboard.press("ArrowRight");
  expect(await node(page, "SOURCE").evaluate((el) => (el as HTMLElement).style.transform)).toBe(before);
  const z = await page.locator(".container-node").boundingBox();
  await page.mouse.move(z!.x + 25, z!.y + 20);
  await page.mouse.down();
  await page.mouse.move(z!.x + 85, z!.y + 20, { steps: 10 });
  await page.mouse.up();
  expect(await node(page, "SOURCE").evaluate((el) => (el as HTMLElement).style.transform)).toBe(before);
  await assertNoOverlap(page);
  await node(page, "SOURCE").click();
  await node(page, "DESTINATION").click({ modifiers: ["Shift"] });
  await page.getByRole("button", { name: "Aligner à gauche", exact: true }).click();
  expect(await node(page, "SOURCE").evaluate((el) => (el as HTMLElement).style.transform)).toBe(before);
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.reload();
  await expect(node(page, "SOURCE").locator(".node-lock")).toBeVisible();
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const promise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger le projet" }).click();
  const download = await promise;
  await page.getByRole("button", { name: "Fermer", exact: true }).click();
  await page.locator("input[type=file]").setInputFiles((await download.path())!);
  await expect(node(page, "SOURCE").locator(".node-lock")).toBeVisible();
  await node(page, "SOURCE").click();
  await page.getByRole("switch", { name: "Verrouiller la position" }).click();
  await expect(node(page, "SOURCE").locator(".node-lock")).toHaveCount(0);
  const unlockedBefore = await node(page, "SOURCE").evaluate((el) => (el as HTMLElement).style.transform);
  await drag(page, "SOURCE", 80, 0);
  expect(await node(page, "SOURCE").evaluate((el) => (el as HTMLElement).style.transform)).not.toBe(unlockedBefore);
  await assertNoOverlap(page);
});
test("legacy overlapping projects are repaired and dark mode retains readable lock controls", async ({ page }) => {
  const p = fixture();
  p.view.positions.OBSTACLE = { ...p.view.positions.SOURCE };
  await load(page, p);
  await assertNoOverlap(page);
  await assertPathsClear(page);
  await node(page, "SOURCE").click();
  await page.getByRole("switch", { name: "Verrouiller la position" }).click();
  await page.getByRole("button", { name: "Passer en mode sombre" }).click();
  await page.screenshot({
    path: "test-results/topoflow-pro-dark.png",
    fullPage: true,
  });
});
