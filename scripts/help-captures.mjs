// Regenerates the screenshots of the in-app help (public/help/<language>/<topic>.jpg) and the
// position of their numbered markers (src/shared/ui/helpCaptures.json), from the demo project of
// each language (examples/demo-fr.json, examples/demo-en.json).
//
// Run it after a visible change to the interface:
//   1. npm run build && npm run preview          (serves the app on http://127.0.0.1:4173)
//   2. node scripts/help-captures.mjs
// Options (environment variables):
//   HELP_URL   app address, default http://127.0.0.1:4173/app/
//   HELP_CDP   address of a Chrome already running with --remote-debugging-port, instead of
//              launching Playwright's Chromium (npx playwright install chromium once).
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const url = process.env.HELP_URL ?? "http://127.0.0.1:4173/app/";
/**
 * The demo of the language captured, with one duplicate address of its own: the addressing help
 * shows how an anomaly is flagged, and the demo itself stays consistent.
 */
const demoFor = (language) => {
  const project = JSON.parse(fs.readFileSync(path.join(root, `examples/demo-${language}.json`), "utf8"));
  const printer = project.devices.find((device) => device.type === "printer");
  const camera = project.devices.find((device) => device.type === "camera");
  camera.ip = printer.ip;
  return Buffer.from(JSON.stringify(project));
};
/** Wide enough for the project's name to show in full. */
const viewport = { width: 1440, height: 878 };

/**
 * Where the marker of an element goes, in page pixels: on its top-right corner like a badge, so
 * the label stays readable; inside the top-left corner of a large area (a panel, a table).
 */
const centre = async (locator) => {
  const box = await locator.first().boundingBox();
  if (!box) throw Error(`Marker not visible: ${locator}`);
  if (box.width > 240 && box.height > 120) return { x: box.x + 26, y: box.y + 26 };
  return { x: box.x + box.width - 2, y: box.y + 2 };
};
/** The first of several elements that is fully on screen. */
const firstVisible = async (locator) => {
  for (const item of await locator.all()) {
    const box = await item.boundingBox();
    if (box && box.y > 60 && box.y + box.height < viewport.height - 20 && box.x + box.width < viewport.width) return item;
  }
  throw Error(`No visible element: ${locator}`);
};
/** Half-way along the first cable of the diagram. */
const cableMiddle = (page) =>
  page.locator(".react-flow__edge-path").nth(2).evaluate((pathElement) => {
    const point = pathElement.getPointAtLength(pathElement.getTotalLength() / 2);
    const screen = point.matrixTransform(pathElement.getScreenCTM());
    return { x: screen.x, y: screen.y };
  });

/**
 * Each topic: how to bring the app to the state shown, then its markers in the order of the
 * help steps (the same numbers in src/shared/ui/HelpDialog.tsx). Labels follow the language.
 */
