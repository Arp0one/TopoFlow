import { test, expect, type Locator, type Page } from "@playwright/test";
import { blankProject, makeDevice } from "../../src/domain/model";

const project = () => {
  const p = blankProject("panneau-cable");
  const internet = makeDevice("cloud", "Internet");
  const fw = makeDevice("firewall", "FW-01");
  const sw = makeDevice("switch", "SW-01");
  const sw2 = makeDevice("switch", "SW-02");
  p.devices.push(internet, fw, sw, sw2);
  p.view.positions[internet.id] = { x: 0, y: 0 };
  p.view.positions[fw.id] = { x: 0, y: 300 };
  p.view.positions[sw.id] = { x: 0, y: 620 };
  p.view.positions[sw2.id] = { x: 352, y: 620 };
  const link = (id: string, source: string, target: string) =>
    ({
      id,
      source,
      target,
      sourceSide: "bottom",
      targetSide: "top",
      type: "RJ45 cuivre",
      label: id,
      color: "#0ea5e9",
      width: 3,
      dashed: false,
    }) as never;
  p.connections.push(link("WAN", internet.id, fw.id), link("LAN", fw.id, sw.id));
  return { p, sw2 };
};
const load = async (page: Page, p: unknown) => {
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  // Let the initial framing animation settle before measuring positions.
  await page.waitForTimeout(400);
};
const selectCable = (page: Page, label: string) => page.getByLabel(new RegExp(`^Connexion .* : ${label}$`)).click({ force: true });
const edgePath = (page: Page, label: string) =>
  page
    .locator(".react-flow__edge")
    .filter({ has: page.locator(".react-flow__edge-text", { hasText: label }) })
    .locator(".react-flow__edge-path")
    .first();

test("cable panel: short fields, carrier only towards Internet, appearance row and line styles", async ({ page }) => {
  await load(page, project().p);
  await selectCable(page, "LAN");
  const panel = page.locator(".inspector");
  for (const gone of ["Source", "Destination", "Côté de connexion", "Trait discontinu"])
    await expect(panel.getByText(gone, { exact: true })).toHaveCount(0);
  await expect(panel.getByLabel("Opérateur / fournisseur")).toHaveCount(0);
  await expect(panel.getByLabel("Libellé", { exact: true })).toBeVisible();
  await expect(panel.getByLabel("Débit", { exact: true })).toBeVisible();
  const style = panel.getByRole("group", { name: "Style de trait" });
  await expect(style.getByRole("button", { name: "Continu" })).toHaveAttribute("aria-pressed", "true");
  await style.getByRole("button", { name: "Pointillés" }).click();
  await expect(edgePath(page, "LAN")).toHaveCSS("stroke-linecap", "round");
  await style.getByRole("button", { name: "Tirets" }).click();
  await expect(edgePath(page, "LAN")).toHaveCSS("stroke-dasharray", "9px, 5px");
  await panel.getByLabel("Épaisseur").selectOption("5");
  // The cable is still selected, so it is drawn 1.5 px thicker than its 5 px.
  await expect(edgePath(page, "LAN")).toHaveCSS("stroke-width", "6.5px");

  // Wi-Fi is not offered: a wireless device is not linked on the diagram.
  await expect(panel.getByLabel("Type de liaison").locator("option")).toHaveText([
    "Liaison",
    "VPN site-à-site",
    "Liaison radio",
    "Autre (type libre)",
  ]);

  await selectCable(page, "WAN");
  await panel.getByLabel("Opérateur / fournisseur").fill("Orange");
  await panel.getByLabel("Opérateur / fournisseur").press("Enter");
  await expect(panel.getByLabel("Opérateur / fournisseur")).toHaveValue("Orange");
  // The access technology is physical: chosen in the physical view only.
  await expect(panel.getByLabel("Type d’accès")).toHaveCount(0);
  await page.locator(".toolbar").getByRole("button", { name: "Physique" }).click();
  // Let the new view be framed before clicking its cable.
  await page.waitForTimeout(600);
  await page.locator(".react-flow__edge-text", { hasText: "WAN" }).click({ force: true });
  // An older copper link to Internet reads as a dedicated line.
  await expect(panel.getByLabel("Type d’accès")).toHaveValue("dedicated");
});

test("a cable end can be dragged onto another device", async ({ page }) => {
  const { p, sw2 } = project();
  await load(page, p);
  await selectCable(page, "LAN");
  const end = page.locator(".react-flow__edge.selected .react-flow__edgeupdater-target");
  await expect(end).toBeVisible();
  // The diagram may still be laying itself out after the import: wait for stable positions.
  const settledBox = async (locator: Locator) => {
    let box: Awaited<ReturnType<Locator["boundingBox"]>> = null;
    await expect.poll(async () => (box = await locator.boundingBox()) !== null).toBe(true);
    return box!;
  };
  const from = await settledBox(end);
  // Aim at the middle of SW-02's top edge (its connection point there), measured on the card.
  const card = await settledBox(page.locator(`.react-flow__node[data-id="${sw2.id}"]`));
  const to = { x: card.x + card.width / 2 - 1, y: card.y - 1, width: 2, height: 2 };
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 10, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  // The same cable (label kept) now ends on SW-02: its path reaches the SW-02 card.
  const target = (await page.locator(`.react-flow__node[data-id="${sw2.id}"]`).boundingBox())!;
  await expect
    .poll(async () => {
      const box = (await edgePath(page, "LAN").boundingBox())!;
      return box.x + box.width > target.x;
    })
    .toBe(true);
  await expect(page.locator(".react-flow__edge")).toHaveCount(2);
});

