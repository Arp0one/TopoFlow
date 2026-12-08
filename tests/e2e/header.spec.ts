import { test, expect } from "@playwright/test";

test("search button opens the quick search, save status follows edits", async ({ page }) => {
  await page.goto("/app/");
  const search = page.getByRole("button", { name: "Recherche rapide" });
  await expect(search).toContainText("Ctrl K");
  await expect(search).toHaveAttribute("title", "Recherche rapide (Ctrl K)");
  await search.click();
  await expect(page.getByRole("dialog", { name: "Recherche rapide" })).toBeVisible();
  await page.keyboard.press("Escape");

  const status = page.locator(".save-status");
  await expect(status).toHaveClass(/is-saved/);
  await expect(status).toHaveAttribute(
    "title",
    "Le projet est seulement dans ce navigateur. Cliquez pour choisir où l’enregistrer sur votre ordinateur.",
  );
  const name = page.getByRole("textbox", { name: "Nom du projet" });
  // 40 characters, the maximum, wide enough to overflow the field.
  await name.fill("WWWWWWWWWW-Infrastructure-Siege-MMMMMMMM");
  await name.press("Enter");
  await expect(status).toHaveClass(/is-saved/);
  // Not in a file yet: the action to take; the full sentence is for the tooltip and screen readers.
  await expect(status).toHaveText("Enregistrer sous…");
  // Long names are cut with an ellipsis instead of pushing the header controls away.
  const overflow = await name.evaluate((input) => [input.scrollWidth > input.clientWidth, getComputedStyle(input).textOverflow]);
  expect(overflow).toEqual([true, "ellipsis"]);
  await expect(page.getByRole("button", { name: "Exporter", exact: true })).toBeInViewport();
});

test("pencil appears on hover of the project name, not in read mode", async ({ page }) => {
  await page.goto("/app/");
  const pencil = page.locator(".project-title-pencil");
  await expect(pencil).toHaveCSS("opacity", "0");
  await page.getByRole("textbox", { name: "Nom du projet" }).hover();
  await expect(pencil).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "Lecture" }).click();
  await expect(pencil).toHaveCount(0);
});

test("theme: one sun / moon button toggles light and dark, remembered; no automatic mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/app/");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Passer en mode sombre" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  const back = page.getByRole("button", { name: "Passer en mode clair" });
  await expect(back).toHaveAttribute("title", "Passer en mode clair");
  // A later system change no longer affects the chosen theme.
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => localStorage.getItem("topoflow-theme"))).toBe("dark");
  await back.click();
  await expect(html).toHaveAttribute("data-theme", "light");
});

