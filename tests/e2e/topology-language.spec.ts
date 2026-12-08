import { expect, test } from "@playwright/test";

test("localizes topology device types and generated names in French and English", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("topoflow-language", "fr"));
  await page.goto("/app/");

  await expect(page.getByRole("button", { name: "Ajouter : Pare-feu", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter : Commutateur", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter : Borne Wi-Fi", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter : Point d’accès Wi-Fi", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Ajouter : Pare-feu", exact: true }).click();
  await expect(page.locator(".diagram-name").first()).toHaveText("Pare-feu");
  await expect(page.getByLabel("Nom de l’équipement", { exact: true })).toHaveValue("Pare-feu");

  await page.getByRole("button", { name: /^Langue/ }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(page.locator(".diagram-name").first()).toHaveText("Firewall");
  await expect(page.getByLabel("Device name", { exact: true })).toHaveValue("Firewall");
  await expect(page.getByRole("button", { name: "Add : Switch", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add : Wi-Fi access point", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add : Server", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add : Virtual machine", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add : Firewall", exact: true }).click();
  await expect(page.locator(".diagram-name").allTextContents()).resolves.toContain("Firewall 2");

  await page.getByRole("button", { name: /^Language/ }).click();
  await page.getByRole("menuitemradio", { name: "Français" }).click();
  await expect(page.locator(".diagram-name").first()).toHaveText("Pare-feu");
});

test("generated cable labels follow the interface language", async ({ page }) => {
  const fs = await import("node:fs/promises");
  const demo = JSON.parse(await fs.readFile("examples/demo-fr.json", "utf8"));
  const box = demo.devices.find((device: { name: string }) => device.name === "Box Free Pro").id;
  const access = demo.connections.find((c: { target: string; source: string }) => c.target === box || c.source === box);
  Object.assign(access, { access: "cable", label: "", provider: "", bandwidth: "" });
  await page.addInitScript(() => localStorage.setItem("topoflow-language", "fr"));
  await page.goto("/app/");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name: "demo.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(demo)) });
  const label = page.locator(`[data-id="${access.id}"] .react-flow__edge-text`);
  await expect(label).toHaveText("Câble");
  await page.getByRole("button", { name: /^Langue/ }).click();
  await page.getByRole("menuitemradio", { name: "English" }).click();
  await expect(label).toHaveText("Cable");
});
