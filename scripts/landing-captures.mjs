// Regenerates the pictures of the presentation pages (public/landing/) from the demo projects:
//   <language>/rack/00.webp …   the 3D cabinet cut out, turned a little more on each frame; rest.webp: the one at rest, sharper
//   <theme>-plan3d.webp       the first floor in 3D, cut out, without signs (so in no language); plan3d-wifi: with its Wi-Fi coverage
//   <language>/<theme>-diagram.webp  the cards of the first screen's diagram, cut out
//   <theme>-cables.svg        its cables, which draw themselves under the cards, then their traffic
//   <language>/<theme>-rack.webp     the patch panel and the core switch cut out; src/landing/rackPorts.json: their ports and cables
//
// Run it after a visible change to the interface, with the app running:
//   ./start.sh
//   npm run landing:captures
// Options (environment variables):
//   LANDING_URL     app address, default http://127.0.0.1:5173/app/
//   CHROME_PATH     browser to use instead of Playwright's Chromium
//   LANDING_ONLY    only these, comma-separated: rack3d, plan3d, rack, diagram,
//                   share (public/og-image.jpg, taken from the home page, so after the others)
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public/landing");
const url = process.env.LANDING_URL ?? "http://127.0.0.1:5173/app/";
const only = process.env.LANDING_ONLY?.split(",");
const wanted = (id) => !only || only.includes(id);
/** The cable shown by the page: port 1 of the patch panel, up to the access point of the first floor. */
const names = {
  fr: { port: /^Panneau de brassage A · Port 1 /, panel: "Panneau de brassage A", switch: "Switch cœur", floor: "1er étage" },
  en: { port: /^Patch panel A · Port 1 /, panel: "Patch panel A", switch: "Core switch", floor: "First floor" },
};
/** Position of each workspace in the rail, which holds Topology first. */
const rail = { racks: 1, plans: 2 };
const FRAMES = 13;
const FRAME_STEP_DEG = 5;
/** The angle the cabinet is shown at (value of the slider in the pages). */
const REST_FRAME = 9;
const PLAN_CLIP = { x: 160, y: 130, width: 1230, height: 760 };

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const encoder = await browser.newPage();

/** PNG screenshot to a much lighter WebP, through the browser's own encoder. */
async function save(png, file, quality = 0.8, scale = 1) {
  const dataUrl = await encoder.evaluate(
    async ({ source, webpQuality, ratio }) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.naturalWidth * ratio);
      canvas.height = Math.round(image.naturalHeight * ratio);
      const pen = canvas.getContext("2d");
      pen.imageSmoothingQuality = "high";
      pen.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/webp", webpQuality);
    },
    { source: `data:image/png;base64,${png.toString("base64")}`, webpQuality: quality, ratio: scale },
  );
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(dataUrl.split(",")[1], "base64"));
}

/** The app with the demo of `language` open. */
async function openDemo(language, theme, { width, height, scale, change = (project) => project }) {
  const context = await browser.newContext({
    locale: language === "fr" ? "fr-FR" : "en-GB",
    viewport: { width, height },
    deviceScaleFactor: scale,
    colorScheme: theme,
    reducedMotion: "reduce",
  });
  await context.addInitScript(
    ([chosenTheme, chosenLanguage]) => {
      localStorage.setItem("topoflow-theme", chosenTheme);
      localStorage.setItem("topoflow-language", chosenLanguage);
    },
    [theme, language],
  );
  const page = await context.newPage();
  await page.goto(url);
  const project = change(JSON.parse(fs.readFileSync(path.join(root, `examples/demo-${language}.json`), "utf8")));
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name: "demo.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(project)) });
  await page.waitForTimeout(1500);
  await page.locator(".toast button").click();
  return page;
}
const openWorkspace = async (page, workspace) => {
  await page.locator(".workspace-rail-main .workspace-rail-item").nth(rail[workspace]).click();
  await page.waitForTimeout(900);
};
/** Presentation mode with nothing but the 3D scene, on a transparent page. */
const present = async (page) => {
  await page.locator(".present-button").click();
  await page.waitForTimeout(1500);
  await page.addStyleTag({
    content: `html, body, #root, .app, .rack3d-stage, .plan3d-stage { background: transparent !important; }
      body :not(:is(.rack3d-stage, .plan3d-stage, .rack3d-stage *, .plan3d-stage *)):not(:has(.rack3d-stage, .plan3d-stage)) { visibility: hidden !important; }
      .rack3d-title, .rack3d-toolbar, .plan3d-toolbar, .rack3d-legend { display: none !important; }`,
  });
};

