import { demoProject } from "../fixtures/demo";
import { makeDevice, parseProject } from "../../src/domain/model";
import { addHostedVM } from "../../src/domain/hypervisors";
import { test, expect, type Locator } from "@playwright/test";
test.use({ viewport: { width: 1800, height: 1100 } });
test("VM containers preserve connections, pagination, drag/drop and saved dimensions", async ({ page }) => {
  await page.goto("/app/");
  await expect(page.getByLabel("Nom du projet")).toHaveValue("nouveau-projet");
  const p = (() => {
    let p = demoProject();
    const a = makeDevice("hypervisor", "Host A"),
      b = makeDevice("hypervisor", "Host B"),
      sw = makeDevice("switch", "Switch"),
      vm = makeDevice("vm", "Standalone");
    a.model = "VMware ESXi";
    b.model = "Proxmox VE";
    p.name = "host-check";
    p.devices = [a, b, sw, vm];
    p.containers = [];
    p.rackPlacements = {};
    p.connections = [];
    p.view.positions = {
      [a.id]: { x: 300, y: 0 },
      [b.id]: { x: 740, y: 0 },
      [sw.id]: { x: 0, y: 0 },
      [vm.id]: { x: 740, y: 440 },
    };
    p.view.viewport = { x: 0, y: 80, zoom: 0.8 };
    for (let i = 0; i < 12; i++) p = addHostedVM(p, a.id);
    a.vmPage = 0;
    p.devices = p.devices.map((d) => (d.id === a.id ? { ...d, vmPage: 0 } : d));
    const child = p.devices.find((d) => d.hostId === a.id);
    p.connections = [
      {
        ...demoProject().connections[0],
        id: crypto.randomUUID(),
        source: child!.id,
        target: sw.id,
        sourcePort: undefined,
        targetPort: undefined,
        sourceSide: "left",
        targetSide: "right",
      },
    ];
    return parseProject(p);
  })();
  await page.locator("input[type=file]").setInputFiles({
    name: "hosts.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  const a = page.locator(".device-node").filter({ hasText: "Host A" }).first();
  const b = page.locator(".device-node").filter({ hasText: "Host B" }).first();
  await expect(page.locator(".vm-child")).toHaveCount(8);
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await a.click();
  await a.getByRole("button", { name: "VM suivantes", exact: true }).click();
  await expect(page.locator(".vm-child")).toHaveCount(4);
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await a.getByRole("button", { name: "Réduire les machines virtuelles" }).click();
  await expect(page.locator(".vm-child")).toHaveCount(0);
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await a.getByRole("button", { name: "Développer les machines virtuelles" }).click();
  await expect(page.locator(".vm-child")).toHaveCount(4);
  await a.getByRole("button", { name: "Ajouter une VM" }).click();
  await expect(page.locator(".vm-child")).toHaveCount(5);
  async function drag(from: Locator, to: Locator, dx = 50, dy = 50) {
    const f = await from.boundingBox(),
      t = await to.boundingBox();
    await page.mouse.move(f!.x + f!.width / 2, f!.y + f!.height / 2);
    await page.mouse.down();
    await page.mouse.move(t!.x + dx, t!.y + dy, { steps: 20 });
    await page.mouse.up();
  }
  const standalone = page.locator(".device-node").filter({ hasText: "Standalone" });
  await drag(standalone, b);
  await expect(standalone).toHaveClass(/vm-child/);
  await drag(standalone, a);
  await expect(standalone).toHaveClass(/vm-child/);
  const vmRect = await standalone.boundingBox();
  await page.mouse.move(vmRect!.x + 40, vmRect!.y + 15);
  await page.mouse.down();
  // Out of every host: under the switch, an empty spot whatever the zoom.
  const switchCard = (await page
    .locator(".react-flow__node")
    .filter({ hasText: /^Switch/ })
    .first()
    .boundingBox())!;
  await page.mouse.move(switchCard.x + switchCard.width / 2, switchCard.y + switchCard.height + 160, { steps: 20 });
  await page.mouse.up();
  await expect(standalone).not.toHaveClass(/vm-child/);
  await a.click();
  await page.getByText("Taille sur le schéma").click();
  await page.getByLabel("Largeur (px)").fill("420");
  await page.getByLabel("Hauteur (px)").fill("480");
  // Host sizes round up to an even number of grid squares (2 × 32 px): 420 × 480 becomes 448 × 512, 88 becomes 128.
  await expect(a).toHaveCSS("width", "448px");
  await expect(a).toHaveCSS("height", "512px");
  await page.getByLabel("Hauteur (px)").blur();
  await expect(page.locator(".app")).toHaveAttribute("data-save-state", "Enregistré sur cet appareil");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await page.reload();
  await expect(a).toHaveCSS("width", "448px");
  await expect(a).toHaveCSS("height", "512px");
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await a.getByRole("button", { name: "Réduire les machines virtuelles" }).click();
  await expect(a).toHaveCSS("height", "128px");
  await expect(page.locator(".react-flow__edge")).toHaveCount(1);
  await a.getByRole("button", { name: "Développer les machines virtuelles" }).click();
  await expect(a).toHaveCSS("height", "512px");
  // Native HTML library drop and parent motion.
  const hb = await b.boundingBox();
  await page.locator(".canvas").dispatchEvent("drop", {
    dataTransfer: await page.evaluateHandle(() => {
      const dt = new DataTransfer();
      dt.setData("application/topoflow", "vm");
      return dt;
    }),
    clientX: hb!.x + 45,
    clientY: hb!.y + 35,
  });
  await expect(page.locator(".vm-child")).toHaveCount(9);
  const before = await page.locator(".vm-child").last().boundingBox();
  const parent = await b.boundingBox();
  await page.mouse.move(parent!.x + 65, parent!.y + 20);
  await page.mouse.down();
  await page.mouse.move(parent!.x + 65, parent!.y + 160, { steps: 15 });
  await page.mouse.up();
  const after = await page.locator(".vm-child").last().boundingBox();
  expect(after!.y).toBeGreaterThan(before!.y + 80);
});
