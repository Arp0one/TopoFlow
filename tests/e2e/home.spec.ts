import { expect, test } from "@playwright/test";

test("The home page presents TopoFlow and leads to the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Votre réseau");
  await page.locator(".start .open").click();
  await expect(page).toHaveURL(/\/app\/$/);
  await expect(page.locator(".workspace-rail")).toBeVisible();
});

test("The home page changes language and theme, and the app keeps both", async ({ page }) => {
  await page.goto("/");
  await page.locator("header").getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your network");
  await page.getByRole("button", { name: "Change theme" }).click();
  await page.locator(".start .open").click();
  await expect(page.getByRole("button", { name: "Help and shortcuts" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("Every legal page is one click away, in both languages", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer");
  for (const [link, title] of [
    ["Mentions légales", "Mentions légales"],
    ["Confidentialité", "Confidentialité"],
    ["Cookies", "Cookies"],
    ["Conditions d’utilisation", "Conditions d’utilisation"],
    ["Elastic License 2.0", "Licence"],
  ]) {
    await footer.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  }
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/legal\/licence\/$/);
  await page.locator("summary").click();
  await expect(page.locator("pre")).toContainText("hosted or managed");
  await page.getByRole("link", { name: "Licences of third-party components" }).click();
  await expect(page.locator("body")).toContainText("react 19");
});

test("The site and the app set no cookie", async ({ page, context }) => {
  for (const address of ["/", "/legal/cookies/", "/app/"]) await page.goto(address, { waitUntil: "networkidle" });
  expect(await context.cookies()).toEqual([]);
});

test("The home page calls no other site", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("http://127.0.0.1:5173/") && !request.url().startsWith("data:")) outside.push(request.url());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  expect(outside).toEqual([]);
});

test.describe("with a browser in English", () => {
  test.use({ locale: "en-GB" });
  test("/ leads to the English page, /fr to the French one", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/en\/$/);
    await page.goto("/fr");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Votre réseau");
    await expect(page).toHaveURL("http://127.0.0.1:5173/");
  });
});

test("The cable is drawn down the page and brings to life what it reaches", async ({ page }) => {
  await page.goto("/");
  for (const id of ["#baies", "#plans", "#adressage"]) await expect(page.locator(id)).toHaveClass(/is-waiting/);
  for (const id of ["#baies", "#plans", "#adressage", "#donnees"]) {
    await page
      .locator(id)
      .evaluate((section) => scrollTo({ top: section.getBoundingClientRect().bottom + scrollY - innerHeight * 0.6, behavior: "instant" }));
    await expect(page.locator(id)).not.toHaveClass(/is-waiting/);
  }
  // The cable ends on the access point of the plan.
  const gap = await page.evaluate(() => {
    const path = document.querySelector<SVGPathElement>(".cable .core")!;
    const end = path.getPointAtLength(path.getTotalLength());
    const story = document.querySelector(".story")!.getBoundingClientRect();
    const spot = document.querySelector(".spot")!.getBoundingClientRect();
    return Math.hypot(end.x + story.left - spot.left, end.y + story.top - spot.top);
  });
  expect(gap).toBeLessThan(2);
});

test.describe("with reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("everything is shown at once", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".is-waiting")).toHaveCount(0);
    await expect(page.locator(".tip")).toHaveCSS("opacity", "1");
  });
});

test("The star of the header lights up at each new section, going down only", async ({ page }) => {
  await page.goto("/");
  const star = page.locator(".repo");
  const to = (id: string) =>
    page.locator(id).evaluate((section) => scrollTo({ top: section.getBoundingClientRect().top + scrollY - 200, behavior: "instant" }));
  for (const id of ["#baies", "#plans"]) {
    await to(id);
    await expect(star).toHaveClass(/is-starring/);
    await expect(star).not.toHaveClass(/is-starring/);
  }
  await to("#baies");
  await page.waitForTimeout(300);
  await expect(star).not.toHaveClass(/is-starring/);
});

test("The ports of the patch panel answer, with the cables of the demo", async ({ page }) => {
  await page.goto("/");
  const port = (number: number) => page.locator(".live-port.of-panel").nth(number - 1);
  const tip = page.locator(".tip");
  await port(3).hover();
  await expect(tip).toContainText("Panneaux photovoltaïques");
  await port(13).hover();
  await expect(tip).toContainText("Panneau de brassage A, port 13");
  await expect(tip).toContainText("Rien de branché");
  // The switch answers too: towards the panel, or towards a device that is not drawn here.
  const core = (number: number) => page.locator(".live-port.of-switch").nth(number - 1);
  await core(5).hover();
  await expect(tip).toContainText("Panneau de brassage A, port 5");
  await expect(tip.locator(".back")).toBeHidden();
  await core(17).hover();
  await expect(tip).toContainText("Switch cœur, port 17");
  await expect(tip.locator(".front")).toHaveText("Switch RDC, port 1");
  // Away from the panel, the port the page follows comes back; the keyboard goes from port to port.
  await page.locator("#baies h2").hover();
  await expect(tip).toContainText("Borne 1er étage");
  await port(1).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tip).toContainText("Raspberry Pi supervision");
});

test("The page ends with a way into the app", async ({ page }) => {
  await page.goto("/");
  // One under the title, one at the end: none in the header, which never changes.
  await expect(page.getByRole("link", { name: "Créer mon schéma" })).toHaveCount(2);
  await page.locator("#donnees .open").click();
  await expect(page).toHaveURL(/\/app\/$/);
});

test("The rack never covers the diagram, however it is turned", async ({ page }) => {
  for (const width of [920, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const gap = await page.evaluate(() => {
      const cards = [...document.querySelectorAll<HTMLElement>(".board .cards")].find((picture) => picture.offsetWidth)!.getBoundingClientRect();
      const rack = document.querySelector(".turn img")!.getBoundingClientRect();
      // Turned the most, the cabinet begins at 6.5 % of its picture; the last card ends at 98 % of the diagram's.
      return rack.left + rack.width * 0.065 - (cards.left + cards.width * 0.98);
    });
    expect(gap, `at ${width} px`).toBeGreaterThan(8);
  }
});