test.describe("first visit with an English browser", () => {
  test.use({ locale: "en-GB" });
  test("uses English until the user picks a language", async ({ page }) => {
    await page.goto("/app/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("button", { name: "Quick search" })).toBeVisible();
    await page.getByRole("button", { name: /^Language/ }).click();
    await page.getByRole("menuitemradio", { name: "Français" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });
});

test.describe("first visit with another browser language", () => {
  test.use({ locale: "de-DE" });
  test("falls back to English", async ({ page }) => {
    await page.goto("/app/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});

test("every header icon button has a tooltip and a visible keyboard focus", async ({ page }) => {
  await page.goto("/app/");
  const untitled = await page
    .locator(".app-header button")
    .evaluateAll((buttons) =>
      buttons.filter((button) => !button.getAttribute("title")).map((button) => button.textContent?.trim() || button.getAttribute("aria-label")),
    );
  expect(untitled).toEqual([]);
  const search = page.getByRole("button", { name: "Recherche rapide" });
  await search.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(search).toBeFocused();
  expect(await search.evaluate((button) => getComputedStyle(button).outlineStyle)).not.toBe("none");
});

test("export reminder: a dot after many changes without export, never on an empty project", async ({ page }) => {
  await page.goto("/app/");
  // The blank project gets its id in IndexedDB on its first save.
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  const id = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open("topoflow");
      r.onsuccess = () => resolve(r.result);
    });
    return await new Promise<string>((resolve) => {
      const r = db.transaction("settings").objectStore("settings").get("active");
      r.onsuccess = () => resolve(r.result);
    });
  });
  const exportButton = page.getByRole("button", { name: "Exporter", exact: true });
  const badge = page.locator(".export-badge");
  // Empty project: many changes, still no dot.
  await page.evaluate((key) => localStorage.setItem(key, "50"), `topoflow-backup-edits:${id}`);
  await page.reload();
  await expect(badge).toHaveCount(0);

  await page.getByRole("button", { name: "Ajouter : Commutateur", exact: true }).click();
  await expect(badge).toBeVisible();
  await expect(exportButton).toHaveAttribute("title", /modifications depuis la dernière sauvegarde/);

  await exportButton.click();
  const note = page.locator(".export-last-copy");
  await expect(note).toHaveText("Pas encore sauvegardé · Me le rappeler plus tard");
  await expect(page.getByRole("dialog")).toContainText(
    "Un fichier à garder en lieu sûr, pour rouvrir le projet plus tard ou sur un autre ordinateur.",
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Télécharger le projet" }).click();
  await download;
  await expect(badge).toHaveCount(0);
  await expect(note).toHaveText(/^Dernière sauvegarde : le \d{2}\/\d{2}\/\d{4} à \d{2}:\d{2}$/);
});

test("save failure is shown as a visible message", async ({ page }) => {
  await page.goto("/app/");
  await expect(page.locator(".save-status")).toHaveClass(/is-saved/);
  // Make every IndexedDB write fail from now on.
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "Ajouter : Commutateur", exact: true }).click();
  const status = page.locator(".save-status");
  await expect(status).toHaveText("Échec de l’enregistrement");
  await expect(status).toHaveAttribute("role", "alert");
  await expect(status).toBeVisible();
});

test("quick search button: wide field on desktop, magnifier only on mobile", async ({ page }) => {
  await page.goto("/app/");
  const search = page.getByRole("button", { name: "Recherche rapide" });
  await expect(search).toContainText("Rechercher…");
  expect((await search.boundingBox())!.width).toBeGreaterThanOrEqual(200);
  await page.setViewportSize({ width: 390, height: 760 });
  await expect(search.locator(".header-search-label")).toBeHidden();
  await expect(search.locator("kbd")).toBeHidden();
  expect((await search.boundingBox())!.width).toBeLessThanOrEqual(36);
});

test("project name counter: shown while editing, orange near the limit, red and blocking at 40", async ({ page }) => {
  await page.goto("/app/");
  const name = page.getByRole("textbox", { name: "Nom du projet" });
  const counter = page.locator(".project-title-counter");
  await expect(counter).toHaveCount(0);
  await name.click();
  await name.fill("Projet-12345");
  await expect(counter).toHaveText("12/40 caractères");
  await expect(counter).not.toHaveClass(/is-near|is-full/);
  await expect(page.locator(".project-title-pencil")).toHaveCount(0);
  await name.fill("A".repeat(35));
  await expect(counter).toHaveClass(/is-near/);
  await name.fill("A".repeat(40));
  await expect(counter).toHaveClass(/is-full/);
  await name.press("B");
  await expect(name).toHaveValue("A".repeat(40));
  await expect(counter).toContainText("40/40");
  await expect(page.locator(".project-name-error")).toHaveCount(0);
  await name.press("Enter");
  await expect(counter).toHaveCount(0);
  await expect(name).toHaveValue("A".repeat(40));
});

test("export dialog: save the project first, then share; title block only for images", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Sauvegarder le projet" })).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Partager le schéma" })).toBeVisible();
  const formats = dialog.locator(".export-format strong");
  await expect(formats).toHaveText(["PDF", "PNG", "SVG"]);
  await expect(dialog.getByRole("switch", { name: "Ajouter le titre et la date" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^Sauvegarder seulement/ })).toBeVisible();
  const width = await dialog.evaluate((element) => element.getBoundingClientRect().width);
  expect(width).toBeLessThanOrEqual(460);
  await dialog.getByRole("button", { name: "Fermer", exact: true }).click();

  await page.getByRole("button", { name: "Adressage", exact: true }).click();
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  await expect(formats).toHaveText(["Excel"]);
  await expect(dialog.getByRole("button", { name: /^Sauvegarder seulement/ })).toHaveCount(0);
});

test("flag language picker in the header; the status sits right after a short name", async ({ page }) => {
  await page.goto("/app/");
  const language = page.getByRole("button", { name: "Langue : Français" });
  await expect(language).toHaveText("FR");
  await expect(page.getByRole("button", { name: /Préférences/ })).toHaveCount(0);
  await language.click();
  await expect(page.getByRole("menuitemradio")).toHaveText(["Français", "English"]);
  await page.keyboard.press("Escape");
  const name = page.getByRole("textbox", { name: "Nom du projet" });
  await expect(page.locator(".save-status")).toHaveAttribute(
    "title",
    "Le projet est seulement dans ce navigateur. Cliquez pour choisir où l’enregistrer sur votre ordinateur.",
  );
  const gap = async () => {
    const field = await name.boundingBox();
    const status = await page.locator(".save-status").boundingBox();
    return status!.x - (field!.x + field!.width);
  };
  expect(await gap()).toBeLessThan(12);
  await name.fill("P1");
  await name.press("Enter");
  expect(await gap()).toBeLessThan(12);
  expect((await name.boundingBox())!.width).toBeLessThan(140);
});

