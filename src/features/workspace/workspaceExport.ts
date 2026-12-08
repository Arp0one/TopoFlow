import type { Project } from "../../domain/model";
import { download, fileName } from "../../shared/lib/download";
import { addPictureToPdf } from "../../shared/lib/pdfImage";
import { getDocument } from "../../shared/lib/pdfjs";
import { PAGE_MARGIN, fullWidth, measureRack, pageSize, rackPageSlices, type RackMeasure, type RackPdfOptions } from "./rackPdfLayout";

type WorkspaceVisualFormat = "png" | "pdf" | "svg";

async function renderPdfBackground(dataUrl: string, width: number, height: number) {
  const encoded = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
  const pdfDocument = await getDocument({ data: bytes }).promise;
  try {
    const page = await pdfDocument.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const fit = Math.min(width / base.width, height / base.height);
    const pixelScale = Math.min(2, 4096 / Math.max(width, height));
    const viewport = page.getViewport({ scale: fit * pixelScale });
    const pageCanvas = globalThis.document.createElement("canvas");
    pageCanvas.width = Math.ceil(viewport.width);
    pageCanvas.height = Math.ceil(viewport.height);
    const pageContext = pageCanvas.getContext("2d");
    if (!pageContext) throw Error("Rendu du fond PDF impossible.");
    await page.render({ canvas: pageCanvas, canvasContext: pageContext, viewport }).promise;
    const output = globalThis.document.createElement("canvas");
    output.width = Math.ceil(width * pixelScale);
    output.height = Math.ceil(height * pixelScale);
    const context = output.getContext("2d");
    if (!context) throw Error("Rendu du fond PDF impossible.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, output.width, output.height);
    context.drawImage(pageCanvas, (output.width - pageCanvas.width) / 2, (output.height - pageCanvas.height) / 2);
    return output.toDataURL("image/png");
  } finally {
    await pdfDocument.destroy();
  }
}

/**
 * Puts an element in the state wanted on paper for the time of its capture, and returns what
 * brings it back. The capture copies the element as it is on the page: a copy would replay the
 * appearance animations (half transparent), keep the dimmed cables of a hovered device and
 * could not draw the PDF background of a plan, shown in a frame. A rack wider than its column
 * scrolls sideways on screen: it is laid out at its full width, so the capture shows it whole.
 */
async function prepareCapture(element: HTMLElement, pdfBackground?: string) {
  const whole = fullWidth(element); // Read first: the rules below remove the scrolling it measures.
  const rules = document.createElement("style");
  rules.textContent = `
    *, *::before, *::after { animation: none !important; transition: none !important; }
    [data-capturing], [data-capturing] .rack-dropzone { overflow: visible !important; }
    [data-capturing] .rack-cable.dimmed { opacity: 1 !important; }`;
  document.head.append(rules);
  element.dataset.capturing = "true";
  const { width, maxWidth, flex } = element.style;
  if (whole > element.clientWidth) {
    element.style.width = `${whole + element.offsetWidth - element.clientWidth}px`;
    element.style.maxWidth = "none";
    element.style.flex = "none";
  }
  const frame = element.querySelector("iframe.plan-pdf-background");
  let picture: HTMLImageElement | undefined;
  if (frame && pdfBackground) {
    picture = document.createElement("img");
    picture.className = frame.className;
    picture.src = pdfBackground;
    picture.alt = "";
    frame.after(picture);
    await picture.decode();
  }
  return () => {
    picture?.remove();
    Object.assign(element.style, { width, maxWidth, flex });
    delete element.dataset.capturing;
    rules.remove();
  };
}

/** Captures selected workspace elements and writes them through one shared exporter. */
export async function exportWorkspaceElements(
  elements: HTMLElement[],
  format: WorkspaceVisualFormat,
  project: Project,
  label: string,
  decorate?: (canvas: HTMLCanvasElement) => Promise<HTMLCanvasElement>,
  rackPdf?: RackPdfOptions,
) {
  try {
    await exportWorkspaceElementsInternal(elements, format, project, label, decorate, rackPdf);
  } catch (error) {
    console.error("Workspace visual export failed", error);
    throw Error("L’export visuel n’a pas pu être généré. Vérifiez que le contenu est disponible, puis réessayez.");
  }
}

async function exportWorkspaceElementsInternal(
  elements: HTMLElement[],
  format: WorkspaceVisualFormat,
  project: Project,
  label: string,
  decorate?: (canvas: HTMLCanvasElement) => Promise<HTMLCanvasElement>,
  rackPdf?: RackPdfOptions,
) {
  const targets = elements.filter((element) => element.getBoundingClientRect().width > 0);
  if (!targets.length) throw Error("Aucun contenu visible à exporter.");
  const pdfBackgrounds = new Map<string, string>();
  for (const element of targets) {
    const frame = element.querySelector<HTMLIFrameElement>("iframe.plan-pdf-background");
    if (!frame) continue;
    const id = element.dataset.exportId;
    if (!id) throw Error("Identifiant du plan manquant pour l’export.");
    pdfBackgrounds.set(id, await renderPdfBackground(frame.src.split("#", 1)[0], element.scrollWidth, element.scrollHeight));
  }
  const { toCanvas } = await import("html-to-image");
  const restorers: (() => void)[] = [];
  const snapshots: HTMLCanvasElement[] = [];
  let sizes: { width: number; height: number }[];
  let rackMeasures: RackMeasure[] = [];
  let width: number;
  try {
    for (const element of targets) {
      restorers.push(await prepareCapture(element, pdfBackgrounds.get(element.dataset.exportId ?? "")));
    }
    // Everything is measured in the state that is captured, sizes and rack geometry alike.
    sizes = targets.map((element) => ({ width: element.offsetWidth, height: element.scrollHeight }));
    if (format === "pdf" && rackPdf) rackMeasures = targets.map(measureRack);
    width = Math.max(...sizes.map((size) => size.width));
    const height = sizes.reduce((sum, size) => sum + size.height, 24 * (sizes.length - 1));
    const ratio = Math.min(2, 10000 / width, 10000 / height, Math.sqrt(32000000 / (width * height)));
    for (const [index, element] of targets.entries()) {
      snapshots.push(
        await toCanvas(element, {
          width: sizes[index].width,
          height: sizes[index].height,
          pixelRatio: ratio,
          style: { margin: "0" },
          filter: (node) => !(node instanceof HTMLIFrameElement),
        }),
      );
    }
  } finally {
    restorers.reverse().forEach((restore) => restore());
  }
  const scale = snapshots[0].width / sizes[0].width;
  const output = document.createElement("canvas");
  output.width = Math.ceil(width * scale);
  output.height = snapshots.reduce((sum, canvas) => sum + canvas.height, Math.ceil(24 * scale) * (snapshots.length - 1));
  const context = output.getContext("2d");
  if (!context) throw Error("Export non pris en charge.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, output.width, output.height);
  let top = 0;
  snapshots.forEach((canvas, index) => {
    context.drawImage(canvas, 0, top);
    top += canvas.height + (index < snapshots.length - 1 ? Math.ceil(24 * scale) : 0);
  });

  const safeProjectName = fileName(project.name);
  const safeLabel = fileName(label);
  if (format === "png") {
    const decorated = decorate ? await decorate(output) : output;
    const blob = await new Promise<Blob>((resolve, reject) =>
      decorated.toBlob((value) => (value ? resolve(value) : reject(Error("Export PNG impossible."))), "image/png"),
    );
    download(blob, `${safeProjectName}-${safeLabel}.png`);
    return;
  }
  if (format === "svg") {
    const png = output.toDataURL("image/png");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${output.width}" height="${output.height}" viewBox="0 0 ${output.width} ${output.height}"><image href="${png}" width="${output.width}" height="${output.height}"/></svg>`;
    download(new Blob([svg], { type: "image/svg+xml" }), `${safeProjectName}-${safeLabel}.svg`);
    return;
  }

  const { jsPDF } = await import("jspdf");
  if (rackPdf) {
    const pdf = new jsPDF({ orientation: rackPdf.orientation, unit: "mm", format: rackPdf.paper });
    const [pageWidth, pageHeight] = pageSize(rackPdf);
    let pageCount = 0;
    for (let index = 0; index < snapshots.length; index++) {
      const snapshot = snapshots[index];
      const measure = rackMeasures[index];
      const scale = snapshot.width / measure.width;
      // The title block is drawn under each page: its height counts in the page budget.
      const blockHeight = decorate ? (await decorate(blankCanvas(snapshot.width, 1))).height - 1 : 0;
      const slices = rackPdf.layout === "pages" ? rackPageSlices(measure, rackPdf, blockHeight / scale) : [{ start: 0, end: measure.capacity }];
      for (let part = 0; part < slices.length; part++) {
        const piece = slices.length > 1 ? rackSlice(snapshot, measure, scale, slices[part]) : snapshot;
        const page = decorate ? await decorate(piece) : piece;
        if (pageCount++) pdf.addPage(rackPdf.paper, rackPdf.orientation);
        const fit = Math.min((pageWidth - PAGE_MARGIN * 2) / page.width, (pageHeight - PAGE_MARGIN * 2) / page.height);
        const drawWidth = page.width * fit;
        const drawHeight = page.height * fit;
        // Slices start at the top of the page; a single page is centred.
        const top = slices.length > 1 ? PAGE_MARGIN : (pageHeight - drawHeight) / 2;
        addPictureToPdf(pdf, page, (pageWidth - drawWidth) / 2, top, drawWidth, drawHeight);
        if (slices.length > 1) {
          pdf.setFontSize(8);
          pdf.setTextColor(110);
          pdf.text(`${part + 1} / ${slices.length}`, pageWidth - PAGE_MARGIN, pageHeight - 4, { align: "right" });
        }
      }
    }
    pdf.save(`${safeProjectName}-${safeLabel}.pdf`);
    return;
  }
  // Each PDF page (one per rack) carries its own title block.
  const pages = decorate ? await Promise.all(snapshots.map((snapshot) => decorate(snapshot))) : snapshots;
  const first = pages[0];
  const pdf = new jsPDF({
    orientation: first.width > first.height ? "landscape" : "portrait",
    unit: "mm",
    format: "a3",
  });
  for (let index = 0; index < pages.length; index++) {
    if (index) pdf.addPage("a3", pages[index].width > pages[index].height ? "landscape" : "portrait");
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const snapshot = pages[index];
    const fit = Math.min((pageWidth - 20) / snapshot.width, (pageHeight - 20) / snapshot.height);
    const drawWidth = snapshot.width * fit;
    const drawHeight = snapshot.height * fit;
    addPictureToPdf(pdf, snapshot, (pageWidth - drawWidth) / 2, (pageHeight - drawHeight) / 2, drawWidth, drawHeight);
  }
  pdf.save(`${safeProjectName}-${safeLabel}.pdf`);
}

function blankCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** One page of a sliced rack: its heading, the rows of the slice, then the legend under the rack. */
function rackSlice(snapshot: HTMLCanvasElement, measure: RackMeasure, scale: number, slice: { start: number; end: number }) {
  const px = (value: number) => Math.round(value * scale);
  const heading = px(measure.rowsTop);
  const rowsTop = px(measure.rowsTop + slice.start * measure.unitSize);
  const rowsBottom = px(measure.rowsTop + slice.end * measure.unitSize);
  const footerTop = px(measure.rowsTop + measure.capacity * measure.unitSize);
  const footer = snapshot.height - footerTop;
  const canvas = blankCanvas(snapshot.width, heading + rowsBottom - rowsTop + footer);
  const context = canvas.getContext("2d");
  if (!context) throw Error("Export non pris en charge.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const copy = (from: number, height: number, to: number) =>
    height > 0 && context.drawImage(snapshot, 0, from, snapshot.width, height, 0, to, snapshot.width, height);
  copy(0, heading, 0);
  copy(rowsTop, rowsBottom - rowsTop, heading);
  copy(footerTop, footer, heading + rowsBottom - rowsTop);
  return canvas;
}