/**
 * The diagram of the first screen: a few devices of the demo, most of them in the cabinet beside it.
 * Positions by the first characters of the ids.
 */
const ARRANGED = {
  "0547f237": [0, 0], // Internet
  e002b68b: [416, 0], // carrier's box
  "2e087bd5": [768, 0], // firewall
  "79efb6e2": [0, 224], // access point of the first floor
  "5951e3ea": [416, 224], // core switch
  "630e1a14": [768, 224], // storage
};
const DIAGRAM = { width: 1060, height: 390, left: 16, top: 20 };
/** Second cable of an aggregate: one is enough in a small picture. */
const SECOND_CABLE = "dbcbbfa4";
const arrange = (project) => {
  const place = (id) => ARRANGED[id.slice(0, 8)];
  const devices = project.devices
    .filter((device) => place(device.id) || (device.hostId && place(device.hostId)))
    .map((device) => ({ ...device, siteId: undefined, status: undefined, redundancy: undefined }));
  const kept = new Set(devices.map((device) => device.id));
  const positions = Object.fromEntries(
    Object.entries(project.view.positions).map(([id, at]) => [id, place(id) ? { x: place(id)[0], y: place(id)[1] } : at]),
  );
  const linked = ({ source, target }) => kept.has(source) && kept.has(target);
  return {
    ...project,
    devices,
    connections: project.connections.filter((link) => linked(link) && !link.id.startsWith(SECOND_CABLE)).map((link) => ({ ...link, aggregate: undefined, bandwidth: "" })),
    containers: [],
    physicalLinks: [],
    rackPlacements: {},
    plans: [],
    view: { ...project.view, positions },
  };
};
/** Cords to equipment outside the racks end on a label drawn beside the cabinet: left out of the cut-out. */
const insideRacks = (project) => ({
  ...project,
  physicalLinks: project.physicalLinks.filter((link) => project.rackPlacements[link.sourceDeviceId] && project.rackPlacements[link.targetDeviceId]),
});

/** What each port of a device leads to, at the front and at the rear, from the demo project. */
function cablesOf(language, device) {
  const project = JSON.parse(fs.readFileSync(path.join(root, `examples/demo-${language}.json`), "utf8"));
  return project.devices
    .find((item) => item.name === names[language][device])
    .ports.map((port) => {
      const ends = {};
      for (const link of project.physicalLinks) {
        const ours = [link.sourcePortId, link.targetPortId].indexOf(port.id);
        if (ours < 0) continue;
        const other = project.devices.find((item) => item.id === (ours ? link.sourceDeviceId : link.targetDeviceId));
        const number = other.ports.findIndex((item) => item.id === (ours ? link.sourcePortId : link.targetPortId)) + 1;
        ends[(ours ? link.targetRear : link.sourceRear) ? "rear" : "front"] = { name: other.name, port: number };
      }
      return ends;
    });
}
const ports = {};

