import { existsSync, readdirSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { blankProject, makeDevice, parseProject } from "../../src/domain/model";
import { defaultLogos, resolveIcon } from "../../src/shared/logos/defaultLogos";

describe("Default logos", () => {
  const withLogo = (iconId: string) => {
    const p = blankProject("logos");
    const fw = makeDevice("firewall", "FW-01");
    fw.iconId = iconId;
    p.devices.push(fw);
    p.view.positions[fw.id] = { x: 0, y: 0 };
    return p;
  };

  it("are stored as a reference, never copied into project.icons", () => {
    const parsed = parseProject(JSON.parse(JSON.stringify(withLogo("default:ubiquiti"))));
    expect(parsed.icons).toEqual([]);
    expect(parsed.devices[0].iconId).toBe("default:ubiquiti");
    expect(JSON.stringify(parsed)).not.toContain("data:image");
  });

  it("still rejects unknown project logo references", () => {
    expect(() => parseProject(JSON.parse(JSON.stringify(withLogo("missing"))))).toThrow("Logo introuvable.");
  });

  it("resolve from the bundled registry, project copies taking precedence", () => {
    const p = withLogo("default:ubiquiti");
    expect(resolveIcon(p, "default:ubiquiti")?.dataUrl).toBe("/logos/brands/ubiquiti.png");
    expect(resolveIcon(p, "default:inconnu")).toBeUndefined();
    p.icons.push({ ...defaultLogos.find((logo) => logo.id === "default:ubiquiti")!, dataUrl: "data:image/png;base64,AAAA" });
    expect(resolveIcon(p, "default:ubiquiti")?.dataUrl).toBe("data:image/png;base64,AAAA");
  });

  it("bundles every listed file once; a removed default logo still loads and falls back to the type icon", () => {
    const ids = defaultLogos.map((logo) => logo.id);
    expect(ids).toContain("default:ubiquiti");
    // UniFi was removed: a project still pointing to it loads, the device shows its type icon.
    expect(ids).not.toContain("default:unifi");
    expect(resolveIcon(withLogo("default:unifi"), "default:unifi")).toBeUndefined();
    expect(ids).toContain("default:truenas");
    expect(new Set(ids).size).toBe(ids.length);
    // Every registered file exists in public/logos/brands/.
    for (const logo of defaultLogos) expect(existsSync(`public${logo.dataUrl}`), logo.dataUrl).toBe(true);
    const legacy = parseProject(JSON.parse(JSON.stringify(withLogo("default:editeur-securite"))));
    expect(legacy.devices[0].iconId).toBe("default:editeur-securite");
    expect(resolveIcon(legacy, "default:editeur-securite")).toBeUndefined();
  });

  it("keep unique, stable ids", () => {
    expect(new Set(defaultLogos.map((logo) => logo.id)).size).toBe(defaultLogos.length);
    expect(defaultLogos.every((logo) => logo.id.startsWith("default:"))).toBe(true);
  });
});

describe("Logo deduced from the manufacturer", () => {
  it("recognises the name, the key and the usual variants", async () => {
    const { logoForBrand } = await import("../../src/shared/logos/defaultLogos");
    const p = blankProject();
    expect(logoForBrand(p, "Netgear")?.id).toBe("default:netgear");
    expect(logoForBrand(p, "  netgear ")?.id).toBe("default:netgear");
    expect(logoForBrand(p, "UniFi")?.id).toBe("default:ubiquiti");
    expect(logoForBrand(p, "Hewlett-Packard")?.id).toBe("default:hp");
    expect(logoForBrand(p, "Raspberry")?.id).toBe("default:raspberry-pi");
    expect(logoForBrand(p, "Mistral")?.id).toBe("default:mistral");
    expect(logoForBrand(p, "Cisco")).toBeUndefined();
    expect(logoForBrand(p, "")).toBeUndefined();
    // An imported logo named after the brand wins over a bundled one.
    p.icons.push({ id: "mine", name: "Netgear", category: "Applications", dataUrl: "data:image/png;base64,AAAA" });
    expect(logoForBrand(p, "netgear")?.id).toBe("mine");
  });
  it("follows the manufacturer without overwriting a logo picked by hand", async () => {
    const { brandLogoPatch } = await import("../../src/shared/logos/defaultLogos");
    const p = blankProject();
    expect(brandLogoPatch(p, { manufacturer: "" }, "Netgear")).toEqual({ iconId: "default:netgear" });
    // Still showing the previous brand's logo: it follows the new brand, or is removed.
    expect(brandLogoPatch(p, { manufacturer: "Netgear", iconId: "default:netgear" }, "HP")).toEqual({ iconId: "default:hp" });
    expect(brandLogoPatch(p, { manufacturer: "Netgear", iconId: "default:netgear" }, "Cisco")).toEqual({ iconId: undefined });
    // A logo picked by hand stays.
    expect(brandLogoPatch(p, { manufacturer: "Netgear", iconId: "default:docker" }, "HP")).toEqual({});
  });
});

describe("Dossier des logos de marques", () => {
  it("registers every file of public/logos/brands/ (otherwise it does not appear in the app)", () => {
    const declared = new Set(defaultLogos.map((logo) => logo.dataUrl.split("/").pop()));
    const files = readdirSync("public/logos/brands").filter((file) => !file.startsWith("."));
    expect(files.filter((file) => !declared.has(file))).toEqual([]);
  });
});

describe("Export JSON", () => {
  it("replaces imported copies of default logos with references", async () => {
    const { withBundledLogoReferences } = await import("../../src/shared/logos/defaultLogos");
    const p = blankProject();
    const copy = { id: "copie", name: "proxmox", category: "Applications", dataUrl: "data:image/png;base64,AAAA" };
    const own = { id: "perso", name: "Mon logo", category: "Applications", dataUrl: "data:image/png;base64,AAAA" };
    const fw = makeDevice("firewall", "FW");
    fw.iconId = "copie";
    fw.services = [{ id: "s", name: "Perso", iconId: "perso" }];
    p.icons.push(copy, own);
    p.devices.push(fw);
    p.view.positions[fw.id] = { x: 0, y: 0 };
    const out = withBundledLogoReferences(p);
    expect(out.icons.map((icon) => icon.id)).toEqual(["perso"]);
    expect(out.devices[0].iconId).toBe("default:proxmox");
    expect(out.devices[0].services?.[0].iconId).toBe("perso");
    expect(() => parseProject(JSON.parse(JSON.stringify(out)))).not.toThrow();
  });
});
