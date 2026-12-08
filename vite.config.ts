import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Connect, type Plugin, type Rollup } from "vite";
import react from "@vitejs/plugin-react";
import { version } from "./package.json";
import { fillSitePage, folders, THIRD_PARTY_FILE } from "./src/landing/layout";

/**
 * Fills in the stars of the GitHub repository in the presentation pages when the site is built (or the
 * dev server started), so that a visitor's browser never calls GitHub. Without an answer, no number.
 */
function starsPlugin(): Plugin {
  let stars: Promise<number | undefined> | undefined;
  const readStars = async () => {
    try {
      const answer = await fetch("https://api.github.com/repos/Arp0one/TopoFlow", { signal: AbortSignal.timeout(5000) });
      const { stargazers_count: count } = (await answer.json()) as { stargazers_count?: number };
      return count;
    } catch {
      return undefined;
    }
  };
  return {
    name: "topoflow-stars",
    async transformIndexHtml(html) {
      if (!html.includes('class="stars"')) return html;
      const count = await (stars ??= readStars());
      if (!count) {
        console.warn("GitHub gave no number of stars: the presentation pages are built without it.");
        return html;
      }
      // 2455 is written "2 455" in French and "2,455" in English.
      const language = html.includes('<html lang="en">') ? "en" : "fr";
      return html.replace('class="stars" hidden', 'class="stars"').replace("<b></b>", `<b>${count.toLocaleString(language)}</b>`);
    },
  };
}

/** As Apache does: a page's folder is found without its last slash (/app leads to /app/); /fr leads to the home page, in French. */
function folderPages(): Plugin {
  const redirect: Connect.NextHandleFunction = (request, response, next) => {
    const [pathname, query] = (request.url ?? "").split("?");
    const french = pathname === "/fr" || pathname === "/fr/";
    if (!french && !folders.includes(`${pathname}/`)) return next();
    response.writeHead(302, { Location: french ? "/?fr" : `${pathname}/${query ? `?${query}` : ""}` });
    response.end();
  };
  return {
    name: "topoflow-folder-pages",
    configureServer: (server) => void server.middlewares.use(redirect),
    configurePreviewServer: (server) => void server.middlewares.use(redirect),
  };
}

/** Writes the header, footer and legal texts into the pages of the site, before the stars are. */
function sitePages(): Plugin {
  const licence = fs.readFileSync(fileURLToPath(new URL("./LICENSE", import.meta.url)), "utf8");
  return {
    name: "topoflow-site-pages",
    transformIndexHtml: { order: "pre", handler: (html, context) => fillSitePage(html, context.path, licence) },
  };
}

/** The licences of the components delivered with the site, which their authors ask to pass on. */
function thirdPartyLicences(): Plugin {
  const root = fileURLToPath(new URL(".", import.meta.url));
  type Locked = { version: string; license?: string; dev?: boolean; devOptional?: boolean; optional?: boolean };
  const read = () => {
    const { packages } = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8")) as { packages: Record<string, Locked> };
    const texts = Object.entries(packages)
      .filter(([folder, item]) => folder && !item.dev && !item.devOptional && !item.optional && !folder.includes("node_modules/@types/"))
      .map(([folder, item]) => {
        const files = fs.readdirSync(path.join(root, folder)).filter((file) => /^(licen[cs]e|notice)/i.test(file));
        if (!files.length) throw Error(`${folder}: no licence file to pass on`);
        const title = `${folder.replace(/^.*node_modules\//, "")} ${item.version} (${item.license})`;
        return [title, ...files.map((file) => fs.readFileSync(path.join(root, folder, file), "utf8").trim())].join("\n\n");
      });
    return texts.join(`\n\n${"-".repeat(80)}\n\n`) + "\n";
  };
  return {
    name: "topoflow-third-party-licences",
    configureServer: (server) =>
      void server.middlewares.use(`/${THIRD_PARTY_FILE}`, (_request, response) => {
        response.setHeader("Content-Type", "text/plain; charset=utf-8");
        response.end(read());
      }),
    generateBundle() {
      this.emitFile({ type: "asset", fileName: THIRD_PARTY_FILE, source: read() });
    },
  };
}