test("device notes: 300 characters, counter while editing, longer paste cut", async ({ page }) => {
  await load(page, project().p);
  await page.locator(".react-flow__node").filter({ hasText: "SW-01" }).click();
  const notes = page.locator(".inspector").getByLabel("Notes");
  // No note yet: the field is folded into one line.
  await expect(notes).toHaveCount(0);
  await page.locator(".inspector").getByRole("button", { name: "Ajouter une note" }).click();
  await expect(notes).toBeFocused();
  await expect(page.locator(".notes-counter")).toHaveText("0/300 caractères");
  await notes.fill("x".repeat(42));
  await expect(page.locator(".notes-counter")).toHaveText("42/300 caractères");
  await notes.fill("x".repeat(275));
  await expect(page.locator(".notes-counter")).toHaveClass(/is-near/);
  await notes.evaluate((area) => {
    // A paste longer than the limit is cut by the field.
    (area as HTMLTextAreaElement).focus();
  });
  await notes.fill("");
  await page.keyboard.insertText("y".repeat(450));
  await expect(notes).toHaveValue("y".repeat(300));
  await expect(page.locator(".notes-counter")).toHaveClass(/is-full/);
  await notes.blur();
  await expect(page.locator(".notes-counter")).toHaveCount(0);
  // A device with a note shows it; emptied, the field folds again.
  await expect(notes).toHaveValue("y".repeat(300));
  await notes.fill("");
  await notes.blur();
  await expect(page.locator(".inspector").getByRole("button", { name: "Ajouter une note" })).toBeVisible();
});

test("a cable end dropped on another point of the same device stays there, until the automatic route comes back", async ({ page }) => {
  const { p } = project();
  const sw = p.devices.find((device) => device.name === "SW-01")!;
  await load(page, p);
  await selectCable(page, "LAN");
  const end = page.locator(".react-flow__edge.selected .react-flow__edgeupdater-target");
  await expect(end).toBeVisible();
  // The diagram may still be laying itself out after the import: wait for a measure.
  const settled = async (locator: Locator) => {
    let box: Awaited<ReturnType<Locator["boundingBox"]>> = null;
    await expect.poll(async () => (box = await locator.boundingBox()) !== null).toBe(true);
    return box!;
  };
  const from = await settled(end);
  const card = await settled(page.locator(`.react-flow__node[data-id="${sw.id}"]`));
  // From the top of SW-01 to its right side.
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 10, { steps: 5 });
  // On the point itself: it sits on the grid line nearest the side's middle.
  const point = await settled(page.locator(`.react-flow__node[data-id="${sw.id}"] [data-handleid="right"]`));
  await page.mouse.move(point.x + point.width / 2, point.y + point.height / 2, { steps: 12 });
  await page.mouse.up();
  const rightEdge = async () => {
    const box = (await edgePath(page, "LAN").boundingBox())!;
    return box.x + box.width;
  };
  await expect.poll(rightEdge).toBeGreaterThan(card.x + card.width);
  await page.getByRole("button", { name: "Revenir au tracé automatique" }).click();
  await expect.poll(rightEdge).toBeLessThan(card.x + card.width);
});

test("a cable drawn between two connection points keeps them, until the automatic route comes back", async ({ page }) => {
  const { p, sw2 } = project();
  const sw = p.devices.find((device) => device.name === "SW-01")!;
  await load(page, p);
  // SW-01 and SW-02 stand side by side: left to right would face, bottom to bottom is chosen here.
  const from = (await page.locator(`.react-flow__node[data-id="${sw.id}"] [data-handleid="bottom"]`).boundingBox())!;
  const to = (await page.locator(`.react-flow__node[data-id="${sw2.id}"] [data-handleid="bottom"]`).boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 15 });
  await page.mouse.up();
  await expect(page.locator(".react-flow__edge")).toHaveCount(3);
  const card = (await page.locator(`.react-flow__node[data-id="${sw.id}"]`).boundingBox())!;
  const lowest = async () => {
    const box = (await page.locator(".react-flow__edge.selected .react-flow__edge-path").boundingBox())!;
    return box.y + box.height;
  };
  // The cable leaves and enters by the bottom: it runs under the cards.
  await expect.poll(lowest).toBeGreaterThan(card.y + card.height + 4);
  await page.getByRole("button", { name: "Revenir au tracé automatique" }).click();
  await expect.poll(lowest).toBeLessThan(card.y + card.height);
});

test("a link can take a type of one's own, written on the cable until it has a label", async ({ page }) => {
  const { p } = project();
  await load(page, p);
  await selectCable(page, "LAN");
  const panel = page.locator(".inspector");
  await panel.getByLabel("Libellé", { exact: true }).fill("");
  await panel.getByLabel("Libellé", { exact: true }).press("Enter");
  await panel.getByLabel("Type de liaison").selectOption({ label: "Autre (type libre)" });
  await panel.getByLabel("Nom du type").fill("MPLS");
  await panel.getByLabel("Nom du type").press("Enter");
  await expect(panel.locator(".inspector-heading, h2, strong").filter({ hasText: "MPLS" }).first()).toBeVisible();
  await expect(page.locator(".react-flow__edge-text").filter({ hasText: /^MPLS$/ })).toHaveCount(1);
  await panel.getByLabel("Type de liaison").selectOption({ label: "Liaison" });
  await expect(panel.getByLabel("Nom du type")).toHaveCount(0);
  await expect(page.locator(".react-flow__edge-text").filter({ hasText: /^MPLS$/ })).toHaveCount(0);
});
