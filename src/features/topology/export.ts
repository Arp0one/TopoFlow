import { download, fileName } from "../../shared/lib/download";
import { addPictureToPdf } from "../../shared/lib/pdfImage";
import { withInlinedDefaultLogos } from "../../shared/logos/defaultLogos";
import type { Project } from "../../domain/model";
import type { TopologyLayer } from "../../domain/physicalView";
import { renderProjectSvg } from "./exportSvg";

/**
 * PNG/PDF capture the diagram as rendered on screen (same nodes, edges, labels and theme),
 * framed on its content; only the vector SVG export is re-drawn from the model.
 */
/** A clickable square on the captured picture, in its pixels. */
type PictureLink = { url: string; x: number; y: number; size: number };

async function captureDiagram() {
  const root = document.querySelector<HTMLElement>(".canvas .react-flow");
  const viewport = root?.querySelector<HTMLElement>(".react-flow__viewport");
  if (!root || !viewport) throw Error("Affichez la Topologie pour l’exporter.");
  const matrix = new DOMMatrix(getComputedStyle(viewport).transform);
  const origin = root.getBoundingClientRect();
  const parts = viewport.querySelectorAll<Element>(".react-flow__node, .react-flow__edge-path, .react-flow__edgelabel-renderer > *");
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const part of parts) {
    const rect = part.getBoundingClientRect();
    if (!rect.width && !rect.height) continue;
    const left = (rect.left - origin.left - matrix.e) / matrix.a;
    const top = (rect.top - origin.top - matrix.f) / matrix.d;
    minX = Math.min(minX, left);
    minY = Math.min(minY, top);
    maxX = Math.max(maxX, left + rect.width / matrix.a);
    maxY = Math.max(maxY, top + rect.height / matrix.d);
  }
  if (!Number.isFinite(minX)) throw Error("Aucun contenu visible à exporter.");
  const margin = 40;
  const width = Math.ceil(maxX - minX + margin * 2);
  const height = Math.ceil(maxY - minY + margin * 2);
  const pixelRatio = Math.min(2, 12000 / width, 12000 / height, Math.sqrt(32000000 / (width * height)));
  const background = getComputedStyle(root.closest(".canvas") ?? root).backgroundColor;
  // Where the administration badges fall on the picture, for the links of the PDF.
  const links: PictureLink[] = [...viewport.querySelectorAll<HTMLAnchorElement>(".card-admin")].map((badge) => {
    const rect = badge.getBoundingClientRect();
    return {
      url: badge.href,
      x: ((rect.left - origin.left - matrix.e) / matrix.a - minX + margin) * pixelRatio,
      y: ((rect.top - origin.top - matrix.f) / matrix.d - minY + margin) * pixelRatio,
      size: (rect.width / matrix.a) * pixelRatio,
    };
  });
  const { toCanvas } = await import("html-to-image");
  // The selection is not part of the documented diagram either: unmarked for the capture,
  // without the transition that would otherwise still show it fading.
  const still = document.createElement("style");
  still.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; }";
  document.head.append(still);
  const selected = [...viewport.querySelectorAll(".selected, .is-selected")].map((element) => {
    const classes = ["selected", "is-selected"].filter((name) => element.classList.contains(name));
    element.classList.remove(...classes);
    return () => element.classList.add(...classes);
  });
  const picture = await toCanvas(viewport, {
    width,
    height,
    pixelRatio,
    backgroundColor: background,
    style: {
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate(${margin - minX}px, ${margin - minY}px) scale(1)`,
    },
    // Editing affordances are not part of the documented diagram.
    filter: (node) =>
      !(node instanceof Element) ||
      !node.matches(".react-flow__handle, .react-flow__edgeupdater, .node-lock, .cable-pulse, .cable-waypoint, .cable-selection"),
  }).finally(() => {
    selected.forEach((restore) => restore());
    still.remove();
  });
  return { picture, links };
}

/**
 * Exports the diagram. PNG and PDF capture it as shown: each view asked for is put on screen
 * first (`showLayer`), and a PDF gets one page per view. `decorate` may extend each picture
 * (title block) before output. The SVG is drawn from the model, for the first view.
 */
export async function exportProject(
  p: Project,
  format: "png" | "pdf" | "svg",
  decorate?: (canvas: HTMLCanvasElement, layer: TopologyLayer) => Promise<HTMLCanvasElement>,
  layers: TopologyLayer[] = ["logical"],
  redact = false,
  showLayer: (layer: TopologyLayer) => Promise<void> = async () => {},
) {
  const name = fileName(p.name);
  if (format === "svg") {
    const { svg } = renderProjectSvg(await withInlinedDefaultLogos(p), layers[0]);
    download(new Blob([svg], { type: "image/svg+xml" }), name + ".svg");
    return;
  }
  const pages: { canvas: HTMLCanvasElement; links: PictureLink[] }[] = [];
  for (const layer of format === "png" ? layers.slice(0, 1) : layers) {
    await showLayer(layer);
    // The capture copies the screen: the details are hidden there for that time.
    const viewport = document.querySelector<HTMLElement>(".canvas .react-flow");
    viewport?.toggleAttribute("data-redacted", redact);
    const { picture, links } = await captureDiagram().finally(() => viewport?.removeAttribute("data-redacted"));
    // The title block only adds a band under the picture, so link positions stay valid.
    pages.push({ canvas: decorate ? await decorate(picture, layer) : picture, links: redact ? [] : links });
  }
  if (format === "png") {
    const blob = await new Promise<Blob>((resolve, reject) =>
      pages[0].canvas.toBlob((b) => (b ? resolve(b) : reject(Error("Export PNG impossible."))), "image/png"),
    );
    download(blob, name + ".png");
    return;
  }
  const { jsPDF } = await import("jspdf");
  const orientation = (canvas: HTMLCanvasElement) => (canvas.width > canvas.height ? "landscape" : "portrait");
  const pdf = new jsPDF({ orientation: orientation(pages[0].canvas), unit: "mm", format: "a3" });
  pages.forEach(({ canvas, links }, index) => {
    if (index) pdf.addPage("a3", orientation(canvas));
    const pw = pdf.internal.pageSize.getWidth(),
      ph = pdf.internal.pageSize.getHeight();
    const scale = Math.min((pw - 20) / canvas.width, (ph - 20) / canvas.height);
    const left = (pw - canvas.width * scale) / 2;
    const top = (ph - canvas.height * scale) / 2;
    addPictureToPdf(pdf, canvas, left, top, canvas.width * scale, canvas.height * scale);
    for (const link of links) {
      // A large diagram prints its badges very small: the zone stays big enough to click.
      const size = Math.max(5, link.size * scale);
      const middle = (position: number) => position + (link.size * scale - size) / 2;
      pdf.link(middle(left + link.x * scale), middle(top + link.y * scale), size, size, { url: link.url });
    }
  });
  pdf.save(name + ".pdf");
}