for (const language of ["fr", "en"]) {
  if (wanted("rack3d")) {
    const page = await openDemo(language, "light", { width: 1700, height: 1250, scale: 1.5, change: insideRacks });
    await openWorkspace(page, "racks");
    await present(page);
    // Turned by dragging, 0.4° a pixel, from its 3/4 view to the first frame, then frame by frame.
    const stage = page.locator(".rack3d-stage");
    await stage.focus();
    const centre = { x: 850, y: 1200 };
    const yaw = () => page.locator(".rack3d-scene").evaluate((scene) => Number(/rotateY\((-?[\d.]+)deg/.exec(scene.style.transform)[1]));
    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    const start = await yaw();
    const first = (-FRAME_STEP_DEG * (FRAMES - 1)) / 2;
    for (let frame = 0; frame < FRAMES; frame++) {
      await page.mouse.move(centre.x + (first + frame * FRAME_STEP_DEG - start) / 0.4, centre.y);
      await page.waitForTimeout(350);
      const png = await page.screenshot({ type: "png", omitBackground: true, clip: { x: 450, y: 150, width: 800, height: 1030 } });
      await save(png, path.join(out, language, "rack", `${String(frame).padStart(2, "0")}.webp`), 0.5, 0.56);
      if (frame === REST_FRAME) await save(png, path.join(out, language, "rack", "rest.webp"), 0.8);
    }
    await page.mouse.up();
    await page.context().close();
  }
  for (const theme of ["light", "dark"]) {
    const file = (id) => path.join(out, language, `${theme}-${id}.webp`);
    if (wanted("plan3d") && language === "fr") {
      const page = await openDemo(language, theme, { width: 1500, height: 940, scale: 1.3 });
      await openWorkspace(page, "plans");
      await page.locator(".plan-picker > summary").click();
      await page.locator(".plan-list-item", { hasText: names[language].floor }).click();
      await page.locator(".plan-picker > summary").click();
      await present(page);
      const button = (index) => page.locator(".plan3d-toolbar > button").nth(index).evaluate((item) => item.click());
      await button(3); // low walls
      await page.waitForTimeout(500);
      const shot = async (id) => save(await page.screenshot({ type: "png", omitBackground: true, clip: PLAN_CLIP }), path.join(out, `${theme}-${id}.webp`), 0.84);
      await page.addStyleTag({ content: ".plan3d-sign, .plan3d-areas text, .plan-wifi-legend, .plan3d-legend { visibility: hidden !important; }" });
      await shot("plan3d");
      // Where the cable of the page arrives: data-x and data-y of the plan in the pages.
      const at = await page.locator(".plan3d-sign").evaluate((sign) => [parseFloat(sign.style.left), parseFloat(sign.style.top)]);
      console.log(`access point at ${((100 * (at[0] - PLAN_CLIP.x)) / PLAN_CLIP.width).toFixed(1)} %, ${((100 * (at[1] - PLAN_CLIP.y)) / PLAN_CLIP.height).toFixed(1)} %`);
      await button(4); // Wi-Fi coverage
      await page.waitForTimeout(900);
      await shot("plan3d-wifi");
      await page.context().close();
    }
    if (wanted("diagram")) {
      const page = await openDemo(language, theme, { width: DIAGRAM.width, height: DIAGRAM.height, scale: 1.8, change: arrange });
      // The cards and the texts of the cables, cut out; the cables themselves are in cables.svg, which draws them.
      await page.addStyleTag({
        content: `html, body, .react-flow, body :has(.react-flow) { background: transparent !important; }
          .react-flow { --edge-label-bg: ${theme === "light" ? "#f4f6f9" : "#15191f"}; }
          body :not(:is(.react-flow, .react-flow *)):not(:has(.react-flow)) { visibility: hidden !important; }
          .react-flow__panel, .react-flow__minimap, .react-flow__handle, .react-flow__background { display: none !important; }
          .react-flow { position: fixed !important; inset: 0; }
          .react-flow__viewport { transform: translate(${DIAGRAM.left}px, ${DIAGRAM.top}px) scale(1) !important; }`,
      });
      await page.mouse.move(DIAGRAM.width - 2, DIAGRAM.height - 2);
      await page.waitForTimeout(600);
      const paths = await page
        .locator(".react-flow__edge-path")
        .evaluateAll((edges) => edges.map((edge) => ({ d: edge.getAttribute("d"), colour: getComputedStyle(edge).stroke, length: Math.round(edge.getTotalLength()) })));
      await page.addStyleTag({ content: ".react-flow__edge-path { visibility: hidden !important; }" });
      await save(await page.screenshot({ type: "png", omitBackground: true }), file("diagram"), 0.86);
      if (language === "fr") {
        // One after the other, the cables link the cards; then the traffic runs on them.
        const each = (make) => paths.map((path, index) => make(path, index)).join("\n");
        fs.writeFileSync(
          path.join(out, `${theme}-cables.svg`),
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${DIAGRAM.width} ${DIAGRAM.height}" width="${DIAGRAM.width}" height="${DIAGRAM.height}">
<style>
path { fill: none; stroke-width: 3.5; stroke-linecap: round; }
.cable { animation: draw .55s ease-in-out both; }
.pulse { stroke: #fff; stroke-dasharray: 2 70; opacity: 0; animation: flow 2.6s linear infinite, show .4s 3.4s forwards; }
@keyframes draw { from { stroke-dashoffset: var(--length); } to { stroke-dashoffset: 0; } }
@keyframes flow { to { stroke-dashoffset: -72; } }
@keyframes show { to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .cable { animation: none; } .pulse { display: none; } }
</style>
<g transform="translate(${DIAGRAM.left} ${DIAGRAM.top})">
${each(({ d, colour, length }, index) => `<path class="cable" d="${d}" stroke="${colour}" stroke-dasharray="${length} ${length}" style="--length:${length};animation-delay:${(0.5 + index * 0.5).toFixed(1)}s"/>`)}
${each(({ d }) => `<path class="pulse" d="${d}"/>`)}
</g>
</svg>
`,
        );
      }
      await page.context().close();
    }
    if (wanted("rack")) {
      const page = await openDemo(language, theme, { width: 1600, height: 1000, scale: 2.4 });
      await openWorkspace(page, "racks");
      const port = page.getByRole("button", { name: names[language].port }).first();
      const panel = await page.locator(".rack-installed-device", { has: port }).boundingBox();
      // The two devices alone: no cabinet, no units, no buttons.
      await page.addStyleTag({
        content: `html, body, #root, .app, .app-workspace-content, .rack-layout, .rack-board, .rack-unit-board, .rack-dropzone { background: transparent !important; border-color: transparent !important; box-shadow: none !important; }
          body *:not(.rack-installed-device, .rack-installed-device *, .rack-cabling-layer, .rack-cabling-layer *) { visibility: hidden; }
          .rack-installed-device, .rack-installed-device *, .rack-cabling-layer, .rack-cabling-layer * { visibility: visible; }
          .rack-installed-device select, .rack-installed-device button:not(.rack-front-port), .rack-port-tooltip { display: none !important; }`,
      });
      const clip = { x: panel.x - 4, y: panel.y - 4, width: panel.width + 8, height: 231 };
      await page.addStyleTag({ content: ".rack-cabling-layer { display: none !important; }" });
      await page.mouse.move(800, 5);
      await page.waitForTimeout(500);
      await save(await page.screenshot({ type: "png", omitBackground: true, clip }), file("rack"));
      if (theme === "light") {
        // The ports stay alive on the page (src/landing/ports.ts): where each one is on the picture, in pixels of the clip.
        const places = async (name) =>
          page
            .locator(".rack-installed-device", { hasText: name })
            .first()
            .locator(".rack-front-port")
            .evaluateAll((ports, from) => ports.map((port) => ({ number: Number(port.textContent), box: port.getBoundingClientRect() })).sort((one, other) => one.number - other.number)
              .map(({ box }) => [box.x - from.x, box.y - from.y, box.width, box.height].map((value) => Math.round(value * 10) / 10)), clip);
        ports.width = clip.width;
        ports.height = clip.height;
        ports.panel = await places(names[language].panel);
        ports.switch = await places(names[language].switch);
        ports[language] = { panel: cablesOf(language, "panel"), switch: cablesOf(language, "switch") };
        fs.writeFileSync(path.join(root, "src/landing/rackPorts.json"), `${JSON.stringify(ports)}\n`);
      }
      await page.context().close();
    }
  }
}
if (wanted("share")) {
  // The picture shown when the address is shared: the top of the home page.
  const context = await browser.newContext({ locale: "fr-FR", viewport: { width: 1200, height: 630 }, colorScheme: "light", reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(new URL("/", url).href, { waitUntil: "networkidle" });
  await page.addStyleTag({
    content: ".top { border: 0 !important; } .top > :not(.logo), .start, .turn label { display: none !important; } .logo { zoom: 1.2; } .top { padding-inline: 44px !important; } .hero { zoom: .74; padding: 24px 60px 0 !important; } .turn { margin-top: -110px !important; } .story, footer { display: none; }",
  });
  // The cables of the diagram have drawn themselves by then.
  await page.waitForTimeout(4500);
  await page.screenshot({ path: path.join(root, "public/og-image.jpg"), type: "jpeg", quality: 86 });
  await context.close();
}
await browser.close();
