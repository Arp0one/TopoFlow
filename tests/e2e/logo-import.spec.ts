import { test, expect, type Page } from "@playwright/test";
import { blankProject, makeDevice } from "../../src/domain/model";

const svg = (color: string) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="${color}"/></svg>`);

async function load(page: Page) {
  const p = blankProject("logos");
  const fw = makeDevice("firewall", "FW-01");
  const sw = makeDevice("switch", "SW-01");
  p.devices.push(fw, sw);
  p.view.positions[fw.id] = { x: 0, y: 0 };
  p.view.positions[sw.id] = { x: 360, y: 0 };
  await page.goto("/app/");
  await page.locator("input[type=file]").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(p)) });
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
}
/** Opens the logo choice from the device's logo field, where it is closed. */
async function openLogos(page: Page) {
  if (await page.locator(".logo-choice").isVisible()) return;
  await page
    .locator(".logo-field")
    .getByRole("button", { name: /Choisir un logo|Changer le logo/ })
    .click();
}
async function importLogo(page: Page, file: { name: string; mimeType: string; buffer: Buffer }) {
  await openLogos(page);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Importer un logo" }).click();
  await (await chooser).setFiles(file);
}

const selectFirewall = (page: Page) => page.locator(".react-flow__node").filter({ hasText: "FW-01" }).click();

test("logo field: one import button with formats in its tooltip; WebP and heavy files refused", async ({ page }) => {
  await load(page);
  await selectFirewall(page);
  await openLogos(page);
  const button = page.getByRole("button", { name: "Importer un logo" });
  await expect(button).toHaveAttribute("title", /PNG, SVG ou JPG · 2 Mo maximum/);
  // The project import input stays the only permanent file input.
  await expect(page.locator("input[type=file]")).toHaveCount(1);
  const chooser = page.waitForEvent("filechooser");
  await button.click();
  const picker = await chooser;
  expect(await picker.element().getAttribute("accept")).not.toContain("webp");
  await picker.setFiles({ name: "logo.webp", mimeType: "image/webp", buffer: Buffer.from("RIFF0000WEBPVP8 ") });
  await expect(page.getByRole("alert")).toContainText("Format non accepté : choisissez une image PNG, SVG ou JPG.");
  await importLogo(page, { name: "lourd.png", mimeType: "image/png", buffer: Buffer.alloc(2 * 1024 * 1024 + 10) });
  await expect(page.getByRole("alert")).toContainText("Logo trop lourd : 2 Mo maximum.");
});

test("drop an image on the import button: the zone lights up, then the logo is imported and chosen", async ({ page }) => {
  await load(page);
  await selectFirewall(page);
  await openLogos(page);
  const zone = page.locator(".logo-import-zone");
  const transfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(
      new File([`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><circle cx="20" cy="20" r="18" fill="teal"/></svg>`], "goutte.svg", {
        type: "image/svg+xml",
      }),
    );
    return data;
  });
  await zone.dispatchEvent("dragenter", { dataTransfer: transfer });
  await zone.dispatchEvent("dragover", { dataTransfer: transfer });
  await expect(zone).toHaveClass(/is-over/);
  await expect(zone).toContainText("Déposez les images ici");
  await zone.dispatchEvent("drop", { dataTransfer: transfer });
  await expect(zone).not.toHaveClass(/is-over/);
  // Chosen at once: the choice closes, the device's logo field names it.
  await expect(page.locator(".logo-field-name")).toHaveText("goutte");
  await expect(page.locator(".diagram-equipment.has-brand-logo")).toHaveCount(1);
});

test("My logos: pick, name on hover, delete always confirmed", async ({ page }) => {
  await load(page);
  await selectFirewall(page);
  // Each logo imported alone is chosen at once, and the choice closes.
  await importLogo(page, { name: "rouge.svg", mimeType: "image/svg+xml", buffer: svg("red") });
  await expect(page.locator(".logo-choice")).toHaveCount(0);
  await importLogo(page, { name: "bleu.svg", mimeType: "image/svg+xml", buffer: svg("blue") });
  await expect(page.locator(".logo-choice")).toHaveCount(0);
  await openLogos(page);
  const picker = page.locator(".logo-picker");
  await expect(picker.locator(".logo-picker-group")).toHaveText(["Mes logos", "Logos par défaut"]);
  const red = picker.getByRole("radio", { name: "rouge", exact: true });
  await expect(red).toHaveAttribute("title", "rouge");
  await red.click();
  await expect(page.locator(".diagram-equipment.has-brand-logo")).toHaveCount(1);
  await openLogos(page);

  // Unused: still confirmed, so a slip of the mouse deletes nothing.
  const confirm = page.getByRole("alertdialog", { name: "Supprimer le logo" });
  await picker.getByRole("button", { name: "Supprimer le logo bleu" }).click();
  await expect(confirm).toContainText("Supprimer le logo « bleu » ?");
  await confirm.getByRole("button", { name: "Supprimer" }).click();
  await expect(picker.getByRole("radio", { name: "bleu", exact: true })).toHaveCount(0);

  // Used by FW-01: says so; cancelling keeps it.
  await picker.getByRole("button", { name: "Supprimer le logo rouge" }).click();
  await expect(confirm).toContainText("Ce logo est utilisé par 1 équipement");
  await confirm.getByRole("button", { name: "Annuler" }).click();
  await expect(red).toBeVisible();
  await picker.getByRole("button", { name: "Supprimer le logo rouge" }).click();
  await confirm.getByRole("button", { name: "Supprimer" }).click();
  await expect(red).toHaveCount(0);
  await expect(page.locator(".diagram-equipment.has-brand-logo")).toHaveCount(0);
});