const topics = [
  {
    id: "start",
    prepare: async () => {},
    markers: [
      (page) => centre(page.locator(".workspace-rail-main")),
      (page) => centre(page.locator(".project-switch")),
      (page) => centre(page.locator(".mode-switch")),
      (page) => centre(page.locator(".export-button")),
    ],
  },
  {
    id: "topology",
    prepare: async (page) => {
      await page.locator(".react-flow__node-device").filter({ hasText: "FortiGate" }).first().click();
    },
    markers: [
      (page) => centre(page.locator(".library-item").first()),
      (page) => cableMiddle(page),
      (page) => centre(page.locator(".inspector")),
      (page, l) => centre(page.locator(`summary[aria-label="${l("Filtres du schéma", "Diagram filters")}"]`)),
    ],
  },
  {
    id: "racks",
    prepare: async (page) => {
      await page.locator(".workspace-rail-main .workspace-rail-item").nth(1).click();
    },
    markers: [
      (page) => centre(page.locator(".rack-inventory-item").first()),
      async (page) => centre(await firstVisible(page.locator(".rack-front-port.free"))),
      (page) => centre(page.locator(".rack-links")),
    ],
  },
  {
    id: "plans",
    prepare: async (page, l) => {
      await page.locator(".workspace-rail-main .workspace-rail-item").nth(2).click();
      await page.locator(".plan-display-menu summary").click();
      await page.getByRole("button", { name: l("Couverture Wi-Fi", "Wi-Fi coverage") }).click();
      await page.locator(".plan-display-menu summary").click();
    },
    markers: [
      (page) => centre(page.locator(".plan-actions button").nth(1)),
      (page) => centre(page.locator(".plan-tool-switch button").nth(2)),
      (page) => centre(page.locator(".plan-sidebar .plan-inventory-device").first()),
      (page) => centre(page.locator(".plan-display-menu summary")),
    ],
  },
  {
    id: "addressing",
    prepare: async (page) => {
      await page.locator(".workspace-rail-main .workspace-rail-item").nth(3).click();
      await page.locator(".addressing-import").click();
      await page.locator(".addressing-notice button").click();
      // The last page lists every address, with what is wrong with each.
      await page.locator(".addressing-tabs button").last().click();
      // Few enough lines for the duplicate address to be on screen.
      await page.locator(".addressing-search input").fill("192.168.10.5");
    },
    markers: [
      (page) => centre(page.locator(".addressing-import")),
      (page) => centre(page.locator(".addressing-tabs")),
      (page) => centre(page.locator(".addressing-input").first()),
      (page) => centre(page.locator("tr.has-issues .addressing-input.is-address")),
    ],
  },
  {
    id: "export",
    prepare: async (page) => {
      await page.locator(".workspace-rail-main .workspace-rail-item").nth(0).click();
      await page.locator(".export-button").click();
    },
    markers: [
      (page) => centre(page.locator(".export-backup")),
      (page) => centre(page.locator(".export-formats")),
      (page) => centre(page.locator(".title-block")),
    ],
    after: async (page) => page.keyboard.press("Escape"),
  },
  {
    id: "present",
    prepare: async (page) => {
      await page.locator(".workspace-rail-main .workspace-rail-item").nth(1).click();
      await page.locator(".present-button").click();
      await page.waitForTimeout(1500);
    },
    markers: [
      (page) => centre(page.locator(".rack3d-stage")),
      (page) => centre(page.locator(".rack3d-toolbar")),
      (page, l) => centre(page.getByRole("button", { name: l("Quitter la présentation", "Leave presentation") })),
    ],
    after: async (page) => page.keyboard.press("Escape"),
  },
];

const browser = process.env.HELP_CDP ? await chromium.connectOverCDP(process.env.HELP_CDP) : await chromium.launch();
const manifest = { width: viewport.width, height: viewport.height, languages: {} };
for (const [language, locale] of [
  ["fr", "fr-FR"],
  ["en", "en-GB"],
]) {
  const l = (fr, en) => (language === "fr" ? fr : en);
  const context = await browser.newContext({ locale, viewport, colorScheme: "light", reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(url);
  await page.locator("input[type=file]").first().setInputFiles({ name: "demo.json", mimeType: "application/json", buffer: demoFor(language) });
  await page.waitForTimeout(1500);
  await page.locator(".toast button").first().click().catch(() => {});
  const folder = path.join(root, "public/help", language);
  fs.mkdirSync(folder, { recursive: true });
  manifest.languages[language] = {};
  for (const topic of topics) {
    await topic.prepare(page, l);
    // No tooltip or hover state on the capture.
    await page.mouse.move(viewport.width - 4, viewport.height - 4);
    await page.waitForTimeout(800);
    const markers = [];
    for (const marker of topic.markers) {
      const point = await marker(page, l);
      if (point.x < 0 || point.y < 0 || point.x > viewport.width || point.y > viewport.height)
        throw Error(`${language} ${topic.id}: marker ${markers.length + 1} is off screen`);
      markers.push([+((point.x / viewport.width) * 100).toFixed(2), +((point.y / viewport.height) * 100).toFixed(2)]);
    }
    await page.screenshot({ path: path.join(folder, `${topic.id}.jpg`), type: "jpeg", quality: 78 });
    manifest.languages[language][topic.id] = markers;
    await topic.after?.(page);
    await page.waitForTimeout(400);
    console.log(language, topic.id, markers.length, "markers");
  }
  await context.close();
}
await browser.close();
fs.writeFileSync(path.join(root, "src/shared/ui/helpCaptures.json"), JSON.stringify(manifest, null, 2) + "\n");