/** Files used by the presentation pages only: useless to the installed app. */
function presentationFiles(bundle: Rollup.OutputBundle) {
  const own = new Set<string>();
  const shared = new Set<string>();
  for (const chunk of Object.values(bundle)) {
    if (chunk.type !== "chunk") continue;
    const presentation = chunk.moduleIds.some((id) => id.includes("/src/landing/"));
    const files = [chunk.fileName, ...chunk.imports, ...(chunk.viteMetadata?.importedCss ?? []), ...(chunk.viteMetadata?.importedAssets ?? [])];
    for (const file of files) (presentation ? own : shared).add(file);
  }
  return new Set([...own].filter((file) => !shared.has(file)));
}

/** Files of public/ that are server configuration, not part of the app. */
const SERVER_ONLY = new Set([".htaccess"]);

/**
 * Writes dist/sw.js from pwa/service-worker.js with the list of every built and public file to
 * keep offline, and a version that changes whenever one of them does.
 */
function pwaPlugin(): Plugin {
  const publicDir = fileURLToPath(new URL("./public", import.meta.url));
  const publicFiles = (folder: string): string[] =>
    fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(folder, entry.name);
      // Screenshots of the presentation page: useless offline, and heavy to precache.
      if (entry.name === "landing") return [];
      if (entry.isDirectory()) return publicFiles(full);
      return SERVER_ONLY.has(entry.name) ? [] : [full];
    });
  return {
    name: "topoflow-pwa",
    apply: "build",
    // After Vite has written the pages into the bundle.
    enforce: "post",
    generateBundle(_options, bundle) {
      const hash = createHash("sha256");
      const skipped = presentationFiles(bundle);
      const built = Object.keys(bundle).filter(
        (file) => !file.endsWith(".map") && !file.endsWith(".html") && file !== THIRD_PARTY_FILE && !skipped.has(file),
      );
      for (const file of built) hash.update(file);
      // The app's page and public files keep their names: their content goes into the version.
      const index = bundle["app/index.html"];
      if (index?.type === "asset") hash.update(index.source);
      const fromPublic = publicFiles(publicDir).map((full) => {
        hash.update(fs.readFileSync(full));
        return path.relative(publicDir, full).split(path.sep).join("/");
      });
      const files = ["/app/", ...[...built, ...fromPublic].sort().map((file) => `/${file}`)];
      const source = fs
        .readFileSync(fileURLToPath(new URL("./pwa/service-worker.js", import.meta.url)), "utf8")
        .replace('const VERSION = "filled in by the build";', `const VERSION = "${hash.digest("hex").slice(0, 16)}";`)
        .replace("const FILES = /* filled in by the build */ [];", `const FILES = ${JSON.stringify(files)};`);
      if (source.includes("filled in by the build")) throw Error("pwa/service-worker.js: the VERSION or FILES line was changed");
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

export default defineConfig({
  // Several pages, without a fallback from unknown addresses: / and /en/ present TopoFlow, /app/ is the app.
  appType: "mpa",
  plugins: [react(), folderPages(), sitePages(), thirdPartyLicences(), starsPlugin(), pwaPlugin()],
  // App release shown in the legal information; unrelated to the project data schema version.
  define: { __APP_VERSION__: JSON.stringify(version) },
  optimizeDeps: { include: ["react-dom/server", "jspdf"] },
  // Optional parts of jsPDF that are never called: without this, every install precaches 350 KB for nothing.
  resolve: {
    alias: {
      html2canvas: fileURLToPath(new URL("./src/shared/lib/unusedPdfAddon.ts", import.meta.url)),
      canvg: fileURLToPath(new URL("./src/shared/lib/unusedPdfAddon.ts", import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      input: ["index.html", ...folders.map((folder) => `${folder.slice(1)}index.html`)],
      output: {
        // Static hosts may serve .mjs with a non-JavaScript MIME type, which breaks the pdf.js module worker.
        assetFileNames: (asset) => ((asset.names[0] ?? "").endsWith(".mjs") ? "assets/[name]-[hash].js" : "assets/[name]-[hash][extname]"),
      },
    },
  },
});