test("header controls: action icons, language chevron, keyboard order and Escape", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/app/");
  await expect(page.locator(".theme-toggle")).toHaveAttribute("title", "Passer en mode sombre");
  await expect(page.locator(".theme-toggle svg")).toHaveClass(/moon/);
  await expect(page.locator(".language-button .language-chevron")).toBeVisible();

  await page.getByRole("textbox", { name: "Nom du projet" }).focus();
  const order: string[] = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    order.push(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent?.trim() || ""));
  }
  expect(order).toEqual([
    "Le projet est seulement dans ce navigateur. Cliquez pour choisir où l’enregistrer sur votre ordinateur.",
    "Recherche rapide",
    "Édition",
    "Lecture",
    "Mode présentation",
    "Passer en mode sombre",
    "Langue : Français",
    "Exporter",
  ]);

  // Theme by keyboard.
  await page.getByRole("button", { name: "Passer en mode sombre" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".theme-toggle svg")).toHaveClass(/sun/);

  // Language menu by keyboard: open, move into it, Escape closes and gives focus back.
  const language = page.getByRole("button", { name: "Langue : Français" });
  await language.focus();
  await page.keyboard.press("Enter");
  await expect(language).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("menuitemradio", { name: "Français" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(language).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("read mode: the project name cannot be edited and shows no pencil", async ({ page }) => {
  await page.goto("/app/");
  await page.getByRole("button", { name: "Lecture" }).click();
  const name = page.getByRole("textbox", { name: "Nom du projet" });
  await expect(name).toBeDisabled();
  await name.hover({ force: true });
  await expect(page.locator(".project-title-pencil")).toHaveCount(0);
  await expect(page.locator(".project-title-counter")).toHaveCount(0);
});

for (const [label, size, scheme] of [
  ["desktop light", { width: 1440, height: 900 }, "light"],
  ["desktop dark", { width: 1440, height: 900 }, "dark"],
  ["mobile dark", { width: 390, height: 760 }, "dark"],
  ["mobile light", { width: 390, height: 760 }, "light"],
] as const) {
  test(`40-character name fits the header (${label})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize(size);
    await page.goto("/app/");
    const name = page.getByRole("textbox", { name: "Nom du projet" });
    await name.fill("WWWWWWWWWW-Infrastructure-Siege-MMMMMMMM");
    await name.press("Enter");
    await expect(page.locator(".save-status")).toHaveClass(/is-saved/);
    // Nothing overflows the page and every header control stays on screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const control of [
      page.getByRole("button", { name: "Recherche rapide" }),
      page.getByRole("button", { name: /^Passer en mode/ }),
      page.getByRole("button", { name: /^Langue/ }),
      page.getByRole("button", { name: "Exporter", exact: true }),
    ]) {
      await expect(control).toBeInViewport({ ratio: 1 });
    }
    const [field, tick] = [await name.boundingBox(), await page.locator(".save-status").boundingBox()];
    expect(tick!.x).toBeGreaterThanOrEqual(field!.x + field!.width);
    expect(tick!.x - (field!.x + field!.width)).toBeLessThan(8);
    expect(await name.evaluate((input) => input.scrollWidth > input.clientWidth)).toBe(true);
  });
}

test("typing a project name keeps its beginning in view", async ({ page }) => {
  await page.goto("/app/");
  const name = page.getByRole("textbox", { name: "Nom du projet" });
  // The pointer stays over the field after the click, as it does for anyone renaming a project.
  await name.click();
  await page.keyboard.press("End");
  await page.keyboard.type("-etage");
  expect(await name.evaluate((input) => input.scrollLeft)).toBe(0);
});

test("a 40-character name does not stretch the project zone", async ({ page }) => {
  await page.goto("/app/");
  const name = page.getByRole("textbox", { name: "Nom du projet" });
  await name.fill("WWWWWWWWWW-Infrastructure-Siege-MMMMMMMM");
  await name.press("Enter");
  const field = (await page.locator(".project-title-field").boundingBox())!;
  const status = (await page.locator(".save-status").boundingBox())!;
  const zone = (await page.locator(".project-title").boundingBox())!;
  // The status follows the name, and the zone ends with the status.
  expect(status.x - (field.x + field.width)).toBeLessThan(8);
  expect(zone.x + zone.width - (status.x + status.width)).toBeLessThan(16);
});

test("the mode switch slides between two equal positions", async ({ page }) => {
  await page.goto("/app/");
  const [edit, read] = [page.getByRole("button", { name: "Édition" }), page.getByRole("button", { name: "Lecture" })];
  expect(Math.abs((await edit.boundingBox())!.width - (await read.boundingBox())!.width)).toBeLessThan(1);
  await read.click();
  await expect(read).toHaveAttribute("aria-pressed", "true");
  await edit.click();
  await expect(edit).toHaveAttribute("aria-pressed", "true");
});

test("the version leads to the published releases", async ({ page }) => {
  await page.goto("/app/");
  const version = page.locator(".brand-version");
  await expect(version).toHaveAttribute("href", "https://github.com/Arp0one/TopoFlow/releases");
  await expect(version).toHaveAttribute("target", "_blank");
});
